// src/auth/getMe/index.js
// 用於獲取當前登入使用者資訊的 API

// 從 Lambda Layer 中載入共用模組
import { createResponse } from "/opt/nodejs/responseHelper.js";

// 這個函數不需要解析整個 token，因為 API Gateway 的 Authorizer 已經幫我們做完了
// 這是一種更安全、更高效的做法
export const handler = async (event) => {
  try {
    // API Gateway 的 Cognito Authorizer 會將驗證後的 token claims 放在這個路徑
    // 我們可以直接從這裡安全地獲取使用者資訊
    const claims = event.requestContext.authorizer.claims;

    // 從 claims 中提取我們需要的資訊
    const userInfo = {
      userId: claims.sub, // 'sub' 是標準的 user ID claim
      username: claims.name,
      email: claims.email,
      groups: claims['cognito:groups'] || [], // 使用者所屬的群組，如果沒有則回傳空陣列
    };

    return createResponse(200, userInfo);

  } catch (error) {
    console.error("獲取使用者資訊失敗:", error);
    // 這種情況通常發生在 Authorizer 設定有誤，或者 token 格式不正確時
    return createResponse(500, { message: "無法解析使用者資訊。", error: error.message });
  }
};
