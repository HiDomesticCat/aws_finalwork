import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, GetCommand } from "@aws-sdk/lib-dynamodb";

const s3Client = new S3Client({});
const ddbClient = new DynamoDBClient({});
const ddbDocClient = DynamoDBDocumentClient.from(ddbClient);

const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;
const FILE_BUCKET_NAME = process.env.FILE_BUCKET_NAME;

export const handler = async (event) => {
  try {
    const { fileId } = event.pathParameters;
    const ownerId = event.requestContext.authorizer.claims.sub;

    // 1. 從 DynamoDB 獲取檔案元數據
    const { Item } = await ddbDocClient.send(new GetCommand({
      TableName: FILES_TABLE_NAME,
      Key: { FileId: fileId },
    }));

    // 2. 驗證檔案是否存在以及使用者是否有權限下載
    if (!Item) {
      return { statusCode: 404, body: JSON.stringify({ message: "找不到檔案" }) };
    }
    if (Item.OwnerId !== ownerId) {
      return { statusCode: 403, body: JSON.stringify({ message: "無權限存取此檔案" }) };
    }

    // 3. 產生 S3 預簽章 URL 供客戶端下載
    const command = new GetObjectCommand({
      Bucket: FILE_BUCKET_NAME,
      Key: Item.S3Key,
    });

    const downloadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 }); // URL 5 分鐘內有效

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ downloadUrl }),
    };

  } catch (error) {
    console.error("請求下載失敗:", error);
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "內部伺服器錯誤" }),
    };
  }
};
