// GetUserTypeFunction.js
export const handler = async (event) => {
    console.log("GetUserTypeFunction received event:", JSON.stringify(event, null, 2));
  
    // 從 API Gateway Authorizer 傳遞過來的 Context 中獲取使用者資訊
    // 注意：如果請求未經身份驗證，event.requestContext.authorizer 可能不存在或為空
    const cognitoSub = event.requestContext.authorizer?.sub;
    const cognitoGroups = event.requestContext.authorizer?.['cognito:groups'] || []; // 群組可能不存在，預設為空陣列
  
    // 判斷帳戶類型
    const isAdmin = cognitoGroups.includes('Admins'); // 檢查是否為管理員群組成員
    const isAuthenticated = !!cognitoSub; // 判斷是否為已登入使用者 (有 sub 就是已登入)
  
    let userType = "未登入用戶";
    let message = "您是未登入用戶，只能查看公開資訊。";
    let userId = "N/A"; // 用於未登入用戶
  
    if (isAdmin) {
        userType = "管理員";
        message = `您是管理員。您的 User ID 是 ${cognitoSub}。`;
        userId = cognitoSub;
    } else if (isAuthenticated) {
        userType = "已登入用戶";
        message = `您是已登入用戶。您的 User ID 是 ${cognitoSub}。`;
        userId = cognitoSub;
    }
  
    const response = {
        statusCode: 200,
        headers: {
            "Content-Type": "application/json",
            "Access-Control-Allow-Origin": "*", // 允許所有來源，方便測試
        },
        body: JSON.stringify({
            userType: userType,
            userId: userId,
            message: message,
            // 為了測試，您可以回傳更多原始資訊，但正式環境應避免
            // rawCognitoClaims: event.requestContext.authorizer || "No claims (unauthenticated)",
            // rawGroups: cognitoGroups
        }),
    };
  
    console.log("Sending response:", JSON.stringify(response, null, 2));
    return response;
  };