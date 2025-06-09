// /src/admin/listAllFiles/index.js

// 全部使用我們已確定的 ES Module (ESM) 語法
import { DynamoDBDocumentClient, ScanCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { createResponse } from "/opt/nodejs/responseHelper.js";

const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;

export const handler = async (event) => {
  try {
    // 從 Authorizer 提供的 token 中，安全地獲取請求者的使用者群組
    const requesterGroups = event.requestContext.authorizer.claims['cognito:groups'] || [];

    // 步驟 1: 進行嚴格的權限檢查
    // 如果使用者的群組中不包含 'Admins'，則立即回傳 403 Forbidden 錯誤
    if (!requesterGroups.includes('Admins')) {
      return createResponse(403, { message: "權限不足，只有管理員能存取此資源。" });
    }

    // 步驟 2: 掃描整個 Files 資料表以獲取所有檔案紀錄
    // 注意：Scan 操作會掃描整個資料表，對於非常大的資料表，效能和成本會較高。
    // 在真實世界的超大型應用中，可能會採用不同的資料同步策略，但在目前專案規模下，Scan 是最直接的方法。
    const { Items } = await ddbDocClient.send(new ScanCommand({
      TableName: FILES_TABLE_NAME,
    }));

    // 步驟 3: 進行隱私處理
    // 遍歷所有檔案，如果檔案類型是 private，則只回傳部分安全的欄位
    const sanitizedItems = Items.map(item => {
        if (item.AccessType === 'private') {
            return {
                FileId: item.FileId,
                FileName: item.FileName,       // 管理員可以看到檔名
                OwnerId: item.OwnerId,         // 管理員可以看到擁有者
                AccessType: item.AccessType,
                CreatedAt: item.CreatedAt,
                FileSize: item.FileSize,       // 也可以回傳檔案大小等非敏感資訊
                // **不回傳** EncryptionMetadata 等敏感資訊
            };
        }
        // 對於 public 檔案，則回傳所有元數據
        return item;
    });

    // 步驟 4: 回傳處理過的檔案列表
    return createResponse(200, sanitizedItems || []);

  } catch (error) {
    console.error("管理員獲取檔案列表失敗:", error);
    if (error.name === 'AccessDeniedException') {
        return createResponse(403, { message: "權限不足，請檢查 LabRole。", error: error.message });
    }
    return createResponse(500, { message: "管理員獲取檔案列表時發生錯誤。", error: error.message });
  }
};
