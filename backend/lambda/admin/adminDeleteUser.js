import { CognitoIdentityProviderClient, AdminDeleteUserCommand } from "@aws-sdk/client-cognito-identity-provider";
import { DynamoDBDocumentClient, QueryCommand, DeleteCommand, BatchWriteCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { S3Client, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { createResponse } from "../utils/responseHelper.js";

const cognitoClient = new CognitoIdentityProviderClient({});
const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3Client = new S3Client({});

const USER_POOL_ID = process.env.USER_POOL_ID;
const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;
const FILE_BUCKET_NAME = process.env.FILE_BUCKET_NAME;

const checkAdminRole = (event) => {
    const groups = event.requestContext.authorizer.claims['cognito:groups'];
    return groups && groups.includes('admin');
};

export const handler = async (event) => {
  if (!checkAdminRole(event)) {
    return createResponse(403, { message: "無管理員權限。" });
  }

  try {
    const { userIdToDelete } = JSON.parse(event.body); // 管理員在請求中指定要刪除的使用者ID (cognito sub)
    if (!userIdToDelete) return createResponse(400, { message: "缺少要刪除的使用者ID。" });
    
    // 步驟 1: 找出該使用者所有的檔案
    const queryParams = {
        TableName: FILES_TABLE_NAME,
        IndexName: 'OwnerIdIndex',
        KeyConditionExpression: 'OwnerId = :ownerId',
        ExpressionAttributeValues: { ':ownerId': userIdToDelete }
    };
    const { Items: userFiles } = await ddbDocClient.send(new QueryCommand(queryParams));

    if (userFiles && userFiles.length > 0) {
        // 步驟 2: 從 S3 批次刪除所有檔案
        const s3KeysToDelete = userFiles.map(file => ({ Key: file.S3Key }));
        await s3Client.send(new DeleteObjectsCommand({
            Bucket: FILE_BUCKET_NAME,
            Delete: { Objects: s3KeysToDelete }
        }));
        
        // 步驟 3: 從 DynamoDB 批次刪除所有元數據
        const deleteRequests = userFiles.map(file => ({
            DeleteRequest: { Key: { FileId: file.FileId } }
        }));
        await ddbDocClient.send(new BatchWriteCommand({
            RequestItems: { [FILES_TABLE_NAME]: deleteRequests }
        }));
    }

    // 步驟 4: 從 Cognito 刪除使用者
    await cognitoClient.send(new AdminDeleteUserCommand({
        UserPoolId: USER_POOL_ID,
        Username: userIdToDelete // 注意：對於 AdminDeleteUser，Username 是 Cognito User Sub
    }));
    
    // 步驟 5: 從我們自己的 Users 表中刪除該使用者
    await ddbDocClient.send(new DeleteCommand({ TableName: 'Users', Key: { UserId: userIdToDelete }}));

    return createResponse(200, { message: `使用者 ${userIdToDelete} 及其所有資料已成功刪除。` });

  } catch (error) {
    console.error("刪除使用者失敗:", error);
    return createResponse(500, { message: "刪除使用者失敗。", error: error.message });
  }
};
