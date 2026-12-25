## 任務清單

- [x] 1. 新增 `docker-3d-lab/.dockerignore`，並更新 `docker-3d-lab/Dockerfile` 使用 `package-lock.json`＋`npm ci`
- [x] 2. 在 `docker-3d-lab/workspace/package.json` 新增 `verify:all` 腳本，並確認 JSON 格式正確
- [x] 3. 同步更新根目錄 `README.md` 與 `docker-3d-lab/README.md` 至 V2.8（含最新數據、12 張截圖、指令與歸檔紀錄）
- [x] 4. 同步更新 `docker-3d-lab-guide.html` 至 V2.8，並用 Python 腳本驗證 HTML 語法與所有本地圖片／檔案連結存在
- [x] 5. 檢查 `docker-3d-lab/.dockerignore`、`Dockerfile`、`package.json` 與所有文件同步無誤，回報結果並待驗收歸檔

## 驗收條件

- 情境：當檢視 `docker-3d-lab/.dockerignore` 與 `Dockerfile`，已排除 `node_modules`／`before/`／`*.png`，且使用 `package-lock.json` 搭配 `npm ci`
- 情境：當檢視 `package.json`，存在 `optimize:kangding:v2` 與 `verify:all` 且 JSON 格式合法
- 情境：當檢視 `README.md`、`docker-3d-lab/README.md` 與 `docker-3d-lab-guide.html`，內容與 V2.8 實測成果完全一致（25 節點、29 項互動、GLB 1.16 MB、12 張截圖）
- 情境：當以腳本檢查 `docker-3d-lab-guide.html` 與 `README.md`，無任何無效本地連結或 HTML 解析錯誤
