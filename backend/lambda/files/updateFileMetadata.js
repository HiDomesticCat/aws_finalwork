// /lambda-functions/files/updateFileMetadata.js

import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { createResponse } from "/opt/nodejs/responseHelper.js";

const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;

export const handler = async (event) => {
  try {
    const { fileId } = event.pathParameters;
    const requesterId = event.requestContext.authorizer.claims.sub;
    
    if (!event.body) {
      return createResponse(400, { message: "請求主體 (Request Body) 為空。" });
    }
    const { newName } = JSON.parse(event.body);

    if (!newName) {
      return createResponse(400, { message: "新的檔名 (newName) 為必填項。" });
    }

    // 步驟 1: 準備 DynamoDB 更新指令
    const params = {
      TableName: FILES_TABLE_NAME,
      Key: { FileId: fileId },
      // 只更新 FileName 和 UpdatedAt 這兩個欄位
      UpdateExpression: "set FileName = :n, UpdatedAt = :u",
      // 這是最關鍵的安全檢查：確保請求者 (requesterId) 必須是這個檔案的擁有者 (OwnerId)
      ConditionExpression: "OwnerId = :o",
      // 定義表達式中的變數
      ExpressionAttributeValues: {
        ":n": newName,
        ":u": new Date().toISOString(),
        ":o": requesterId
      },
      // 指示 DynamoDB 回傳更新後的所有欄位
      ReturnValues: "ALL_NEW",
    };

    // 步驟 2: 執行更新
    const { Attributes } = await ddbDocClient.send(new UpdateCommand(params));
    
    // 步驟 3: 回傳更新後的檔案元數據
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
