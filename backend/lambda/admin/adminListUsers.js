import { CognitoIdentityProviderClient, ListUsersCommand } from "@aws-sdk/client-cognito-identity-provider";
import { createResponse } from "../utils/responseHelper.js";

const cognitoClient = new CognitoIdentityProviderClient({});
const USER_POOL_ID = process.env.USER_POOL_ID;

const checkAdminRole = (event) => {
    // 在真實場景中，Cognito Group 會被加入到 token 的 'cognito:groups' claim 中
    const groups = event.requestContext.authorizer.claims['cognito:groups'];
    return groups && groups.includes('admin');
};

export const handler = async (event) => {
  if (!checkAdminRole(event)) {
    return createResponse(403, { message: "無管理員權限。" });
  }

  try {
    const params = {
      UserPoolId: USER_POOL_ID,
    };
    const { Users } = await cognitoClient.send(new ListUsersCommand(params));
    return createResponse(200, Users);
  } catch (error) {
    console.error("獲取使用者列表失敗:", error);
    return createResponse(500, { message: "獲取使用者列表失敗。", error: error.message });
  }
};
