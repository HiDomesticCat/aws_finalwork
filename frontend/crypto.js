// crypto.js - 客戶端加密/解密模組

const cryptoModule = {
    /**
     * 從使用者密碼和固定的鹽值衍生出主加密金鑰 (MEK)
     */
    async deriveKeyFromPassword(password, salt) {
        const passwordBuffer = new TextEncoder().encode(password);
        const baseKey = await crypto.subtle.importKey('raw', passwordBuffer, { name: 'PBKDF2' }, false, ['deriveKey']);
        return crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
            baseKey,
            { name: 'AES-KW', length: 256 }, // AES Key Wrapping 演算法
            true,
            ['wrapKey', 'unwrapKey']
        );
    },

    /**
     * 加密檔案
     * @returns {object} - 包含加密後資料、被包裝的 DEK 和 IV
     */
    async encryptFile(fileData, masterKey) {
        // 1. 為此檔案產生一個一次性的資料加密金鑰 (DEK)
        const dek = await crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt', 'decrypt']
        );

        // 2. 使用主金鑰 (MEK) 來加密/包裝 DEK
        const wrappedDek = await crypto.subtle.wrapKey('raw', dek, masterKey, { name: 'AES-KW' });

        // 3. 使用 DEK 來加密檔案內容
        const iv = crypto.getRandomValues(new Uint8Array(12)); // 產生一個隨機的初始化向量
        const encryptedData = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, dek, fileData);

        return { encryptedData, wrappedDek, iv };
    },

    /**
     * 解密檔案
     */
    async decryptFile(encryptedData, wrappedDek, iv, masterKey) {
        // 1. 使用主金鑰 (MEK) 來解密/解包裝 DEK
        const dek = await crypto.subtle.unwrapKey(
            'raw',
            wrappedDek,
            masterKey,
            { name: 'AES-KW' },
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt', 'decrypt']
        );

        // 2. 使用解密後的 DEK 來解密檔案內容
        return crypto.subtle.decrypt({ name: 'AES-GCM', iv }, dek, encryptedData);
    }
};
