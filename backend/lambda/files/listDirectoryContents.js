// listFiles.js (修正並優化後)
// 全部使用 Lambda 執行環境預設的 ESM (import/export) 語法

// 引入 AWS SDK v3 的模組化用戶端
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";

// 從我們正確設定的 ES Module Layer 中載入共用模組
import { createResponse } from "/opt/nodejs/responseHelper.js";

// 初始化服務用戶端
const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
// 從環境變數讀取資源名稱
const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;

// 使用 export 將 handler 導出
export const handler = async (event) => {
  try {
    // 修正 1: 加入關鍵的防呆檢查，確保 authorizer 和 claims 物件存在
    if (!event.requestContext.authorizer || !event.requestContext.authorizer.claims) {
        console.error("無法從事件中獲取授權方資訊。");
        return createResponse(401, { message: "無效的身份驗證權杖或設定錯誤。" });
    }

    // 從 Cognito Authorizer 提供的 token 中安全地獲取使用者 ID (sub)
    const ownerId = event.requestContext.authorizer.claims.sub;

    if (!ownerId) {
        console.error("在權杖的 claims 中找不到 'sub'。");
        return createResponse(401, { message: "權杖中缺少必要的使用者識別資訊。" });
    }

    // 查詢該使用者擁有的所有檔案
    const params = {
      TableName: FILES_TABLE_NAME,
      IndexName: "OwnerIdIndex", // 使用我們在 DynamoDB 中建立的 GSI
      KeyConditionExpression: "OwnerId = :ownerId",
      ExpressionAttributeValues: { ":ownerId": ownerId },
    };

    const { Items } = await ddbDocClient.send(new QueryCommand(params));
    
    // 回傳查詢到的檔案列表，如果沒有檔案則回傳一個空陣列
    return createResponse(200, Items || []);

  } catch (error) {
    // 將詳細錯誤印在 CloudWatch 日誌中，方便未來除錯
    console.error("獲取檔案列表失敗:", error);

    // 修正 2: 針對權限問題提供更明確的錯誤訊息
    if (error.name === 'AccessDeniedException') {
        return createResponse(403, { message: "權限不足，請檢查 LabRole 是否包含 DynamoDB:Query 權限。", error: error.message });
    }

    // 對於其他所有未預期的錯誤，回傳通用的伺服器錯誤訊息
    return createResponse(500, { message: "獲取檔案列表失敗。", error: error.message });
  }
};
