import { CognitoIdentityProviderClient, SignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { createResponse } from "/opt/nodejs/responseHelper.js";

const cognitoClient = new CognitoIdentityProviderClient({});
const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const USERS_TABLE_NAME = process.env.USERS_TABLE_NAME;
const USER_POOL_CLIENT_ID = process.env.USER_POOL_CLIENT_ID;

export const handler = async (event) => {
  try {
    const body = JSON.parse(event.body);
    const { email, password, username } = body;
    const signUpParams = {
      ClientId: USER_POOL_CLIENT_ID,
      Username: email,
      Password: password,
      UserAttributes: [{ Name: 'email', Value: email }, { Name: 'name', Value: username }],
    };
    const cognitoResponse = await cognitoClient.send(new SignUpCommand(signUpParams));
    const userMetadata = {
      UserId: cognitoResponse.UserSub,
      Email: email,
      Username: username,
      Role: 'normal_user', // 預設角色
      CreatedAt: new Date().toISOString(),
    };
    await ddbDocClient.send(new PutCommand({ TableName: USERS_TABLE_NAME, Item: userMetadata }));
    return createResponse(201, { message: "使用者註冊成功，請檢查您的電子郵件以啟用帳戶。" });
  } catch (error) {
    console.error("註冊失敗:", error);
    // 密碼規則不合要告訴使用者，否則他們不知道要怎麼改。
    // 但「這個帳號已經存在」不能講 —— 那是帳號列舉。
    if (error.name === 'InvalidPasswordException') {
      return createResponse(400, { message: "密碼不符合規則，請改用更長或更複雜的密碼。" });
    }
    if (error.name === 'UsernameExistsException') {
      return createResponse(400, { message: "無法以這組資料註冊，請改用其他 Email。" });
    }
    if (error.name === 'InvalidParameterException') {
      return createResponse(400, { message: "註冊資料格式有誤。" });
    }
    return createResponse(500, { message: "註冊過程中發生錯誤。" });
  }
};