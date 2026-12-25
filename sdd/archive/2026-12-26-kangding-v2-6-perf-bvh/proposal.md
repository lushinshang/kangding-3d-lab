## 為什麼做

依使用者確認的 **`1 → 2 → 3 → 4`** 優化路線，本輪先執行 **階段 1：效能輕量化**，解決兩個已經確認的瓶頸：

1. **資產體積偏大（6.35 MB／114,108 tris）**：Debian Blender 套件缺少 `libextern_draco.so`，因此 `public/kangding_v2.glb` 目前是未壓縮的原始 GLB，在手機行動網路與初次載入時偏重。
2. **滑鼠移動與點擊射線檢測為暴力掃描**：`kangding_v2.js` 每次 `pointermove` 與 `verify_kangding_v2.mjs` visibility 取樣都對 11.4 萬個三角形逐一做線性 `raycaster.intersectObjects()`，在手機與軟體 WebGL（SwiftShader）上最容易造成卡頓。

- 需求分類：重構（效能與資產壓縮）
- 設計取捨：
  - 採用 **Meshopt（`EXT_meshopt_compression`）** 而非 Draco，因為解碼更快、不阻塞主執行緒，且 `three` 0.172.0 已內建 `three/examples/jsm/libs/meshopt_decoder.module.js`（零外部 CDN 依賴）。
  - **保留** 原始未壓縮檔作為重壓來源（例如 `public/kangding_v2.glb` 壓縮前先記錄體積與備份至 `before/`，或新增 `npm run optimize:kangding:v2` 腳本）。
  - **不啟用** 過度破壞細節的 `simplify`（避免 76 快砲砲管、雷達網面與標線破面），以 `dedup`＋`quantize`＋`meshopt` 無損／近無損壓縮為主。
  - **不改變** 任何 3D 外觀、節點名稱、雙構型切換與互動行為。

## 要改什麼

- **安裝依賴並新增壓縮腳本**：
  - 在 `docker-3d-lab/workspace` 安裝 `three-mesh-bvh`（`dependencies`）與 `@gltf-transform/cli`、`meshoptimizer`（`devDependencies`）。
  - 在 `package.json` 新增 `optimize:kangding:v2` 指令，執行 `dedup`＋`meshopt` 壓縮並輸出壓縮前後的體積比（`kangding_v2.raw.glb` → `kangding_v2.glb`，或原位備份後輸出）。
- **接入 `MeshoptDecoder` 與 `three-mesh-bvh` 射線加速**：
  - 在 `src/kangding_v2.js` 引入 `MeshoptDecoder`（Three.js 內建模組），掛上 `loader.setMeshoptDecoder(MeshoptDecoder)`。
  - 引入 `computeBoundsTree`、`disposeBoundsTree`、`acceleratedRaycast`（`three-mesh-bvh`），在 `setupModel()` 完成 `aRestPos` 與材質設定後，為每個網格幾何建立 BVH（`mesh.geometry.computeBoundsTree()`）。
  - 對 `pointermove` 做輕量基準量測（在除錯介面 `window.__kangdingV2Perf()` 回報 GLB 載入耗時、BVH 建置耗時、單次 `pick()` 耗時與幾何數量），讓效能提升有實際數字可驗證。
- **回歸驗證**：
  - 在 `verify_kangding_v2.mjs` 新增 `PERF_INFO` 輸出（確認 `bvhEnabled === true`、載入與射線時間合理），並跑完既有 25 節點、20 項互動、雙構型零重疊與 `CONSOLE_ERRORS: 0` 驗證。

## 影響範圍

| 檔案 | 動作 | 說明 |
|------|------|------|
| `docker-3d-lab/workspace/package.json` | 修改 | 新增 `three-mesh-bvh`、`@gltf-transform/cli`、`meshoptimizer` 與 `optimize:kangding:v2` |
| `docker-3d-lab/workspace/public/kangding_v2.glb` | 更新 | 以 Meshopt 壓縮後的 GLB 取代（原檔保留備份供重壓與比對） |
| `docker-3d-lab/workspace/src/kangding_v2.js` | 修改 | 接入 `MeshoptDecoder`、`three-mesh-bvh` 並新增 `window.__kangdingV2Perf()` |
| `docker-3d-lab/workspace/scripts/verify_kangding_v2.mjs` | 修改 | 新增 `PERF_INFO` 與 BVH 啟用斷言，確保壓縮後 25 節點／互動／零重疊全過 |
