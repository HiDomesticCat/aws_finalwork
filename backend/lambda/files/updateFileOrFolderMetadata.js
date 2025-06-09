import { DynamoDBDocumentClient, UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { createResponse } from "../utils/responseHelper.js";

const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;

export const handler = async (event) => {
  try {
    const { fileId } = event.pathParameters;
    const { newName } = JSON.parse(event.body);
    const requesterId = event.requestContext.authorizer.claims.sub;

    if (!newName) return createResponse(400, { message: "新的檔名為必填項。" });
    
    // 注意：實際的 S3 物件 key 不會更改，只更改 DynamoDB 中的顯示名稱
    const params = {
      TableName: FILES_TABLE_NAME,
      Key: { FileId: fileId },
      UpdateExpression: "set FileName = :n, UpdatedAt = :u",
      ConditionExpression: "OwnerId = :o", // 確保只有擁有者可以重新命名
      ExpressionAttributeValues: {
        ":n": newName,
        ":u": new Date().toISOString(),
        ":o": requesterId
      },
      ReturnValues: "ALL_NEW",
    };

    const { Attributes } = await ddbDocClient.send(new UpdateCommand(params));
    return createResponse(200, Attributes);

  } catch (error) {
    if (error.name === 'ConditionalCheckFailedException') {
      return createResponse(403, { message: "無權限或找不到檔案。" });
    }
    console.error("重新命名失敗:", error);
    return createResponse(500, { message: "重新命名失敗。", error: error.message });
  }
};
