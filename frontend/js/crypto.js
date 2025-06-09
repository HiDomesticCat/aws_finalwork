// frontend/js/crypto.js

// 這是一個自給自足的加密模組，使用瀏覽器內建的 Web Crypto API

const cryptoModule = {
    /**
     * 從使用者密碼和鹽值衍生出一個主加密金鑰 (MEK)。
     * @param {string} password - 使用者輸入的密碼。
     * @param {Uint8Array} salt - 一個隨機的鹽值 (建議為每個使用者儲存一個唯一的鹽值)。
     * @returns {Promise<CryptoKey>} - 一個可用於加密其他金鑰的 AES-KW CryptoKey。
     */
    async deriveKeyFromPassword(password, salt) {
        const passwordBuffer = new TextEncoder().encode(password);
        // 1. 將密碼匯入成一個可衍生的基礎金鑰
        const baseKey = await crypto.subtle.importKey(
            'raw',
            passwordBuffer,
            { name: 'PBKDF2' },
            false,
            ['deriveKey']
        );

        // 2. 使用 PBKDF2 演算法進行金鑰衍生
        return crypto.subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: 100000, // 迭代次數，越高越安全但速度越慢
                hash: 'SHA-256'
            },
            baseKey,
            { name: 'AES-KW', length: 256 }, // AES-KW (Key Wrapping) 演算法，專門用於加密金鑰
            true, // 金鑰是否可被匯出 (此處設為 true 以便包裹/解包裹)
            ['wrapKey', 'unwrapKey']
        );
    },

    /**
     * 加密一個檔案。
     * @param {ArrayBuffer} fileData - 檔案內容的 ArrayBuffer。
     * @param {CryptoKey} masterKey - 從密碼衍生的主加密金鑰 (MEK)。
     * @returns {Promise<object>} - 一個包含加密資料、被包裹的 DEK 和 IV 的物件。
     */
    async encryptFile(fileData, masterKey) {
        // 1. 為這個檔案產生一個一次性的、隨機的資料加密金鑰 (DEK)
        const dek = await crypto.subtle.generateKey(
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt', 'decrypt']
        );

        // 2. 使用主金鑰 (MEK) 來「包裹」(加密) 這個 DEK
        const wrappedDek = await crypto.subtle.wrapKey(
            'raw', // 包裹格式
            dek,
            masterKey,
            { name: 'AES-KW' }
        );

        // 3. 產生一個隨機的初始向量 (IV)，每次加密都必須不同
        const iv = crypto.getRandomValues(new Uint8Array(12));

        // 4. 使用 DEK 和 IV 來加密實際的檔案內容
        const encryptedData = await crypto.subtle.encrypt(
            { name: 'AES-GCM', iv: iv },
            dek,
            fileData
        );

        return {
            encryptedData, // 加密後的檔案內容 (ArrayBuffer)
            wrappedDek,    // 被包裹的 DEK (ArrayBuffer)
            iv             // 初始向量 (Uint8Array)
        };
    },

    /**
     * 解密一個檔案。
     * @param {ArrayBuffer} encryptedData - 加密後的檔案內容。
     * @param {ArrayBuffer} wrappedDek - 被包裹的 DEK。
     * @param {Uint8Array} iv - 加密時使用的初始向量。
     * @param {CryptoKey} masterKey - 從密碼衍生的主加密金鑰 (MEK)。
     * @returns {Promise<ArrayBuffer>} - 解密後的檔案內容。
     */
    async decryptFile(encryptedData, wrappedDek, iv, masterKey) {
        // 1. 使用主金鑰 (MEK) 來「解包裹」(解密) DEK
        const dek = await crypto.subtle.unwrapKey(
            'raw',
            wrappedDek,
            masterKey,
            { name: 'AES-KW' },
            { name: 'AES-GCM', length: 256 },
            true,
            ['encrypt', 'decrypt']
        );

        // 2. 使用解密後的 DEK 和 IV 來解密檔案內容
        const decryptedData = await crypto.subtle.decrypt(
            { name: 'AES-GCM', iv: iv },
            dek,
            encryptedData
        );

        return decryptedData;
    }
};
