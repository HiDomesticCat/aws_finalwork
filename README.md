dark-cloud-file-system/
├── frontend/                   # 客戶端應用程式 (例如，使用 React, Vue, Angular 或純 HTML/CSS/JS)
│   ├── index.html              # 應用程式主入口 HTML 檔案
│   ├── assets/                 # 靜態資源，如圖片、圖示
│   │   ├── images/
│   │   └── icons/
│   ├── css/                    # CSS 樣式表
│   │   └── main.css
│   ├── js/                     # JavaScript 檔案
│   │   ├── app.js              # 主要應用程式邏輯，UI互動協調
│   │   ├── auth.js             # 處理使用者註冊、登入、登出、MFA 流程
│   │   ├── crypto.js           # 核心客戶端加密/解密邏輯
│   │   │                       # (檔案內容、檔名/路徑、金鑰衍生 PBKDF2, DEK 管理, 共享金鑰處理)
│   │   ├── apiClient.js        # 封裝對後端 API 的呼叫
│   │   ├── uiManager.js        # DOM 操作和 UI 更新
│   │   └── utils.js            # 通用輔助函數
│   ├── components/             # (如果使用組件化框架)
│   │   ├── Login.js
│   │   ├── Register.js
│   │   ├── FileExplorer.js
│   │   ├── UploadModal.js
│   │   └── ShareModal.js
│   └── config/                 # (可選) 客戶端配置文件 (例如 API 端點 URL)
│       └── client-config.js
│
├── backend/                    # 後端 AWS Lambda 函數與相關配置
│   ├── lambda-functions/       # Lambda 函數原始碼
│   │   ├── auth/               # 認證相關 Lambda
│   │   │   ├── registerUser.js
│   │   │   ├── loginUser.js
│   │   │   ├── logoutUser.js
│   │   │   ├── refreshAuthToken.js
│   │   │   ├── setupMFA.js
│   │   │   ├── verifyMFA.js
│   │   │   ├── manageUserPublicKey.js  # 上傳/獲取使用者共享公鑰
│   │   │   └── (accountRecovery.js)    # (可選) 帳戶恢復相關
│   │   ├── files/              # 檔案與資料夾操作相關 Lambda
│   │   │   ├── listDirectoryContents.js
│   │   │   ├── getFileMetadata.js
│   │   │   ├── createFolder.js
│   │   │   ├── updateFileOrFolderMetadata.js # 處理重新命名等
│   │   │   ├── deleteFileOrFolder.js
│   │   │   ├── generateUploadUrl.js    # 產生 S3 預簽章上傳 URL
│   │   │   └── generateDownloadUrl.js  # 產生 S3 預簽章下載 URL
│   │   ├── shares/             # 檔案共享相關 Lambda
│   │   │   ├── createShare.js
│   │   │   ├── listReceivedShares.js
│   │   │   ├── listSentShares.js
│   │   │   ├── revokeShare.js
│   │   │   ├── (createPublicLink.js)   # (可選) 建立公開共享連結
│   │   │   └── (getPublicLinkData.js)  # (可選) 獲取公開連結資料
│   │   ├── admin/              # (如果實作管理員功能 - Extension 1 [1])
│   │   │   ├── adminListUsers.js
│   │   │   ├── adminDeleteUser.js
│   │   │   ├── adminListUserFiles.js
│   │   │   └── adminManageFile.js      # 處理管理員的檔案操作
│   │   └── utils/              # Lambda 共享的輔助函數
│   │       ├── dynamoDbHelper.js # DynamoDB 操作封裝
│   │       ├── s3Helper.js       # S3 操作封裝
│   │       └── responseHelper.js # 標準化 API 回應
│   ├── templates/              # AWS SAM 或 CloudFormation 模板
│   │   └── template.yaml       # 基礎設施即程式碼 (IaC) 定義
│   ├── layers/                 # (可選) Lambda Layers (例如共享的 npm 套件)
│   │   └── node_modules/
│   └── tests/                  # 後端單元測試和整合測試
│       ├── unit/
│       └── integration/
│
├── docs/                       # 專案文件
│   ├── API_Specification.md    # API 端點詳細說明
│   ├── Architecture.md         # 系統架構圖與說明
│   └── Setup_Guide.md          # 專案設定與部署指南
│
├── scripts/                    # 建置、部署等輔助腳本
│   ├── deploy.sh
│   └── package.sh
│
├──.gitignore                  # Git 忽略的檔案
├── package.json                # Node.js 專案依賴 (如果前端或後端使用 Node.js)
└── README.md                   # 專案概覽與說明

為了建立您的雲端檔案系統專案，特別是若您希望融入進階的隱私與安全特性（如「暗雲檔案系統」DCFS 所述），您將會需要整合多項 AWS 服務。以下是根據來源資料，專案可能用到的 AWS 服務及其在架構中的角色：

---

### 核心雲端檔案系統功能所需服務

一個典型的無伺服器 (Serverless) 架構方案，通常會包含以下核心 AWS 服務來支援使用者註冊、登入、檔案操作及監控等基本功能：

*   **Amazon API Gateway**:
    *   作為所有前端互動（例如使用者認證、檔案操作）的**統一入口**。
    *   用於建立、發佈、維護、監控及保護 RESTful API。
*   **AWS Lambda**:
    *   提供 API Gateway 端點所需的**後端運算邏輯**。
    *   例如，處理使用者註冊、登入、檔案元數據管理、以及**預簽章 URL 生成**等功能的函數。
*   **Amazon S3 (Simple Storage Service)**:
    *   作為使用者檔案（加密後儲存為二進制大型物件，blobs）的**主要儲存服務**。
    *   它也可能用於儲存使用者帳戶資訊，但對於結構化的使用者資料，Cognito 或 DynamoDB 是更佳選擇。
*   **Amazon Cognito**:
    *   負責**使用者身份與存取管理**。
    *   其**使用者集區 (User Pools)** 可用於處理註冊/登入流程及多重因素認證 (MFA)。
    *   **身份集區 (Identity Pools)** 則可在需要時為使用者提供 AWS 臨時憑證。相較於直接將憑證存於 S3/RDS，Cognito 提供了更強固且安全的解決方案。
*   **Amazon DynamoDB**:
    *   **推薦用於儲存使用者設定檔資訊、檔案元數據（加密後儲存）以及共享權限**等。
    *   其高擴展性及與 Lambda 的良好整合使其成為理想選擇.
*   **AWS CloudWatch**:
    *   用於**記錄 API 呼叫、Lambda 函數執行情況**，並可按要求監控登入成功/失敗事件。

### 進階隱私與安全特性所需服務 (DCFS 模型)

若您的專案旨在實現類似「暗雲檔案系統」(DCFS) 的更高層次隱私與安全，您將需要更深入地利用和配置上述服務，並可能需要額外的技術考量：

*   **強化使用者註冊與認證**:
    *   **Amazon Cognito User Pools**：除了基本認證，強制所有使用者啟用**多重因素認證 (MFA)**，建議使用 TOTP 而非 SMS MFA。
    *   **AWS WAF (Web Application Firewall)**:
        *   可與 Cognito 整合，部署在 API Gateway 前，以防禦針對登入/註冊端點的常見攻擊，如**憑證填充或暴力破解**。
*   **客戶端零知識加密框架**:
    *   **客戶端 JavaScript (Web Crypto API)**:
        *   在使用者瀏覽器/應用程式端執行 **AES-256-GCM 加密**所有檔案內容、檔名和目錄路徑，確保伺服器端僅處理加密後的資料。
    *   **PBKDF2 (Password-Based Key Derivation Function 2)**:
        *   用於在**客戶端**從使用者的登入密碼衍生出獨一無二的**主加密金鑰 (Master Encryption Key, MEK)**，且 MEK 絕不傳輸至伺服器。
*   **Amazon S3 上的安全儲存與存取**:
    *   **Amazon S3 版本控制**: 可啟用以防止意外覆寫或刪除加密物件。
    *   **S3 伺服器端加密 (SSE-S3 或 SSE-KMS)**: 儘管資料已進行客戶端加密，仍可為加密 blobs 提供**額外的縱深防禦層**。
*   **安全且可控的檔案共享**:
    *   **非對稱金鑰交換 (例如 RSA 或 ECC)**: 用於在使用者之間安全地共享資料加密金鑰 (DEKs)。
    *   **Amazon DynamoDB**: 共享記錄可作為**存取控制清單 (ACLs)**。
    *   **S3 預簽章 URL**: 儘管檔案是客戶端加密的，預簽章 URL 仍可授予對 S3 中加密 blob 的**限時 GET 存取權**。
    *   **AWS Lambda 與 DynamoDB**: 可用於實現**可撤銷的、限時的外部共享連結**，透過 Lambda 管理的權杖化連結，提供加密 blob 存取及加密 DEK。
*   **以隱私為中心的日誌記錄與監控**:
    *   **AWS CloudTrail**: 記錄所有對 AWS 服務的 API 呼叫，對於安全稽核至關重要，日誌應儲存在獨立的 S3 儲存桶中。
    *   **Amazon CloudWatch Logs 資料保護原則**:
        *   用於**識別並遮罩日誌中可能包含的個人可識別資訊 (PII)**，如 IP 位址、使用者名稱等。
        *   API Gateway 也允許自訂日誌格式以排除敏感欄位。
*   **網路與服務強化**:
    *   **VPC 端點 (VPC Endpoints)**:
        *   對於 S3 和 DynamoDB，使用 **VPC 閘道端點 (Gateway Endpoints)**。
        *   對於 KMS、Lambda 調用等服務，使用**介面端點 (Interface Endpoints)**，由 **AWS PrivateLink** 提供支援。這可確保流量不會經過公用網際網路，減少暴露面。
    *   **Web 應用程式防火牆 (AWS WAF)**:
        *   部署在 API Gateway 前，以防禦常見的 Web 攻擊，並可實施速率限制和封鎖惡意 IP。

### 專案擴充功能所需服務

*   **差異化使用者角色與細粒度存取控制**:
    *   **Amazon Cognito 使用者群組 (User Groups)**: 定義不同的群組（例如「Administrators」、「NormalUsers」）。
    *   **AWS IAM 角色**: 將 IAM 角色與 Cognito 群組關聯，授予調用特定 API Gateway 端點或 Lambda 函數的權限。
    *   **屬性型存取控制 (Attribute-Based Access Control, ABAC)**:
        *   利用來自 Cognito ID 權杖的使用者屬性，由 Lambda 函數在操作 DynamoDB 元數據或 S3 檔案前強制執行細粒度存取規則。
*   **加密資料搜尋 (可搜尋加密技術)**:
    *   **AWS Database Encryption SDK (借鑒信標概念)**: 在客戶端為加密的檔名或標籤計算「信標」（例如，明文的截斷 HMAC），並將其儲存在 DynamoDB 中已索引的欄位，以便伺服器端進行匹配查詢，而無需解密原始資料。
*   **安全的事件驅動通知**:
    *   **Amazon S3 事件通知**: 在物件創建時觸發 Lambda 函數。
    *   **AWS Lambda**: 處理 S3 事件並向 SNS 主題發佈訊息。
    *   **Amazon SNS (Simple Notification Service)**: 使用者或其他服務可訂閱此主題以接收通知。通知內容需謹慎設計，**不包含明文敏感資料**。
    *   **AWS KMS (Key Management Service)**: 可用於對 SNS 訊息進行伺服器端加密。
*   **隱私保護的資料視覺化**:
    *   主要依賴於**伺服器端的聚合統計**（例如總儲存空間、檔案數量，基於不透明的加密 blob 和元數據）以及**客戶端在本地解密相關元數據後進行的視覺化**。

總之，您的專案會以 **API Gateway、Lambda、S3、Cognito 和 DynamoDB** 作為核心，並透過利用其進階特性、搭配客戶端加密技術，以及整合 **WAF、CloudTrail、CloudWatch** 等服務，來實現從基礎功能到高度隱私安全的雲端檔案系統。

---

在您的專案中，Amazon API Gateway 作為所有前端互動的統一入口點，而 **AWS Lambda 則提供了 API Gateway 端點所需的後端運算邏輯**。以下是您需要在 Lambda 中建立的服務與函數，並盡可能詳述其職責：

### 1. 使用者管理相關服務 (User Management Services)

*   **使用者註冊與登入處理函數**
    *   **角色：** 驗證使用者憑證，管理會話狀態。
    *   **功能詳述：**
        *   **憑證驗證：** 接收來自 API Gateway 的請求，利用 Amazon Cognito User Pools 驗證使用者名稱和密碼。這涉及與 Cognito 服務的互動，例如使用 `InitiateAuthCommand` 或 `RespondToAuthChallenge` (用於客製化驗證流程)。
        *   **會話管理：** 成功驗證後，管理會話狀態，並可能生成 JWT (JSON Web Token)。
        *   **密碼處理：** 雖然專案強調客戶端加密，但使用者註冊時密碼的雜湊與儲存通常在後端（透過 Cognito）處理。
        *   **使用者基本資料儲存：** 如果 DynamoDB 用於儲存使用者設定檔，此函數將執行 `PutItem` 或 `UpdateItem` 操作以儲存使用者基本資料。
*   **Cognito PreSignUp 觸發函數**
    *   **角色：** 在使用者註冊前自動確認已知使用者，或執行其他註冊前驗證邏輯。
    *   **功能詳述：**
        *   **`PreSignUpHandler.handlePreSignUpTriggerEvent(event)`：** 這是 Lambda 函數的入口點，接收來自 Cognito PreSignUp 觸發器的事件。
        *   **使用者資料查詢：** 內部可能使用 `DynamoDBUserRepository` 掃描 DynamoDB 表格 (`ScanCommand`)，以判斷註冊使用者是否為已知使用者或符合特定條件。
        *   **自動確認邏輯：** 根據查詢結果，修改 `event` 物件以自動確認使用者 (`event.response.autoConfirmUser = true`) 或拒絕註冊。

### 2. 檔案操作相關服務 (File Operation Services)

*   **檔案上傳預簽章 URL 生成函數**
    *   **角色：** 接收客戶端上傳檔案的請求，生成 S3 預簽章 URL 供客戶端直接上傳加密資料。
    *   **功能詳述：**
        *   **`generatePresignedUrl(bucketName, key, expiresIn, clientConfig)` (概念性函數簽名)：**
            *   接收 S3 儲存桶名稱、物件金鑰 (S3 路徑) 和有效期限等參數。
            *   呼叫 S3 API (`s3:PutObject`) 生成預簽章 URL。
            *   可根據檔案大小和網路類型估算傳輸時間，並將此時間設定為 `expiresIn` 參數，以限制 URL 的有效時間。
            *   確保 Lambda 函數僅被授予「最小權限」 (Principle of Least Privilege)，即只有 `s3:PutObject` 和 `s3:ListBucket` 等必要權限，並限定於特定 S3 前綴。
        *   **元數據記錄：** 在生成 URL 後，或在客戶端上傳成功後的某個環節，將檔案的加密元數據（如 `S3ObjectKey`、`EncryptedDEK`、`FileSize`、`EncryptedMIMEType`、`HMAC` 等）寫入 DynamoDB。這涉及 DynamoDB 的 `PutItemCommand` 或 `UpdateItemCommand`.
*   **檔案下載/檢視預簽章 URL 生成與權限驗證函數**
    *   **角色：** 接收客戶端下載/檢視檔案的請求，驗證權限，並生成 S3 預簽章 URL。
    *   **功能詳述：**
        *   **權限驗證：** 查詢 DynamoDB 中的使用者檔案元數據或共享記錄 (ACLs) 以驗證使用者是否有權存取該加密檔案。
        *   **`generatePresignedUrl(bucketName, key, expiresIn, clientConfig)` (概念性函數簽名)：**
            *   呼叫 S3 API (`s3:GetObject`) 生成預簽章 URL。
            *   確保 Lambda 函數僅被授予 `s3:GetObject` 等必要權限，並限定於特定 S3 前綴。
            *   預簽章 URL 提供對加密 blob 的限時 GET 存取權限，但 DEK (資料加密金鑰) 的存取仍由共享機制控制。
*   **檔案刪除/重新命名函數**
    *   **角色：** 處理檔案的刪除或重新命名操作，更新 DynamoDB 中的元數據和 S3 中的實際檔案。
    *   **功能詳述：**
        *   **元數據更新/刪除：** 執行 DynamoDB 的 `UpdateItemCommand` (用於重新命名，更新 `EncryptedPath`) 或 `DeleteItemCommand` (用於刪除檔案的元數據記錄).
        *   **S3 物件操作：** 執行 S3 的刪除物件操作 (例如 `DeleteObjectCommand`)。
        *   **權限驗證：** 確保請求者具有相應的管理員或擁有者權限。

### 3. 安全與隱私增強相關服務 (Security and Privacy Enhancement Services)

*   **檔案共享處理函數**
    *   **角色：** 管理檔案的共享連結，包括生成、儲存、驗證和撤銷共享權杖。
    *   **功能詳述：**
        *   **`generateShareToken(fileID, recipientID, expirationTime)` (概念性函數)：**
            *   生成一個唯一的、隨機的共享權杖。
            *   將權杖與加密的 DEK (資料加密金鑰) (`Enc_DEK_for_Recipient`) 儲存於 DynamoDB 中，並與檔案 ID 及過期時間關聯，作為共享記錄 (ACLs)。
        *   **`validateShareTokenAndProvideInfo(shareToken)` (概念性函數)：**
            *   接收客戶端提供的共享權杖。
            *   查詢 DynamoDB 驗證權杖的有效性。
            *   若有效，返回 S3 位置和加密的 DEK，供客戶端下載和解密。
        *   **`revokeShareToken(shareToken)` (概念性函數)：** 在 DynamoDB 中刪除對應的共享權杖條目以撤銷存取權。
*   **S3 事件觸發通知函數**
    *   **角色：** 響應 S3 物件事件 (如新檔案上傳)，發送通知。
    *   **功能詳述：**
        *   **`handler(event)`：** S3 事件通知會觸發此 Lambda 函數。
        *   **訊息發佈：** 接收 S3 事件後，向 Amazon SNS 主題發佈訊息.
        *   **隱私保護：** 通知訊息內容必須被精心設計，避免洩露任何明文敏感資訊 (如檔名)。訊息應是通用性的 (例如 "新檔案已上傳") 或僅包含加密/假名化的識別碼，由客戶端負責解密詳細資訊. Lambda 函數僅能看到加密的 S3 物件金鑰，無法存取真實檔案內容或檔名。
*   **可搜尋加密 (Searchable Encryption) 查詢函數**
    *   **角色：** 支援在不解密原始數據的情況下，對加密元數據執行搜尋。
    *   **功能詳述：**
        *   **`searchByBeacon(beacon)` (概念性函數)：**
            *   接收來自客戶端的「信標」(beacon)，此信標是加密檔名或標籤經雜湊處理後的確定性表示。
            *   執行 DynamoDB 的 `QueryCommand` 或 `ScanCommand`，比對 DynamoDB 中儲存的信標欄位。
            *   返回匹配的加密元數據記錄，由客戶端進行解密和顯示。

### 4. 日誌與監控相關服務 (Logging and Monitoring Services)

*   **DynamoDB Streams 事件處理函數**
    *   **角色：** 處理來自 DynamoDB Stream 的記錄，用於內部日誌記錄、審計或其他後續處理。
    *   **功能詳述：**
        *   **`handler(event, context)`：** Lambda 函數的入口點，接收 DynamoDB Stream 的事件，其中包含資料修改記錄.
        *   **`logDynamoDBRecord(record)`：** 處理每一條 DynamoDB Stream 記錄，並記錄相關資訊，例如操作類型、資料庫/集合名稱和完整的文檔內容 (若適用).
        *   **批次項目失敗報告 (Reporting Batch Item Failures)：** 如果處理過程中發生錯誤，函數應回傳失敗記錄的序列號，以便 Lambda 服務重試處理這些失敗的項目.
*   **聚合統計資料函數 (可選，用於資料視覺化)**
    *   **角色：** 收集並聚合非敏感的使用情況統計資料，供伺服器端視覺化或分析。
    *   **功能詳述：**
        *   可以定期觸發 (例如使用 EventBridge Cron 表達式)，掃描 DynamoDB 中的加密元數據。
        *   **`aggregateUsageMetrics()` (概念性函數)：** 統計每個使用者的加密物件數量、總儲存大小等聚合指標。這些操作應避免涉及解密，確保零知識原則。

總之，您的專案會大量依賴 Lambda 函數來實現後端的核心業務邏輯，從使用者認證到複雜的檔案操作和隱私增強功能。每個 Lambda 函數都將被設計為輕量級且專注於特定任務，並與 API Gateway、DynamoDB 和 S3 緊密協同工作。