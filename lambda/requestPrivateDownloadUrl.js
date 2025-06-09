// /src/files/requestPrivateDownloadUrl/index.js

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
    const requesterId = event.requestContext.authorizer.claims.sub;

    const { Item } = await ddbDocClient.send(new GetCommand({
      TableName: FILES_TABLE_NAME,
      Key: { FileId: fileId },
    }));

    // 權限驗證：如果找不到檔案，檔案不是 'private'，或請求者不是擁有者，則回傳錯誤
    if (!Item || Item.AccessType !== 'private' || Item.OwnerId !== requesterId) {
      return createResponse(403, { message: "權限不足或找不到指定的私密檔案。" });
    }

    // 產生 S3 預簽章 GET URL
    const command = new GetObjectCommand({
      Bucket: FILE_BUCKET_NAME,
      Key: Item.S3Key,
    });
    const downloadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });

    return createResponse(200, { downloadUrl });

  } catch (error) {
    console.error("請求私密下載 URL 失敗:", error);
    return createResponse(500, { message: "請求私密下載 URL 的過程中發生錯誤。" });
  }
};
