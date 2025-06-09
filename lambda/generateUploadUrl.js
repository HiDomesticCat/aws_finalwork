// /src/files/requestUploadUrl/index.js (最終版)
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "crypto";
import { createResponse } from "/opt/nodejs/responseHelper.js";

const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const s3Client = new S3Client({});
const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;
const FILE_BUCKET_NAME = process.env.FILE_BUCKET_NAME;

export const handler = async (event) => {
  try {
    const ownerId = event.requestContext.authorizer.claims.sub;
    const body = JSON.parse(event.body);
    const { fileName, fileType, fileSize, accessType, encryptionMetadata } = body; 

    if (!fileName || !accessType || !['public', 'private'].includes(accessType)) {
      return createResponse(400, { message: "檔名和存取類型為必填項。" });
    }

    if (accessType === 'private' && !encryptionMetadata) {
        return createResponse(400, { message: "私密檔案必須提供加密元數據 (encryptionMetadata)。" });
    }

    const fileId = randomUUID();
    const fileKey = `${ownerId}/${fileId}/${fileName.replace(/[^a-zA-Z0-9_.\-]/g, '_')}`;
    
    const fileMetadata = {
      FileId: fileId,
      OwnerId: ownerId,
      FileName: fileName,
      FileType: fileType,
      FileSize: fileSize,
      AccessType: accessType,
      S3Key: fileKey,
      CreatedAt: new Date().toISOString(),
      EncryptionMetadata: accessType === 'private' ? encryptionMetadata : undefined
    };
    await ddbDocClient.send(new PutCommand({ TableName: FILES_TABLE_NAME, Item: fileMetadata }));

    const command = new PutObjectCommand({ Bucket: FILE_BUCKET_NAME, Key: fileKey, ContentType: "application/octet-stream" });
    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });

    return createResponse(200, { uploadUrl, fileId });
  } catch (error) {
    console.error("請求上傳 URL 失敗:", error);
    return createResponse(500, { message: "請求上傳 URL 的過程中發生錯誤。", error: error.message });
  }
};
