# Docker 3D Lab（全 AI 協作 3D 環境）

專為「不手動建模、全靠 AI 寫程式」設計的 macOS Docker 實驗室，隔離於本機系統之外。

## 環境規格（已實測驗證）

- **架構**：Linux arm64（Apple Silicon 原生執行）
- **基底映像**：`node:22-trixie-slim`
- **Node.js**：`v22.24.0`
- **Blender（headless）**：`4.3.2`（含 `python3-numpy`，支援 glTF 2.0 `.glb` 匯出；無可選的 Draco 壓縮函式庫）
- **前端與截圖工具**：`three` (`^0.172.0`)、`three-mesh-bvh`、`vite` (`^6.0.0`)、`playwright` (`^1.50.0`) + Chromium（SwiftShader WebGL2 軟體渲染）
- **建置衛生**：已補齊 `.dockerignore` 與 `package-lock.json`（`Dockerfile` 使用 `npm ci` 可重現安裝）

## 目錄結構

```text
docker-3d-lab/
├── .dockerignore
├── Dockerfile                # 使用 package-lock.json + npm ci
├── docker-compose.yml        # 掛載 ./workspace，node_modules 使用 named volume
├── README.md
└── workspace/
    ├── package.json
    ├── package-lock.json
    ├── vite.config.js        # host 0.0.0.0, port 5173
    ├── index.html            # 基礎測試頁（test.glb）
    ├── kangding.html         # 康定級 V1（9 部件對照組）
    ├── kangding_v2.html      # 康定級 V3.2（25 節點／21 項裝備可拆解／雙構型／台灣海峽 God's Eye／全套動畫）
    ├── src/
    │   ├── main.js
    │   ├── kangding.js
    │   └── kangding_v2.js
    ├── public/
    │   ├── test.glb
    │   ├── kangding.glb
    │   └── kangding_v2.glb
    └── scripts/
        ├── make_test_glb.py
        ├── verify_render.mjs
        ├── build_kangding.py
        ├── verify_kangding.mjs
        ├── build_kangding_v2.py
        └── verify_kangding_v2.mjs
```

## 網頁入口（Mac 本機瀏覽器開啟）

- `http://localhost:5173/kangding_v2.html` — 康定級 V3.2（25 節點／21 項裝備可拆解／雙構型／戶外 PMREM／Meshopt 1.35 MB／BVH／剖面切片／3D 標註／台灣海峽 God's Eye／雙雷達螺旋槳動畫／直升機起飛／自動巡禮）
- `http://localhost:5173/kangding.html` — 康定級 V1（9 部件對照組）
- `http://localhost:5173/` — 基礎測試場景（`test.glb`）

## 常用指令

啟動容器與 Vite 開發伺服器：

```bash
docker compose up -d
```

匯出模型與執行自動截圖自檢：

```bash
# 基礎測試
docker compose exec lab npm run make:glb
docker compose exec lab npm run verify

# 康定級 V1
docker compose exec lab npm run make:kangding
docker compose exec lab npm run verify:kangding

# 康定級 V3.2（產出原始 6.88 MB → Meshopt 壓縮 1.35 MB，驗證產出 15 張截圖、21 張拆解圖與 40 項互動）
docker compose exec lab npm run make:kangding:v2
docker compose exec lab mkdir -p /workspace/before
docker compose exec lab cp /workspace/public/kangding_v2.glb /workspace/before/kangding_v2.raw.glb
docker compose exec lab npm run optimize:kangding:v2
docker compose exec lab npm run verify:kangding:v2

# 一鍵全量回歸驗證（test.glb + V1 + V3.2）
docker compose exec lab npm run verify:all
```

停止容器（保留 volume 與本機檔案）：

```bash
docker compose down
```

## 安全與備註

- 連接埠僅綁定 `127.0.0.1:5173:5173`，不對區域網路開放。
- `node_modules` 放在獨立 named volume（`docker-3d-lab_node_modules_data`），避免與 macOS 本機掛載衝突。
- 容器內 `Blender` 預設支援 `Cycles CPU` 算圖與標準 `.glb` 匯出；若本機瀏覽器開 `http://localhost:5173`，可直接旋轉與縮放模型。
