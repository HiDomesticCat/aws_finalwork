import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";

const ddbClient = new DynamoDBClient({});
const ddbDocClient = DynamoDBDocumentClient.from(ddbClient);
const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;

export const handler = async (event) => {
  try {
    // 從 Cognito 授權方提供的 token 中獲取使用者 ID
    const ownerId = event.requestContext.authorizer.claims.sub;

    // 使用 DynamoDB 的 GSI (Global Secondary Index) 查詢該使用者的所有檔案
    const params = {
      TableName: FILES_TABLE_NAME,
      IndexName: "OwnerIdIndex", // 我們在 template.yaml 中定義的 GSI
      KeyConditionExpression: "OwnerId = :ownerId",
      ExpressionAttributeValues: {
        ":ownerId": ownerId,
      },
    };

    const { Items } = await ddbDocClient.send(new QueryCommand(params));

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify(Items || []), // 如果沒有檔案則回傳空陣列
    };

  } catch (error) {
    console.error("獲取檔案列表失敗:", error);
    return {
      statusCode: 500,
      headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ message: "內部伺服器錯誤" }),
    };
  }
};
