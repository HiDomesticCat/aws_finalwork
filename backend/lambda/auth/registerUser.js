// 引入 AWS SDK v3 的模組化用戶端
import { CognitoIdentityProviderClient, SignUpCommand } from "@aws-sdk/client-cognito-identity-provider";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";

// 初始化服務用戶端
const cognitoClient = new CognitoIdentityProviderClient({});
const ddbClient = new DynamoDBClient({});
const ddbDocClient = DynamoDBDocumentClient.from(ddbClient);

// 從環境變數讀取資源名稱
const USER_POOL_ID = process.env.USER_POOL_ID;
const USER_POOL_CLIENT_ID = process.env.USER_POOL_CLIENT_ID;
const USERS_TABLE_NAME = process.env.USERS_TABLE_NAME;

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

    // 1. 在 Cognito 中建立使用者
    const signUpParams = {
      ClientId: USER_POOL_CLIENT_ID,
      Username: email,
      Password: password,
      UserAttributes: [{ Name: 'email', Value: email }],
    };
    
    const cognitoResponse = await cognitoClient.send(new SignUpCommand(signUpParams));
    const userId = cognitoResponse.UserSub;

    // 2. 在 DynamoDB 中儲存使用者元數據 (例如，使用者角色)
    // 預設新註冊的使用者為 'normal_user'
    const dynamoDbParams = {
      TableName: USERS_TABLE_NAME,
      Item: {
        UserId: userId,
        Email: email,
        Role: 'normal_user', // 滿足 Extension 1 的角色區分要求
        CreatedAt: new Date().toISOString(),
      },
    };

    await ddbDocClient.send(new PutCommand(dynamoDbParams));

    return {
      statusCode: 201,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        message: "使用者註冊成功。請檢查您的電子郵件以驗證帳戶。",
        userId: userId,
      }),
    };

  } catch (error) {
    console.error("註冊失敗:", error);
    let statusCode = 500;
    let message = "發生內部伺服器錯誤。";

    if (error.name === 'UsernameExistsException') {
      statusCode = 409;
      message = "此電子郵件已被註冊。";
    } else if (error.name === 'InvalidPasswordException') {
      statusCode = 400;
      message = `密碼無效: ${error.message}`;
    }

    return {
      statusCode: statusCode,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message }),
    };
  }
};
