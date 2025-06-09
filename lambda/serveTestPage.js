// serveTestPage.js (最終修正版)
// 全部使用 ES Module (ESM) 語法

// 我們將 crypto.js 的內容直接放在這裡
const cryptoJsCode = `
const cryptoModule = {
    async deriveKeyFromPassword(password, salt) {
        const passwordBuffer = new TextEncoder().encode(password);
        const baseKey = await crypto.subtle.importKey('raw', passwordBuffer, { name: 'PBKDF2' }, false, ['deriveKey']);
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, baseKey, { name: 'AES-KW', length: 256 }, true, ['wrapKey', 'unwrapKey']);
    },
    async encryptFile(fileData, masterKey) {
        const dek = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
        const wrappedDek = await crypto.subtle.wrapKey('raw', dek, masterKey, { name: 'AES-KW' });
        const iv = crypto.getRandomValues(new Uint8Array(12));
        const encryptedData = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, dek, fileData);
        return { encryptedData, wrappedDek, iv };
    },
    async decryptFile(encryptedData, wrappedDek, iv, masterKey) {
        const dek = await crypto.subtle.unwrapKey('raw', wrappedDek, masterKey, { name: 'AES-KW' }, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, dek, encryptedData);
    }
};
`;

// 我們將 test.html 的內容 (不含 <script> 標籤) 放在這裡
const testHtmlBody = `
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>DCFS 客戶端加密測試 (安全)</title>
    <style>
        body { font-family: sans-serif; line-height: 1.6; padding: 20px; max-width: 800px; margin: auto; }
        .container { border: 1px solid #ccc; padding: 20px; margin-bottom: 20px; border-radius: 8px; }
        label { display: block; margin-bottom: 5px; font-weight: bold; }
        input { width: calc(100% - 20px); padding: 8px; margin-bottom: 15px; border-radius: 4px; border: 1px solid #ccc; }
        button { padding: 10px 15px; border: none; background-color: #007bff; color: white; border-radius: 4px; cursor: pointer; }
        button:disabled { background-color: #ccc; cursor: not-allowed; }
        pre { background-color: #f4f4f4; padding: 15px; border-radius: 4px; white-space: pre-wrap; word-wrap: break-word; }
        .hidden { display: none; }
    </style>
</head>
<body>
    <h1>DCFS 客戶端加密/解密測試 (透過安全的 HTTPS 載入)</h1>
    <div class="container">
        <h2>步驟 1: 衍生主加密金鑰 (MEK)</h2>
        <label for="password">輸入您的密碼:</label>
        <input type="password" id="password" value="a-very-strong-password">
        <button id="derive-key-btn">衍生金鑰</button>
        <pre id="mek-status" class="hidden"></pre>
    </div>
    <div class="container">
        <h2>步驟 2: 選擇檔案並加密</h2>
        <label for="file-upload">選擇一個檔案:</label>
        <input type="file" id="file-upload">
        <button id="encrypt-btn" disabled>加密檔案</button>
        <pre id="encrypt-status" class="hidden"></pre>
    </div>
    <div class="container">
        <h2>步驟 3: 解密檔案並驗證</h2>
        <p>點擊下方按鈕，程式將使用上一步加密後的資料進行解密，並觸發下載，讓您驗證檔案是否與原始檔案一致。</p>
        <button id="decrypt-btn" disabled>解密並下載</button>
        <pre id="decrypt-status" class="hidden"></pre>
    </div>
    <script>${cryptoJsCode}<\/script>
    <script>
        // 測試頁面的操作邏輯
        let masterKey = null, originalFile = null, encryptedPayload = {};
        const deriveKeyBtn = document.getElementById('derive-key-btn'), encryptBtn = document.getElementById('encrypt-btn'), decryptBtn = document.getElementById('decrypt-btn');
        const fileInput = document.getElementById('file-upload'), mekStatus = document.getElementById('mek-status'), encryptStatus = document.getElementById('encrypt-status'), decryptStatus = document.getElementById('decrypt-status');
        deriveKeyBtn.addEventListener('click', async () => {
            const password = document.getElementById('password').value; if (!password) return alert('請輸入密碼!');
            mekStatus.textContent = '正在衍生金鑰...'; mekStatus.classList.remove('hidden');
            const salt = new TextEncoder().encode('a-fixed-salt-for-testing');
            masterKey = await cryptoModule.deriveKeyFromPassword(password, salt);
            mekStatus.textContent = '主加密金鑰 (MEK) 已成功衍生並存於記憶體中！'; encryptBtn.disabled = false;
        });
        fileInput.addEventListener('change', (e) => { originalFile = e.target.files[0]; if(originalFile) console.log('已選擇檔案:', originalFile.name); });
        encryptBtn.addEventListener('click', async () => {
            if (!masterKey || !originalFile) return alert('請先衍生主金鑰並選擇檔案!');
            encryptStatus.textContent = '正在讀取並加密檔案...'; encryptStatus.classList.remove('hidden');
            const fileData = await originalFile.arrayBuffer();
            encryptedPayload = await cryptoModule.encryptFile(fileData, masterKey);
            encryptStatus.innerHTML = \`檔案加密成功！<br>加密後資料大小: \${encryptedPayload.encryptedData.byteLength} bytes\`;
            decryptBtn.disabled = false;
        });
        decryptBtn.addEventListener('click', async () => {
            if (!masterKey || !encryptedPayload.encryptedData) return alert('請先完成加密步驟!');
            decryptStatus.textContent = '正在解密檔案...'; decryptStatus.classList.remove('hidden');
            try {
                const decryptedData = await cryptoModule.decryptFile(encryptedPayload.encryptedData, encryptedPayload.wrappedDek, encryptedPayload.iv, masterKey);
                decryptStatus.textContent = \`檔案解密成功！大小: \${decryptedData.byteLength} bytes. 現在將觸發下載...\`;
                const blob = new Blob([decryptedData], { type: originalFile.type });
                const link = document.createElement('a');
                link.href = URL.createObjectURL(blob);
                link.download = \`[解密後]\${originalFile.name}\`;
                document.body.appendChild(link); link.click(); document.body.removeChild(link);
            } catch (error) {
                console.error("解密失敗:", error); decryptStatus.textContent = \`解密失敗! 錯誤: \${error.message}\`;
            }
        });
    <\/script>
</body>
</html>
`;

// **這是唯一的修正：使用 export const handler 來匯出函數**
export const handler = async (event) => {
    // 這個函數的唯一目的，就是回傳上面的 HTML 內容
    return {
        statusCode: 200,
        headers: {
            'Content-Type': 'text/html; charset=utf-8', // 告訴瀏覽器這是一個 HTML 頁面
        },
        body: testHtmlBody, // 將完整的 HTML 作為回應主體
    };
};
