import { CognitoIdentityProviderClient, InitiateAuthCommand } from "@aws-sdk/client-cognito-identity-provider";
import { createResponse } from "/opt/nodejs/responseHelper.js";

const cognitoClient = new CognitoIdentityProviderClient({});
const USER_POOL_CLIENT_ID = process.env.USER_POOL_CLIENT_ID;

export const handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { email, password } = body;
    const authParams = {
      AuthFlow: 'USER_PASSWORD_AUTH',
      ClientId: USER_POOL_CLIENT_ID,
      AuthParameters: { USERNAME: email, PASSWORD: password },
    };
    const authResponse = await cognitoClient.send(new InitiateAuthCommand(authParams));
    return createResponse(200, authResponse.AuthenticationResult);
  } catch (error) {
    console.error("登入失敗:", error);
    // 帳號不存在與密碼錯誤必須給完全相同的回應，否則可以用來列舉帳號。
    // 原本這裡回 500 並附上 Cognito 的原始訊息，兩者都會漏。
    const authFailures = [
      'NotAuthorizedException',
      'UserNotFoundException',
      'UserNotConfirmedException'
    ];
    if (authFailures.includes(error.name)) {
      return createResponse(401, { message: "帳號或密碼錯誤。" });
    }
    return createResponse(500, { message: "登入過程中發生錯誤。" });
  }
};