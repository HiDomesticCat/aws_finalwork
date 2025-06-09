# DCFS 雲端檔案系統 (進階版)

這是一個基於 AWS 無伺服器 (Serverless) 架構，並以隱私優先和零知識加密為核心原則所建構的現代化雲端檔案系統。系統確保了 private 類型檔案的內容，在離開使用者瀏覽器前就已完成加密，即使是系統管理員也無法窺探其真實內容，真正實現了使用者對其數據的完全主權。

## ✨ 核心特性

本專案實現了一個包含三種使用者角色和兩種檔案存取類型的完整權限管理系統。

### 三種使用者角色

#### 未登入訪客
僅能瀏覽和下載被設定為「公開」的檔案。

#### 一般使用者
- 可以上傳、下載、重新命名和刪除所有屬於自己的檔案
- 可以將檔案設定為 public (公開) 或 private (私密)
- 可以瀏覽和下載系統中所有的 public 檔案

#### 管理員 (Admin)
- 擁有一般使用者的所有權限
- 可以查看系統中所有使用者的所有檔案元數據
- 為了保護使用者隱私，管理員在查看他人 private 檔案時，僅能看到檔名、擁有者等基本資訊，無法存取檔案內容或加密金鑰
- 可以刪除系統中的任意一個檔案

### 兩種檔案類型

#### public (公開檔案)
檔案以原始形式上傳，任何人都可以預覽和下載。

#### private (私密檔案)
檔案在客戶端 (瀏覽器) 使用只有使用者知道的密碼衍生金鑰進行加密後，才上傳至雲端。伺服器端儲存的永遠是密文，確保了資料的絕對隱私。

### 零知識加密框架

- 所有 private 檔案的加解密操作，均在客戶端透過瀏覽器內建的 Web Crypto API 完成
- 採用「兩把鑰匙」模型：由使用者密碼衍生的主加密金鑰 (MEK) 永不離開瀏覽器，僅用於加密/解密每個檔案的一次性資料加密金鑰 (DEK)，兼顧了安全性與效能

### 安全、高效的傳輸

所有檔案的上傳和下載均採用 Amazon S3 預簽章 URL (Pre-signed URL) 機制。客戶端在通過權限驗證後，會獲取一個有時效性的直接存取連結，將檔案直接與 S3 進行傳輸，繞過了後端運算層，大幅提升了大檔案傳輸的效率和穩定性。

## ⚙️ 系統架構

本專案完全基於 AWS 無伺服器 (Serverless) 服務建構，具備高可用、高擴展性且成本低廉的特性。

```
+----------------+      (HTTPS)       +-----------------+      (IAM)       +----------------+
|   前端應用     | <----------------> |  API Gateway    | <------------> |   AWS Lambda   |
| (index.html)   |      (API Call)      |  (REST API)     |    (Trigger)     |  (業務邏輯)    |
+----------------+                      +-------+---------+                  +-------+--------+
       ^                                        |                              |        |
       | (S3 Pre-signed URL)                      | (Auth)                       | (DDB)  | (S3)
       |                                        |                              |        |
       +------------------------------------+   |                              |        |
       |                                    v   v                              v        v
+----------------+                      +-----------------+            +---------------+
|   Amazon S3    |                      |  Amazon Cognito |            | Amazon DynamoDB|
|  (檔案儲存)    |                      | (身份驗證與授權)  |            |  (元數據儲存)  |
+----------------+                      +-----------------+            +---------------+
```

### 系統組件說明

- **Amazon API Gateway**: 作為所有 API 請求的統一入口，負責路由管理、CORS 處理以及呼叫 Cognito Authorizer 進行權杖驗證
- **AWS Lambda**: 專案的核心運算層，所有後端業務邏輯都在這裡實現
- **Amazon S3**: 作為使用者檔案（加密後的 private 檔或原始的 public 檔）的主要儲存服務
- **Amazon DynamoDB**: 作為專案的元數據資料庫，儲存使用者資料和檔案的詳細資訊
- **Amazon Cognito**: 負責使用者身份與存取管理，處理註冊/登入流程，並透過 JWT 核發包含使用者角色資訊的身份權杖

## 📄 程式碼結構與功用

### 前端 (frontend/index.html)

一個單一的 HTML 檔案，包含了完整的 UI、加密邏輯和應用程式邏輯。

#### cryptoModule (物件)
負責所有客戶端的加密操作：
- `deriveKeyFromPassword`: 從使用者密碼安全地衍生出主加密金鑰 (MEK)
- `encryptFile`: 使用「信封加密」模式，產生資料加密金鑰 (DEK) 來加密檔案，再用 MEK 來加密 DEK
- `decryptFile`: 加密的逆向過程，用於檔案預覽或下載後的解密

#### apiClient (物件)
封裝了所有對後端 API 的 fetch 呼叫，例如 `apiClient.login(email, password)`。

#### 事件處理函式
- `handleLogin`, `handleRegister`, `logout`: 處理使用者身份驗證的流程
- `uploadFile`: 處理完整的檔案上傳流程，包括呼叫加密模組、請求上傳 URL、以及將加密後的資料 PUT 到 S3
- `loadMyFiles`, `loadPublicFiles`, `loadAdminFiles`: 呼叫對應的 API 來獲取不同權限下的檔案列表
- `render...` 函式: 將從 API 獲取的資料動態地渲染成 HTML 列表

### 後端 (backend/lambda-functions/)

每個 Lambda 函數都是一個獨立的 Node.js 模組，負責處理一個特定的 API 請求。

| API 端點 (Method Path) | 後端 Lambda 函數 (.js 檔案) | 功用說明 |
|------------------------|---------------------------|----------|
| `POST /auth/register` | `auth/registerUser.js` | 註冊新使用者到 Cognito，並在 DynamoDB 建立使用者紀錄 |
| `POST /auth/login` | `auth/loginUser.js` | 驗證使用者憑證，回傳 Cognito 核發的 JWT |
| `GET /auth/me` | `auth/getMe.js` | (需登入) 解析有效的 JWT，回傳當前使用者的身份資訊與角色 |
| `GET /files/public` | `files/listPublicFiles.js` | (公開) 查詢並回傳所有 AccessType 為 public 的檔案列表 |
| `GET /files/my-files` | `files/listMyFiles.js` | (需登入) 查詢並回傳當前登入使用者擁有的所有檔案 |
| `POST /files/upload` | `files/requestUploadUrl.js` | (需登入) 在 DynamoDB 建立檔案元數據，並產生 S3 預簽章上傳 URL |
| `GET /files/{fileId}/download` | `files/requestDownloadUrl.js` | (公開) 產生檔案的 S3 預簽章下載 URL。函數內部會檢查，若為私密檔案則需驗證權杖 |
| `PUT /files/{fileId}` | `files/updateFileMetadata.js` | (需登入) 重新命名一個檔案（僅更新 DynamoDB 中的元數據） |
| `DELETE /files/{fileId}` | `files/deleteFile.js` | (需登入) 刪除一個檔案，擁有者或管理員可執行 |
| `GET /admin/files` | `admin/adminListAllFiles.js` | (需管理員權限) 回傳系統中所有檔案的列表，並對私密檔案資訊做隱私處理 |

## 🚀 AWS Web 介面手動部署完整教學

這份指南將引導您僅使用 AWS 的網頁管理介面，一步步將專案的後端服務建置起來。

### 第一部分：建立基礎服務 (資料與身份)

#### 1. 建立 Cognito 使用者集區

1. 前往 Cognito 服務，建立一個名為 `dcfs-user-pool` 的使用者集區
2. 在設定中，登入選項選擇 **Email**
3. 在 App integration 步驟，App 類型選擇 **Public client**，並建立一個名為 `dcfs-app-client` 的應用程式用戶端
4. **建立群組**: 在建立好的 User Pool 中，前往 Users 頁籤 → Groups → Create group，建立一個名為 `admin` 的群組
5. **記錄資訊**: 記下 User pool ID 和 Client ID

#### 2. 建立 DynamoDB 資料表

1. 前往 DynamoDB 服務
2. 建立一個名為 `Users` 的資料表，主鍵 (Partition key) 為 `UserId` (String)
3. 建立一個名為 `Files` 的資料表，主鍵為 `FileId` (String)
4. **建立索引**: 進入 Files 表，在 Indexes 頁籤中，建立兩個全域二級索引 (GSI)：
   - `OwnerIdIndex`: Partition key 為 `OwnerId` (String)
   - `AccessTypeIndex`: Partition key 為 `AccessType` (String)

#### 3. 建立 S3 儲存桶

1. 前往 S3 服務，建立一個全域唯一的儲存桶
2. 進入儲存桶的 Permissions 頁籤，編輯 CORS 設定，貼上以下 JSON 以允許前端上傳：

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["PUT","POST","DELETE","GET"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": []
  }
]
```

#### 4. 建立 Lambda Layers

##### 建立 dcfs-utils-layer：
1. 在本機建立 `nodejs` 資料夾，裡面放入 `responseHelper.js` 和 `package.json` (內容為 `{"type": "module"}`)
2. 將 `nodejs` 資料夾壓縮為 .zip 檔並上傳，建立 Layer

##### 建立 npm-dependencies-layer：
1. 在本機建立 `npm-layer/nodejs` 資料夾
2. 在該資料夾中執行 `npm install aws-jwt-verify jsonwebtoken`
3. 將 `nodejs` 資料夾壓縮為 .zip 檔並上傳，建立 Layer

### 第二部分：建立所有 Lambda 函數

對於上文「API 端點與後端函數對應」表格中的每一個 Lambda 函數，請重複以下流程：

1. **建立函數**: 在 Lambda 服務中 Create function，選擇 Node.js 22.x 和現有的 LabRole
2. **貼上程式碼**: 將對應的完整程式碼貼入 index.js 編輯器中並點擊 Deploy
3. **附加 Layers**: 將 `dcfs-utils-layer` 和 `npm-dependencies-layer` 都附加到函數上
4. **設定環境變數**: 根據程式碼的需求，加入以下環境變數：
   - `USER_POOL_ID`
   - `USER_POOL_CLIENT_ID`
   - `USERS_TABLE_NAME`
   - `FILES_TABLE_NAME`
   - `FILE_BUCKET_NAME`

### 第三部分：設定 API Gateway

#### 1. 建立 REST API
建立一個名為 `dcfs-api` 的新 REST API。

#### 2. 建立 Authorizer
在 Authorizers 頁面，建立一個 Cognito 類型的授權方，並將其連接到您建立的 `dcfs-user-pool`。

#### 3. 建立資源與方法

1. 依照上文的 API 列表，逐一建立所有資源路徑（如 `/auth/register`, `/files/public`, `/admin/files` 等）
2. 為每個路徑建立對應的 HTTP 方法 (GET, POST, PUT, DELETE)
3. 將每個方法整合到對應的 Lambda 函數，並勾選「Lambda 代理整合」
4. 設定每個方法的授權：需要登入的設為 `CognitoAuthorizer`，公開的設為 `NONE`

#### 4. 啟用 CORS
在根目錄 `/` 上 Enable CORS。

#### 5. 部署 API
將 API 部署到 `prod` 階段，並記下產生的 Invoke URL。

### 第四步：測試

#### 1. 設定管理員
前往 Cognito 主控台，將您的測試帳號手動加入到 `admin` 群組中。

#### 2. 執行測試
使用 Postman 或 Bruno，匯入您之前建立的測試集合檔，並將環境變數 `baseUrl` 設定為您部署後得到的 Invoke URL，即可開始完整的 API 測試。