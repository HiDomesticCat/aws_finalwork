// 全部使用 Lambda 執行環境預設的 ESM (import/export) 語法

// 引入 AWS SDK v3 的模組化用戶端
import { CognitoIdentityProviderClient, SignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";

// 從 Lambda Layer 中載入共用模組
// 注意路徑是 /opt/nodejs/responseHelper.js
import { createResponse } from "/opt/nodejs/responseHelper.js";

// 初始化服務用戶端
const cognitoClient = new CognitoIdentityProviderClient({});
const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));

// 從環境變數讀取資源名稱
const USER_POOL_ID = process.env.USER_POOL_ID;
const USER_POOL_CLIENT_ID = process.env.USER_POOL_CLIENT_ID;
const USERS_TABLE_NAME = process.env.USERS_TABLE_NAME;

// 使用 export 將 handler 導出
export const handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { email, password, username } = body;

    if (!email || !password || !username) {
      return createResponse(400, { message: "電子郵件、密碼和使用者名稱為必填項。" });
    }

    const signUpParams = {
      ClientId: USER_POOL_CLIENT_ID,
      Username: email,
      Password: password,
      UserAttributes: [
        { Name: 'email', Value: email },
        { Name: 'name', Value: username }
      ],
    };

    const cognitoResponse = await cognitoClient.send(new SignUpCommand(signUpParams));
    const userId = cognitoResponse.UserSub;

    const dynamoDbParams = {
      TableName: USERS_TABLE_NAME,
      Item: {
        UserId: userId,
        Email: email,
        Username: username,
        Role: 'normal_user',
        CreatedAt: new Date().toISOString(),
      },
    };

    await ddbDocClient.send(new PutCommand(dynamoDbParams));

    return createResponse(201, {
      message: "使用者註冊成功。請檢查您的電子郵件以驗證帳戶。",
      userId: userId,
    });

  } catch (error) {
    console.error("註冊失敗:", error);

    // 如果這次再出錯，我們就能看到真正的權限問題了！
    if (error.name === 'AccessDeniedException') {
        return createResponse(403, { message: "權限不足，無法執行操作。", error: error.message });
    }

    if (error.name === 'UsernameExistsException') {
      return createResponse(409, { message: "此電子郵件已被註冊。" });
    }

    return createResponse(500, { message: "註冊過程中發生錯誤。", error: error.message });
  }
};
