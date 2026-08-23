// /src/files/updateFileMetadata/index.js

// 全部使用我們已確定的 ES Module (ESM) 語法
import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { createResponse } from "/opt/nodejs/responseHelper.js";

const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;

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
    // 從 API Gateway 的路徑參數中獲取檔案 ID
    const { fileId } = event.pathParameters;
    // 從 Cognito Authorizer 提供的 token 中安全地獲取請求者的使用者 ID
    const requesterId = event.requestContext.authorizer.claims.sub;
    
    // 檢查並解析請求主體
    if (!event.body) {
      return createResponse(400, { message: "請求主體 (Request Body) 為空。" });
    }
    const { newName } = JSON.parse(event.body);

    if (!newName) {
      return createResponse(400, { message: "新的檔名 (newName) 為必填項。" });
    }

    const newNameError = validateFileName(newName);
    if (newNameError) {
      return createResponse(400, { message: newNameError });
    }
    const safeNewName = newName.trim();

    // 準備 DynamoDB 更新指令
    const params = {
      TableName: FILES_TABLE_NAME,
      Key: { FileId: fileId },
      // UpdateExpression: 定義要更新哪些欄位
      UpdateExpression: "set FileName = :n, UpdatedAt = :u",
      // ConditionExpression: 更新操作執行的「前提條件」，這是我們的安全閘門
      ConditionExpression: "OwnerId = :o",
      // ExpressionAttributeValues: 為上述表達式中的變數賦值
      ExpressionAttributeValues: {
        ":n": safeNewName,
        ":u": new Date().toISOString(),
        ":o": requesterId
      },
      // ReturnValues: 指示 DynamoDB 回傳更新後的所有欄位，方便我們回傳給前端
      ReturnValues: "ALL_NEW",
    };

    // 執行更新
    const { Attributes } = await ddbDocClient.send(new UpdateCommand(params));
    
    // 回傳更新後的完整檔案元數據
    return createResponse(200, Attributes);

  } catch (error) {
    // 如果 ConditionExpression 檢查失敗，DynamoDB 會拋出這個特定錯誤
    if (error.name === 'ConditionalCheckFailedException') {
      return createResponse(403, { message: "權限不足或找不到檔案，無法重新命名。" });
    }
    console.error("重新命名失敗:", error);
    if (error.name === 'AccessDeniedException') {
        return createResponse(403, { message: "權限不足，請檢查 LabRole。", error: error.message });
    }
    return createResponse(500, { message: "重新命名過程中發生錯誤。", error: error.message });
  }
};
