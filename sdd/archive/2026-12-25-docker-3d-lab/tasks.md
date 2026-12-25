## 任務清單

- [x] 確認本機 Docker daemon 可正常連線與系統架構（arm64／amd64）
- [x] 建立 `docker-3d-lab/Dockerfile`（`node:22-trixie-slim` + headless `blender` + `python3-numpy` + Playwright 系統相依套件）
- [x] 建立 `docker-3d-lab/docker-compose.yml`（掛載 `./workspace`、named volume `/workspace/node_modules`、`127.0.0.1:5173:5173`、`shm_size: 1gb`）
- [x] 建立 `docker-3d-lab/workspace/package.json` 與 `vite.config.js`（鎖定 `three`、`vite`、`playwright` 與 `--host 0.0.0.0`）
- [x] 建置 Docker image 並安裝依賴（若 Playwright 不支援 trixie arm64，停下回報並改拆 `web`＋`blender` 雙 service）
- [x] 撰寫 `workspace/scripts/make_test_glb.py` 並以 headless Blender 匯出測試 `.glb`
- [x] 撰寫最小 `three.js` 頁面（`index.html`、`src/main.js`）透過 Vite 載入該測試 `.glb`
- [x] 撰寫 `workspace/scripts/verify_render.mjs` 並執行 Playwright SwiftShader 截圖自檢（含 WebGL2、console error、非純黑檢查）
- [x] 建立 `docker-3d-lab/README.md` 記錄常用指令與版本資訊

## 驗收條件

- 情境：當在容器內執行 `node -v` 與 `blender --version`，就正常輸出 Node.js 22 與 Blender 4.x（或實際確認之相容版本號），且無缺件錯誤
- 情境：當在容器內執行 `blender --background --python /workspace/scripts/make_test_glb.py`，就在 `/workspace/public/test.glb` 產出有效的 `.glb` 檔案
- 情境：當啟動 Compose 並從 Mac 本機瀏覽器開啟 `http://localhost:5173`，就看到載入 `test.glb` 的 `three.js` 3D 畫面，且不受本機 `file://` CORS 限制
- 情境：當在容器內執行 `node /workspace/scripts/verify_render.mjs`，就透過 SwiftShader 軟體渲染產出一張截圖 PNG，且終端回報 WebGL2 可用、console error 為 0、圖片非純黑／單色
- 情境：當在本機查看 `docker-3d-lab/workspace/` 時，就看得到程式碼、`.glb` 與截圖，且不被容器內 `node_modules` 覆蓋或衝突
