/**
 * 標準化 API Gateway 的回應格式
 * @param {number} statusCode - HTTP 狀態碼
 * @param {object} body - 要傳回的回應主體物件
 * @returns {object} - 符合 API Gateway Lambda Proxy 整合格式的回應物件
 */
export const createResponse = (statusCode, body) => {
    return {
      statusCode: statusCode,
      headers: {
        "Content-Type": "application/json",
        "Access-Control-Allow-Origin": "*", // 允許所有來源的跨來源請求 (CORS)，在生產環境中應限制為您的前端網域
        "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type,Authorization",
      },
      body: JSON.stringify(body),
    };
  };
  
  /**
   * 用於 OPTIONS 方法的預檢 (preflight) 請求的回應
   * @returns {object}
   */
  export const createPreflightResponse = () => {
    return {
      statusCode: 204, // No Content
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type,Authorization",
      },
      body: null,
    };
  };
  