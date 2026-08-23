// GetUserTypeFunction.js
export const handler = async (event) => {
    console.log("GetUserTypeFunction received event:", JSON.stringify(event, null, 2));
  
    // 從 API Gateway Authorizer 傳遞過來的 Context 中獲取使用者資訊
    // 注意：如果請求未經身份驗證，event.requestContext.authorizer 可能不存在或為空
    // Cognito Authorizer 會把驗證後的 claims 放在 authorizer.claims 底下，
    // 其餘 Lambda 都是讀 .claims。這裡原本直接讀 authorizer.sub，永遠拿不到值，
    // 導致 isAdmin 恆為 false。兩種形狀都接受，避免綁死在特定 authorizer 型別。
    const claims = event.requestContext.authorizer?.claims ?? event.requestContext.authorizer ?? {};
    const cognitoSub = claims.sub;
    const rawGroups = claims['cognito:groups'] || [];
    // Cognito 在某些設定下會把群組壓成逗號分隔字串而不是陣列
    const cognitoGroups = Array.isArray(rawGroups)
        ? rawGroups
        : String(rawGroups).split(',').map(g => g.trim()).filter(Boolean);
  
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