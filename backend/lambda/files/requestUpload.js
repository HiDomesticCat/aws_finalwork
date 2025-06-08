import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { randomUUID } from "crypto";

const s3Client = new S3Client({});
const ddbClient = new DynamoDBClient({});
const ddbDocClient = DynamoDBDocumentClient.from(ddbClient);

const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;
const FILE_BUCKET_NAME = process.env.FILE_BUCKET_NAME;

export const handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { fileName, fileType } = body;

    // 從 Cognito 授權方提供的 token 中獲取使用者資訊
    const ownerId = event.requestContext.authorizer.claims.sub;

    if (!fileName || !fileType) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ message: "檔名 (fileName) 和檔案類型 (fileType) 為必填項。" }),
      };
    }

    const fileId = randomUUID();
    const fileKey = `${ownerId}/${fileId}/${fileName}`; // 使用者ID/檔案ID/檔名 作為 S3 key，避免衝突

    // 1. 在 DynamoDB 中建立檔案元數據紀錄
    const fileMetadata = {
      FileId: fileId,
      OwnerId: ownerId,
      FileName: fileName,
      FileType: fileType,
      S3Key: fileKey,
      Status: "pending", // 初始狀態為待上傳
      CreatedAt: new Date().toISOString(),
    };

    await ddbDocClient.send(new PutCommand({
      TableName: FILES_TABLE_NAME,
      Item: fileMetadata,
    }));

    // 2. 產生 S3 預簽章 URL，讓客戶端可以直接上傳檔案
    const command = new PutObjectCommand({
      Bucket: FILE_BUCKET_NAME,
      Key: fileKey,
      ContentType: fileType,
    });

    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 }); // URL 5 分鐘內有效

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        message: "已成功建立上傳請求",
        uploadUrl: uploadUrl,
        fileId: fileId,
      }),
    };

  } catch (error) {
    console.error("請求上傳失敗:", error);
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "內部伺服器錯誤" }),
    };
  }
};
