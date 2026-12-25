## 為什麼做

使用者不打算手動在 Blender 拉介面建模，而是全部交由 AI（撰寫 `three.js` 與 Blender Python 腳本）產出 3D 場景與模型。為了避免 AI 反覆安裝套件、執行腳本、截圖除錯時污染 macOS 本機環境，需要建立一個隔離、可重現且經三方 CLI（Codex、Claude Code、GitHub Copilot）聯合審查修正後的 Docker 3D 實驗環境。

- 需求分類：新功能
- 目標平台：macOS（Apple Silicon arm64 優先）

## 要改什麼

- 新增獨立子目錄 `docker-3d-lab/`，整合 `Node.js 22`、`three.js`、`Vite`、headless `Blender` 與 `Playwright`（Chromium SwiftShader 軟體渲染）。
- 針對三方聯合審查風險預先修正：
  1. **避開 Debian Bookworm 的舊版 Blender 3.4.1**：基底優先採用 `node:22-trixie-slim`（搭 Blender 4.x 與 `python3-numpy` 確保 glTF 匯出正常）；若 build 時遇到 Playwright 不支援 trixie arm64，則依審查備案拆分為 `web`（bookworm）與 `blender`（trixie）兩個 service。
  2. **避免 `node_modules` 被掛載覆蓋**：在 `docker-compose.yml` 使用 named volume 掛載 `/workspace/node_modules`，並將 `three`、`vite`、`playwright` 統一寫進 `workspace/package.json` 鎖版，於容器建置／初始化時以 `npm ci`（或首次 `npm install` 產生 lockfile 後改用 `npm ci`）安裝。
  3. **網路與容器安全**：`docker-compose.yml` 設定 `127.0.0.1:5173:5173`（僅限本機 Mac 瀏覽器開啟吃原生 GPU 加速）、Vite 啟動加 `--host 0.0.0.0`、容器設定 `shm_size: 1gb`。
  4. **WebGL 軟體渲染與非黑屏驗證**：Playwright 啟動參數固定帶入 `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`，並以真實載入 `.glb` 的 `three.js` 頁面驗證 zero console error、WebGL2 可用且截圖非純黑／非單色。
  5. **明確區分開發入口**：以 Vite 作為主要開發與預覽伺服器（避免本機 `file://` 擋住 ES module 與 `.glb` 載入），不與單檔 HTML 混用。

## 影響範圍

| 檔案 | 動作 | 說明 |
|------|------|------|
| `docker-3d-lab/Dockerfile` | 新增 | 建置含 Node.js 22、headless Blender、python3-numpy、Playwright／Chromium 的容器映像 |
| `docker-3d-lab/docker-compose.yml` | 新增 | 設定 `./workspace:/workspace`、`/workspace/node_modules` named volume、`127.0.0.1:5173:5173` 與 `shm_size: 1gb` |
| `docker-3d-lab/workspace/package.json` | 新增 | 鎖定 `three`、`vite`、`playwright` 依賴與常用 scripts |
| `docker-3d-lab/workspace/vite.config.js` | 新增 | 設定 `server.host: '0.0.0.0'` 與 port `5173` |
| `docker-3d-lab/workspace/index.html` | 新增 | 最小 `three.js` 測試頁，載入 Blender 匯出的測試 `.glb` |
| `docker-3d-lab/workspace/src/main.js` | 新增 | 最小 `three.js` 場景、燈光、鏡頭與 `GLTFLoader` |
| `docker-3d-lab/workspace/scripts/make_test_glb.py` | 新增 | headless Blender（Cycles CPU／相容 API）匯出測試 `.glb` 的極簡腳本 |
| `docker-3d-lab/workspace/scripts/verify_render.mjs` | 新增 | Playwright + SwiftShader 截圖自檢腳本（檢查 WebGL2、console error、非單色畫面） |
| `docker-3d-lab/README.md` | 新增 | 精簡的啟動、Blender 轉檔、截圖驗證與常見排錯指令 |
