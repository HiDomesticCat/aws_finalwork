// src/files/listMyFiles/index.js
import { DynamoDBDocumentClient, QueryCommand } from "@aws-sdk/lib-dynamodb";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { createResponse } from "/opt/nodejs/responseHelper.js";
const ddbDocClient = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const FILES_TABLE_NAME = process.env.FILES_TABLE_NAME;
export const handler = async (event) => {
  try {
    const ownerId = event.requestContext.authorizer.claims.sub;
    const params = {
      TableName: FILES_TABLE_NAME, IndexName: "OwnerIdIndex",
      KeyConditionExpression: "OwnerId = :ownerId",
      ExpressionAttributeValues: { ":ownerId": ownerId },
    };
    const { Items } = await ddbDocClient.send(new QueryCommand(params));
    return createResponse(200, Items || []);
  } catch (error) { console.error(error); return createResponse(500, { message: error.message }); }
};
