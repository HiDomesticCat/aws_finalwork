// /src/files/requestPublicDownloadUrl/index.js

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
    const { fileId } = event.pathParameters;
    const { Item } = await ddbDocClient.send(new GetCommand({
      TableName: FILES_TABLE_NAME,
      Key: { FileId: fileId },
    }));

    // 驗證：如果找不到檔案，或檔案不是 'public'，則回傳錯誤
    if (!Item || Item.AccessType !== 'public') {
      return createResponse(404, { message: "找不到指定的公開檔案。" });
    }

    // 產生 S3 預簽章 GET URL
    const command = new GetObjectCommand({
      Bucket: FILE_BUCKET_NAME,
      Key: Item.S3Key,
    });
    const downloadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });

    return createResponse(200, { downloadUrl });

  } catch (error) {
    console.error("請求公開下載 URL 失敗:", error);
    return createResponse(500, { message: "請求公開下載 URL 的過程中發生錯誤。" });
  }
};
