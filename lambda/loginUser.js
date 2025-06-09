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
    return createResponse(500, { message: error.message });
  }
};