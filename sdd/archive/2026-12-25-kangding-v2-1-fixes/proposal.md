## 為什麼做

經 Gemini Neon (High) 嚴格審查康定級 V2（`kangding_v2`）後，發現數項會影響**史實正確性、畫面真實度、執行期穩定性與文件一致性**的高優先問題（P0／P1），必須優先修正為 **V2.1** 版：

1. **史實裝反與位置偏差**：前後桅雷達對調（DRBV-26D Jupiter II 大型網面雷達應在**前桅**，Triton-G／MLU Artisan 3D 雷達應在**後桅**）、`Bofors40mmGuns` 偏前夾在煙囪旁（應在機庫兩側／飛行甲板前緣兩側）、`HelicopterS70C` 偏前壓到 H 圈前緣、`DecoyLaunchers` 外型較像 SRBOC 而非 DAGAIE Mk2。
2. **截圖視覺穿幫**：`seaShadow` 平面蓋在起伏波浪上造成艦艏怪異三角黑影與艦艉生硬格柵陰影；`kangding_v2_stern.png` 左上標題與底部控制列壓船；鋼板貼圖 4×8 過度規律像磁磚；分解態 2D 投影中部分小部件疊在 `Hull` 灰色表面。
3. **執行期與小螢幕防呆**：`fitPreset` 缺節點算出 `NaN`、`setupModel` 成對節點缺 null check、點擊部件造成畫面硬跳、篩選態誤點半透明船殼、手機橫屏（844×390）UI 壓死軍艦、`'/kangding_v2.glb'` 寫死根路徑。
4. **文件與驗證不同步**：`README.md` 頁數與實測數據過時；`docker-3d-lab-guide.html` 與 `docker-3d-lab/README.md` 尚未收錄康定級 V1/V2 與三份已歸檔 SDD；驗證腳本未讀真實 `WEBGL_debug_renderer_info`。

- 需求分類：修 bug（史實、視覺、防呆與文件同步修正）
- 執行工具：Claude Code CLI（Opus 5.6）＋ `docker-3d-lab`

## 要改什麼

- **史實與幾何修正（`build_kangding_v2.py`）**：
  1. **前後桅雷達對調**：將大型鏤空網面 `DRBV-26D Jupiter II` 移回**前桅**（`ForeMastAndRadars`），將中程雷達 `Triton-G` 移至**後桅**（`AftMastAndSearchRadar`），並同步更新 `src/kangding_v2.js` 中對應的繁體中文與 MLU 說明文字。
  2. **修正 40mm 副砲位置**：將 `Bofors40mmGuns` 後移至機庫兩側平台（飛行甲板前緣兩側）。
  3. **修正 S-70C(M) 停放座標**：對齊飛行甲板 H 圈圓心（`cf = -4.80`），避免機鼻與主輪壓到白線。
  4. **修正 DAGAIE Mk2 外型**：由 5×4 圓管蜂巢改為法式斜置矩形套筒干擾彈箱。
  5. 適當修細水密門外框，降低遠看時的黑色貼紙感。
- **視覺與渲染修正（`src/kangding_v2.js` & `kangding_v2.html`）**：
  1. **移除／改善生硬平面 `seaShadow`**：避免在起伏波浪上出現突兀的艦艏三角黑影與艦艉格柵平面影。
  2. **柔化鋼板貼圖**：降低 `bumpScale` 與格線對比，減少工整磁磚感。
  3. **修正 `aviation` 航空特寫構圖**：拉遠／微調角度避免左上標題壓到後桅雷達、底部控制列壓到船殼與尾流。
  4. **調整分解態 `iso` 視角與部分位移**：減少 `RHIBBoats`、`TorpedoTubes`、`AntiShipMissiles` 在 2D 投影下與 `Hull`／`MainDeck` 重疊。
  5. **修正 UI 與穩定性防呆**：
     - `fitPreset` 遇空點集直接安全 return，避免 `NaN` 黑屏。
     - `setupModel` 存取 `_Port` / `_Stbd` 加上 null check。
     - 修正桌機版點擊部件時 `usableRect` 突變造成的整船硬跳，以及分類篩選態誤點半透明船殼問題。
     - 補齊 `pointercancel` 與 `e.isPrimary` 判斷。
     - `kangding_v2.glb` 改用 `${import.meta.env.BASE_URL}kangding_v2.glb`。
     - 補上 `@media (max-height: 500px)` 手機橫屏精簡佈局，避免 UI 蓋住軍艦。
- **驗證與文件同步**：
  - `verify_kangding_v2.mjs` 補充 `WEBGL_debug_renderer_info`（若可用）、`requestfailed` 監聽，並加測手機橫屏（844×390）截圖無遮死。
  - 同步更新 `README.md`、`docker-3d-lab/README.md` 與 `docker-3d-lab-guide.html` 收錄 V1/V2 入口、真實數據與全部已歸檔 SDD。

## 影響範圍

| 檔案 | 動作 | 說明 |
|------|------|------|
| `docker-3d-lab/workspace/scripts/build_kangding_v2.py` | 修改 | 前後桅雷達對調、40mm 後移、S-70C 對齊 H 圈、DAGAIE 外型修正、細化水密門 |
| `docker-3d-lab/workspace/public/kangding_v2.glb` | 更新 | 重新由 headless Blender 匯出 |
| `docker-3d-lab/workspace/src/kangding_v2.js` | 修改 | 更新雷達與 MLU 說明、移除/改善平面 `seaShadow`、柔化鋼板貼圖、調整構圖與防呆修正 |
| `docker-3d-lab/workspace/kangding_v2.html` | 修改 | 新增手機橫屏 `@media (max-height: 500px)` 精簡佈局 |
| `docker-3d-lab/workspace/scripts/verify_kangding_v2.mjs` | 修改 | 補強 `WEBGL_debug_renderer_info`、`requestfailed` 與橫屏手機檢核 |
| `README.md` | 修改 | 修正「兩個→三個」矛盾、補齊已歸檔 SDD 與 V2 實測數據 |
| `docker-3d-lab/README.md` | 修改 | 補齊 V1/V2 頁面與指令 |
| `docker-3d-lab-guide.html` | 修改 | 同步 V1/V2 成果、真實數據與目錄索引 |
