## 為什麼做

利用剛建置並驗證完成的 `docker-3d-lab/` 環境（Blender 4.3.2 headless + three.js + Vite + Playwright SwiftShader），交由 **Claude Code（Opus 5.6）** 實作一艘具代表性、可互動操作的「**康定級巡防艦 3D 模型與分解圖**」，驗證「AI 寫 Blender Python 分件建模 → 匯出多節點 `.glb` → three.js 互動分解網頁 → 容器內自動截圖自檢」的完整生產流程。

> 註：本模型為**外觀示意與結構教學用幾何簡化模型**（低／中多邊形硬表面風格），依公開外觀特徵設計，非軍規精確比例或機密 CAD。

- 需求分類：新功能
- 執行工具：Claude Code CLI（指定模型：Opus 5.6）＋ `docker-3d-lab`

## 要改什麼

- 新增獨立的康定級巡防艦 Blender Python 建模腳本，**嚴格保留各主要子系統為獨立 Named Node**（不可合併成單一 mesh），以利 `three.js` 執行分解動畫與部件點擊高亮：
  1. `Hull`（匿蹤內傾船殼、艦艏、龍骨／水線）
  2. `MainDeck`（前／中／後甲板與飛行甲板標線）
  3. `Superstructure`（傾斜匿蹤艦橋與一體化上層結構）
  4. `MastsAndRadar`（前／後整合式桅桿與雷達天線／球罩示意）
  5. `Funnel`（匿蹤煙囪與排氣口）
  6. `MainGun`（艦艏 76mm 匿蹤主砲塔示意）
  7. `MissileSystems`（B 砲位防空飛彈發射座＋艦舯反艦飛彈發射箱示意）
  8. `HangarAndHelideck`（艦艉直昇機庫結構與飛行甲板）
  9. `CIWS`（機庫上方近迫武器系統示意）
- 由 Blender headless 匯出多節點 `.glb` 至 `docker-3d-lab/workspace/public/kangding.glb`。
- 新增獨立網頁入口 `docker-3d-lab/workspace/kangding.html` 與對應模組（保留既有 `index.html` 與 `test.glb` 不受影響），提供：
  - **整體檢視 / 一鍵分解圖（Exploded View）** 切換按鈕與 **0%–100% 分解滑桿**（各部件依預設向量平滑展開，並帶引導虛線或視覺間距）
  - **部件點擊互動與繁體中文說明卡片**（點擊任一子系統顯示名稱與外觀機能簡介）
  - **視角預設按鈕**（全艦斜視、側視、俯視、艦艏、艦艉分解）
  - 適合桌機與手機直屏的簡潔 HUD（溫潤深海藍／米白高對比）
- 擴充截圖驗證腳本，同時產出 **組合態** 與 **分解態** 兩張 Playwright SwiftShader 截圖並人工／視覺檢視確認無穿模、無遮擋、無黑屏。

## 影響範圍

| 檔案 | 動作 | 說明 |
|------|------|------|
| `docker-3d-lab/workspace/scripts/build_kangding.py` | 新增 | Blender 4.3 headless 康定級分件建模並匯出 `public/kangding.glb` |
| `docker-3d-lab/workspace/public/kangding.glb` | 新增 | 多節點 `.glb` 模型檔（供 `three.js` 分解動畫使用） |
| `docker-3d-lab/workspace/kangding.html` | 新增 | 康定級 3D 展示與分解圖獨立入口頁面 |
| `docker-3d-lab/workspace/src/kangding.js` | 新增 | `three.js` 場景、海面／展示台、分解插值動畫、射線點擊高亮與鏡頭預設 |
| `docker-3d-lab/workspace/scripts/verify_kangding.mjs` | 新增 | Playwright SwiftShader 自動驗證並輸出組合態／分解態雙截圖 |
| `docker-3d-lab/workspace/vite.config.js` | 修改 | 確認支援多頁 build（`index.html` 與 `kangding.html`） |
| `docker-3d-lab/workspace/package.json` | 修改 | 新增 `make:kangding` 與 `verify:kangding` scripts |
| `README.md` | 修改 | 補充康定級 3D 頁面入口（`http://localhost:5173/kangding.html`） |
