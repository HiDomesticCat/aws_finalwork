// /lambda-functions/files/generateDownloadUrl.js

// 全部使用我們已確定的 ES Module (ESM) 語法
import { DynamoDBDocumentClient, GetCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createResponse } from "/opt/nodejs/responseHelper.js";

const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3Client = new S3Client({});

const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;
const FILE_BUCKET_NAME = process.env.FILE_BUCKET_NAME;

export const handler = async (event) => {
  try {
    // 從 API Gateway 的路徑參數中獲取檔案 ID
    const { fileId } = event.pathParameters;
    // 從 Cognito Authorizer 提供的 token 中安全地獲取請求者的使用者 ID
    const requesterId = event.requestContext.authorizer.claims.sub;

    // 步驟 1: 從 DynamoDB 獲取檔案的元數據
    const { Item } = await ddbDocClient.send(new GetCommand({
      TableName: FILES_TABLE_NAME,
      Key: { FileId: fileId },
    }));

    // 步驟 2: 進行權限驗證
    // 如果找不到檔案，回傳 404
    if (!Item) {
      return createResponse(404, { message: "找不到指定的檔案。" });
    }
    // 如果請求者不是檔案的擁有者，回傳 403 (禁止存取)
    if (Item.OwnerId !== requesterId) {
      return createResponse(403, { message: "權限不足，您無法存取此檔案。" });
    }

    // 步驟 3: 產生一個有時效性的 S3 預簽章 GET URL
    const command = new GetObjectCommand({
      Bucket: FILE_BUCKET_NAME,
      Key: Item.S3Key,
    });
    const downloadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 }); // 連結 5 分鐘內有效

    // 步驟 4: 將安全的下載 URL 回傳給客戶端
    return createResponse(200, { downloadUrl });

  } catch (error) {
    console.error("請求下載 URL 失敗:", error);
    if (error.name === 'AccessDeniedException') {
        return createResponse(403, { message: "權限不足，請檢查 LabRole。", error: error.message });
    }
    return createResponse(500, { message: "請求下載 URL 的過程中發生錯誤。", error: error.message });
  }
};
