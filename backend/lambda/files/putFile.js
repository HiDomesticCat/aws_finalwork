/*
 * 範例一：使用 curl 進行測試 (我們目前的方法)
 *
 * 這是在終端機中進行快速、可靠測試的最佳方式。
 */

// 1. 在本機電腦上建立一個測試檔案：
//    - 在您執行 curl 的同一個資料夾中，建立一個名為 dummy-file.txt 的文字檔案。
//    - 打開這個檔案，輸入一些測試內容，例如 `This is my secret document.`，然後儲存。

// 2. 執行 curl 指令：
//    - 請打開您自己電腦的命令提示字元 (cmd) 或 PowerShell。
//    - 將指令中的 <YOUR_UPLOAD_URL> 替換為您從上一步 API 回應中複製的、那一段非常長的 uploadUrl。
//    - 重要提示：在 Windows 中，務必用雙引號 " 將整個 URL 包起來，因為它內部包含特殊字元。

// -X PUT：指定使用 PUT 方法
// -T "dummy-file.txt"：告訴 curl 將 dummy-file.txt 的「內容」作為請求主體
// -H "..."：設定 Content-Type 標頭，對於加密後的二進制檔案，'application/octet-stream' 是最適合的
//
// curl -X PUT -T "dummy-file.txt" -H "Content-Type: application/octet-stream" "<YOUR_UPLOAD_URL>"


/*
 * 範例二：在真實前端應用中的 JavaScript 做法
 *
 * 這是在您的前端網頁 (frontend/js/) 中，實際會用到的程式碼。
 * 它展示了如何使用瀏覽器內建的 fetch API 來完成同樣的上傳任務。
 */

/**
 * 使用從後端獲取的預簽章 URL，將檔案上傳到 S3
 * @param {string} uploadUrl - 從 /files/upload API 獲取的 S3 預簽章 URL
 * @param {File} fileObject - 使用者從 <input type="file"> 選擇的檔案物件
 * @returns {Promise<boolean>} - 回傳一個表示上傳是否成功的 Promise
 */
async function uploadToS3(uploadUrl, fileObject) {
    try {
        console.log("正在將檔案直接上傳到 S3...");
        
        const response = await fetch(uploadUrl, {
            method: 'PUT',
            headers: {
                // 當上傳加密後的資料時，我們使用通用的二進制流類型
                'Content-Type': 'application/octet-stream' 
            },
            // 直接將使用者選擇的檔案物件作為請求主體
            // 瀏覽器會自動處理檔案內容的讀取和傳輸
            body: fileObject 
        });

        if (response.ok) {
            console.log("檔案成功上傳到 S3！");
            return true;
        } else {
            // 如果 S3 回傳錯誤，將其顯示在主控台
            console.error("上傳到 S3 失敗:", response.status, response.statusText);
            const errorText = await response.text();
            console.error("S3 錯誤訊息:", errorText);
            return false;
        }
    } catch (error) {
        console.error("上傳過程中發生網路錯誤:", error);
        return false;
    }
}

/*
// --- JavaScript 使用範例 ---
// 假設您已經：
// 1. 透過 /files/upload API 拿到了一個名為 presignedUrl 的 URL
// 2. 透過 <input type="file"> 讓使用者選擇了一個檔案，存在名為 userSelectedFile 的變數中

const presignedUrl = "https://..."; // 從後端獲取的 uploadUrl
const userSelectedFile = document.getElementById('my-file-input').files[0];

if (presignedUrl && userSelectedFile) {
    uploadToS3(presignedUrl, userSelectedFile)
        .then(success => {
            if (success) {
                alert("檔案上傳成功！");
            } else {
                alert("檔案上傳失敗，請查看開發者主控台。");
            }
        });
}
*/
