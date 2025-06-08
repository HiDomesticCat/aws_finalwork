import { CognitoIdentityProviderClient, InitiateAuthCommand } from "@aws-sdk/client-cognito-identity-provider";

// 初始化服務用戶端
const cognitoClient = new CognitoIdentityProviderClient({});

// 從環境變數讀取資源名稱
const USER_POOL_ID = process.env.USER_POOL_ID;
const USER_POOL_CLIENT_ID = process.env.USER_POOL_CLIENT_ID;

export const handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { email, password } = body;

    if (!email || !password) {
      return {
        statusCode: 400,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({ message: "電子郵件和密碼為必填項。" }),
      };
    }

    // 使用者密碼認證流程
    const authParams = {
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: USER_POOL_CLIENT_ID,
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
      },
    };

    const authResponse = await cognitoClient.send(new InitiateAuthCommand(authParams));

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        message: "登入成功",
        token: authResponse.AuthenticationResult.IdToken, // 回傳 JWT Token
        refreshToken: authResponse.AuthenticationResult.RefreshToken,
      }),
    };

  } catch (error) {
    console.error("登入失敗:", error);
    let statusCode = 500;
    let message = "發生內部伺服器錯誤。";

    if (error.name === 'NotAuthorizedException') {
      statusCode = 401; // 未授權
      message = "電子郵件或密碼不正確。";
    } else if (error.name === 'UserNotFoundException') {
      statusCode = 404; // 找不到
      message = "找不到該使用者。";
    } else if (error.name === 'UserNotConfirmedException') {
      statusCode = 403; // 禁止
      message = "使用者尚未驗證其電子郵件地址。";
    }

    return {
      statusCode: statusCode,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message }),
    };
  }
};
