// /src/files/listPublicFiles/index.js

// 全部使用我們已確定的 ES Module (ESM) 語法
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { createResponse } from "/opt/nodejs/responseHelper.js";

const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;

export const handler = async (event) => {
  try {
    // 準備 DynamoDB 查詢參數
    const params = {
      TableName: FILES_TABLE_NAME,
      // 指定我們要使用 AccessTypeIndex 這個 GSI 來進行查詢
      IndexName: "AccessTypeIndex",
      // 設定查詢條件：查詢 AccessType 等於 'public' 的所有項目
      KeyConditionExpression: "AccessType = :accessType",
      ExpressionAttributeValues: {
        ":accessType": "public",
      },
    };

    // 執行查詢
    const { Items } = await ddbDocClient.send(new QueryCommand(params));

    // 回傳查詢到的檔案列表，如果沒有任何檔案，則回傳一個空陣列
    return createResponse(200, Items || []);

  } catch (error) {
    console.error("獲取公開檔案列表失敗:", error);
    if (error.name === 'AccessDeniedException') {
        return createResponse(403, { message: "權限不足，請檢查 LabRole。", error: error.message });
    }
    return createResponse(500, { message: "獲取公開檔案列表時發生錯誤。", error: error.message });
  }
};
