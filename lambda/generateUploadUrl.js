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

// 單檔上限。預簽章 URL 一旦發出去就管不到了，所以大小必須在簽章當下就綁定，
// 不能只靠「相信客戶端申報的數字」。
const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES || 100 * 1024 * 1024);

function validateFileSize(size) {
  if (!Number.isInteger(size) || size <= 0) return "檔案大小必須是正整數（位元組）。";
  if (size > MAX_UPLOAD_BYTES) {
    return `檔案大小超過上限 ${Math.floor(MAX_UPLOAD_BYTES / 1024 / 1024)} MB。`;
  }
  return null;
}

// 檔名驗證（縱深防禦）
// 主防線是前端輸出時的 HTML 跳脫；這裡再擋一層，確保存進 DynamoDB 的
// FileName 本身就是一個合法檔名，不會挾帶標記語言或控制字元。
const MAX_FILENAME_LENGTH = 255;
const ILLEGAL_FILENAME_CHARS = /[<>:"/\\|?*\u0000-\u001F\u007F]/;

function validateFileName(name) {
  if (typeof name !== "string") return "檔名必須是字串。";
  const trimmed = name.trim();
  if (!trimmed) return "檔名不得為空。";
  if (trimmed.length > MAX_FILENAME_LENGTH) return `檔名長度不得超過 ${MAX_FILENAME_LENGTH} 個字元。`;
    if (ILLEGAL_FILENAME_CHARS.test(trimmed)) return '檔名不得包含 < > : " / \\ | ? * 或控制字元。';
  if (trimmed === "." || trimmed === "..") return "檔名不得為 . 或 ..。";
  return null;
}

export const handler = async (event) => {
  try {
    const ownerId = event.requestContext.authorizer.claims.sub;
    const body = JSON.parse(event.body);
    const { fileName, fileType, fileSize, accessType, encryptionMetadata } = body; 

    if (!fileName || !accessType || !['public', 'private'].includes(accessType)) {
      return createResponse(400, { message: "檔名和存取類型為必填項。" });
    }

    const fileNameError = validateFileName(fileName);
    if (fileNameError) {
      return createResponse(400, { message: fileNameError });
    }
    const safeFileName = fileName.trim();

    const fileSizeError = validateFileSize(fileSize);
    if (fileSizeError) {
      return createResponse(400, { message: fileSizeError });
    }

    if (accessType === 'private' && !encryptionMetadata) {
        return createResponse(400, { message: "私密檔案必須提供加密元數據 (encryptionMetadata)。" });
    }

    const fileId = randomUUID();
    const fileKey = `${ownerId}/${fileId}/${safeFileName.replace(/[^a-zA-Z0-9_.\-]/g, '_')}`;
    
    const fileMetadata = {
      FileId: fileId,
      OwnerId: ownerId,
      FileName: safeFileName,
      FileType: fileType,
      FileSize: fileSize,
      AccessType: accessType,
      S3Key: fileKey,
      CreatedAt: new Date().toISOString(),
      EncryptionMetadata: accessType === 'private' ? encryptionMetadata : undefined
    };
    await ddbDocClient.send(new PutCommand({ TableName: FILES_TABLE_NAME, Item: fileMetadata }));

    // ContentLength 會進 X-Amz-SignedHeaders，S3 會比對實際請求的 Content-Length，
    // 不符就拒絕。這是「申報 1 KB 卻上傳 5 GB」唯一擋得住的地方。
    const command = new PutObjectCommand({
      Bucket: FILE_BUCKET_NAME,
      Key: fileKey,
      ContentType: "application/octet-stream",
      ContentLength: fileSize
    });
    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });

    return createResponse(200, { uploadUrl, fileId });
  } catch (error) {
    console.error("請求上傳 URL 失敗:", error);
    return createResponse(500, { message: "請求上傳 URL 的過程中發生錯誤。" });
  }
};
