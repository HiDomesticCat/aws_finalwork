// /src/files/deleteFile/index.js (更新後)

// 全部使用我們已確定的 ES Module (ESM) 語法
import { DynamoDBDocumentClient, DeleteCommand, GetCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { S3Client, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { createResponse } from "/opt/nodejs/responseHelper.js";

const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3Client = new S3Client({});

const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;
const FILE_BUCKET_NAME = process.env.FILE_BUCKET_NAME;

export const handler = async (event) => {
    try {
        // 從 API Gateway 的路徑參數中獲取檔案 ID
        const { fileId } = event.pathParameters;
        // 從 Cognito Authorizer 提供的 token 中安全地獲取請求者的資訊
        const requesterId = event.requestContext.authorizer.claims.sub;
        const requesterGroups = event.requestContext.authorizer.claims['cognito:groups'] || [];
        
        // 步驟 1: 根據 fileId 獲取檔案的元數據，以得知其擁有者
        const { Item } = await ddbDocClient.send(new GetCommand({
            TableName: FILES_TABLE_NAME,
            Key: { FileId: fileId }
        }));
        
        // 如果找不到檔案，回傳 404
        if (!Item) {
            return createResponse(404, { message: "找不到指定的檔案。" });
        }
        
        // 步驟 2: 進行權限檢查
        const isOwner = Item.OwnerId === requesterId;
        const isAdmin = requesterGroups.includes('Admins');

        // **新的權限邏輯：如果請求者既不是擁有者，也不是管理員，則拒絕請求**
        if (!isOwner && !isAdmin) {
             return createResponse(403, { message: "權限不足，您無法刪除此檔案。" });
        }
        
        console.log(`權限驗證通過。請求者: ${requesterId}, 角色: ${isAdmin ? 'Admin' : 'Owner'}`);

        // 步驟 3: 從 S3 刪除實際檔案物件
        await s3Client.send(new DeleteObjectCommand({
            Bucket: FILE_BUCKET_NAME,
            Key: Item.S3Key 
        }));
        
        // 步驟 4: 從 DynamoDB 刪除元數據紀錄
        await ddbDocClient.send(new DeleteCommand({
            TableName: FILES_TABLE_NAME,
            Key: { FileId: fileId }
        }));
        
        // 步驟 5: 回傳成功的回應 (204 No Content 是 DELETE 操作成功的標準回應)
        return createResponse(204, null);

    } catch (error) {
        console.error("刪除失敗:", error);
        if (error.name === 'AccessDeniedException') {
            return createResponse(403, { message: "權限不足，請檢查 LabRole。", error: error.message });
        }
        return createResponse(500, { message: "刪除過程中發生錯誤。", error: error.message });
    }
};
