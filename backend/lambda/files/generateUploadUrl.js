// generateUploadUrl.js (修正並優化後)
// 全部使用 Lambda 執行環境預設的 ESM (import/export) 語法

// 引入 AWS SDK v3 的模組化用戶端
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { randomUUID } from "crypto";

// 從我們正確設定的 ES Module Layer 中載入共用模組
import { createResponse } from "/opt/nodejs/responseHelper.js";

// 初始化服務用戶端
const s3Client = new S3Client({});
const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));

// 從環境變數讀取資源名稱
const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;
const FILE_BUCKET_NAME = process.env.FILE_BUCKET_NAME;

// 使用 export 將 handler 導出
export const handler = async (event) => {
  try {
    // 修正 1: 加入關鍵的防呆檢查
    if (!event.requestContext.authorizer || !event.requestContext.authorizer.claims || !event.requestContext.authorizer.claims.sub) {
        console.error("無法從事件中獲取授權方資訊或使用者 'sub'。");
        return createResponse(401, { message: "無效的身份驗證權杖或設定錯誤。" });
    }
    if (!event.body) {
        return createResponse(400, { message: "請求主體 (Request Body) 為空。" });
    }

    const body = JSON.parse(event.body);
    const { fileName, fileType, fileSize } = body;
    const ownerId = event.requestContext.authorizer.claims.sub;

    if (!fileName || !fileType || fileSize === undefined) { // 檢查 fileSize 是否存在，即使是 0
      return createResponse(400, { message: "檔名、檔案類型和檔案大小為必填項。" });
    }

    // 產生唯一的檔案 ID 和在 S3 中的儲存路徑 (Key)
    const fileId = randomUUID();
    const fileKey = `${ownerId}/${fileId}/${fileName}`; // 結構：使用者ID/檔案ID/原始檔名

    // 準備要寫入 DynamoDB 的檔案元數據
    const fileMetadata = {
      FileId: fileId,
      OwnerId: ownerId,
      FileName: fileName,
      FileType: fileType,
      FileSize: fileSize,
      S3Key: fileKey,
      CreatedAt: new Date().toISOString(),
      UpdatedAt: new Date().toISOString(),
    };

    // 將元數據寫入 DynamoDB
    await ddbDocClient.send(new PutCommand({ TableName: FILES_TABLE_NAME, Item: fileMetadata }));

    // 準備 S3 預簽章 URL 的命令
    const command = new PutObjectCommand({ 
        Bucket: FILE_BUCKET_NAME, 
        Key: fileKey, 
        ContentType: fileType 
    });

    // 產生一個 5 分鐘內有效的上傳 URL
    const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 300 });

    // 回傳預簽章 URL 和檔案 ID 給客戶端
    return createResponse(200, { uploadUrl, fileId });

  } catch (error) {
    // 將詳細錯誤印在 CloudWatch 日誌中，方便未來除錯
    console.error("產生上傳 URL 失敗:", error);

    // 修正 2: 針對權限問題提供更明確的錯誤訊息
    if (error.name === 'AccessDeniedException') {
        return createResponse(403, { message: "權限不足，請檢查 LabRole 是否包含 DynamoDB:PutItem 或 S3:PutObject 權限。", error: error.message });
    }
    
    // 對於其他所有未預期的錯誤，回傳通用的伺服器錯誤訊息
    return createResponse(500, { message: "產生上傳 URL 失敗。", error: error.message });
  }
};
