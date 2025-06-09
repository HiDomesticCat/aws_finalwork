import { S3Client, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { DynamoDBDocumentClient, DeleteCommand, GetCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { createResponse } from "../utils/responseHelper.js";

const s3Client = new S3Client({});
const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;
const FILE_BUCKET_NAME = process.env.FILE_BUCKET_NAME;

export const handler = async (event) => {
  try {
    const { fileId } = event.pathParameters;
    const requesterId = event.requestContext.authorizer.claims.sub;
    const requesterRole = event.requestContext.authorizer.claims['cognito:groups'] || [];

    // 1. 獲取檔案元數據
    const { Item } = await ddbDocClient.send(new GetCommand({ TableName: FILES_TABLE_NAME, Key: { FileId: fileId } }));
    if (!Item) return createResponse(404, { message: "找不到檔案。" });
    
    // 2. 權限檢查：必須是檔案擁有者，或是管理員
    if (Item.OwnerId !== requesterId && !requesterRole.includes('admin')) {
      return createResponse(403, { message: "無權限刪除此檔案。" });
    }

    // 3. 從 S3 刪除實際檔案
    await s3Client.send(new DeleteObjectCommand({ Bucket: FILE_BUCKET_NAME, Key: Item.S3Key }));

    // 4. 從 DynamoDB 刪除元數據
    await ddbDocClient.send(new DeleteCommand({ TableName: FILES_TABLE_NAME, Key: { FileId: fileId } }));
    
    return createResponse(204, null); // 204 No Content 表示成功刪除

  } catch (error) {
    console.error("刪除失敗:", error);
    return createResponse(500, { message: "刪除失敗。", error: error.message });
  }
};
