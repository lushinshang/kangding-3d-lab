## 為什麼做

依 **`1 → 2 → 3 → 4`** 優化路線，前三階段（V2.6 Meshopt＋BVH、V2.7 剖面切片＋3D 標註、V2.8 海面倒影修復＋航行搖晃）均已歸檔。本輪進入收尾的 **階段 4：工程體質整理與文件同步**，解決先前審查累積下來的工程衛生與文件漂移：

1. **Docker 建置尚未可重現且缺少 `.dockerignore`**：`Dockerfile` 仍使用 `npm install` 且沒複製 `package-lock.json`；缺少 `.dockerignore` 會把 `before/` 與大量 PNG 截圖誤送入 build context。
2. **缺少一鍵全量回歸腳本**：目前 `package.json` 分別有 `verify`、`verify:kangding`、`verify:kangding:v2`，尚未串接為 `verify:all`。
3. **文件停留於 V2.4**：`README.md`、`docker-3d-lab/README.md` 與 `docker-3d-lab-guide.html` 尚未同步 V2.5～V2.8 的最新能力、數據（GLB 1.16 MB、29 項互動、12 張截圖）與所有歸檔紀錄。

- 需求分類：重構（工程體質與文件同步）
- 設計取捨：
  - **不強制重建**正在執行中的 `docker-3d-lab` 容器（避免無謂重載 Playwright Chromium），僅完成 `.dockerignore`、`Dockerfile` 升級為 `npm ci`，並做語法檢查。
  - **不更動**任何 3D 模型、shader 與互動功能。
  - 確保 **100% 保持可追溯**：每份本地圖片與檔案連結都以腳本驗證存在。

## 要改什麼

- **Docker 工程衛生（`docker-3d-lab/`）**：
  - 新增 `docker-3d-lab/.dockerignore`，排除 `workspace/node_modules`、`workspace/before`、`workspace/*.png`、`workspace/dist`、`.DS_Store`。
  - 更新 `docker-3d-lab/Dockerfile` 改為 `COPY workspace/package.json workspace/package-lock.json ./` ＋ `RUN npm ci --no-audit --no-fund`。
- **一鍵回歸腳本（`docker-3d-lab/workspace/package.json`）**：
  - 新增 `"verify:all": "npm run verify && npm run verify:kangding && npm run verify:kangding:v2"`。
- **全面同步文件至 V2.8**：
  - 更新根目錄 `README.md`：同步 V2.5（戶外海空 PMREM＋`normalMap`＋水線濕潤／鹽漬）、V2.6（Meshopt 1.16 MB＋BVH 0.095 ms）、V2.7（剖面切片＋3D 標註）、V2.8（海面倒影柔化＋航行搖晃）、全部 12 張截圖與已歸檔 SDD 清單。
  - 更新 `docker-3d-lab/README.md`：補上 `optimize:kangding:v2`、`verify:all` 與 `.dockerignore`/`npm ci` 說明。
  - 更新 `docker-3d-lab-guide.html`：同步 V2.8 最新成果與連結，並以 Python 腳本驗證 HTML 可解析與全部本地連結存在。

## 影響範圍

| 檔案 | 動作 | 說明 |
|------|------|------|
| `docker-3d-lab/.dockerignore` | 新增 | 排除 `node_modules`、`before/`、`*.png`、`dist/` 等建置雜訊 |
| `docker-3d-lab/Dockerfile` | 修改 | 複製 `package-lock.json` 並改用 `npm ci` |
| `docker-3d-lab/workspace/package.json` | 修改 | 新增 `verify:all` |
| `README.md` | 修改 | 同步至 V2.8 與全部已歸檔 SDD 紀錄 |
| `docker-3d-lab/README.md` | 修改 | 補上 `optimize:kangding:v2`、`verify:all` 與 Docker 衛生說明 |
| `docker-3d-lab-guide.html` | 修改 | 同步至 V2.8 成果與截圖連結 |
