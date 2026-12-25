## 任務清單

- [x] 1. 在 `docker-3d-lab` 備份目前未壓縮的 `public/kangding_v2.glb`（至 `public/kangding_v2.raw.glb` 或 `before/`）並記錄原始位元組大小與三角形數
- [x] 2. 在容器內安裝 `three-mesh-bvh`（dependencies）與 `@gltf-transform/cli`、`meshoptimizer`（devDependencies），在 `package.json` 新增 `optimize:kangding:v2` 指令
- [x] 3. 執行 `npm run optimize:kangding:v2`（`dedup`＋`meshopt`，不做破壞性 `simplify`）壓縮產出 `public/kangding_v2.glb`，並用 `gltf-transform inspect` 確認壓縮率與 25 節點完整
- [x] 4. 在 `src/kangding_v2.js` 接入 Three.js 內建 `MeshoptDecoder` 並設定 `loader.setMeshoptDecoder(MeshoptDecoder)`
- [x] 5. 在 `src/kangding_v2.js` 接入 `three-mesh-bvh`（`computeBoundsTree` / `disposeBoundsTree` / `acceleratedRaycast`），並新增 `window.__kangdingV2Perf()` 回報 BVH 狀態、建置耗時、GLB 載入耗時與射線查詢耗時
- [x] 6. 更新 `verify_kangding_v2.mjs` 加入 `PERF_INFO` 輸出與 `bvhEnabled` 斷言，執行 `npm run verify:kangding:v2` 確認全部 `PASS`、`CONSOLE_ERRORS: 0`、`EXPLODED_OVERLAPS: 0` 與截圖外觀無失真

## 驗收條件

- 情境：當執行 `npm run optimize:kangding:v2`，`public/kangding_v2.glb` 體積明顯小於原本的 6.35 MB（目標縮小 ≥ 50%），且透過 `gltf-transform inspect` 確認無節點遺失
- 情境：當開啟 `http://localhost:5173/kangding_v2.html`，模型正常透過 `MeshoptDecoder` 解碼載入，外觀與 V2.5 完全一致（無破面、無閃爍、無 UV 錯位）
- 情境：當呼叫 `window.__kangdingV2Perf()`，`bvhEnabled` 為 `true` 且全部網格皆已完成 BVH 建置
- 情境：當執行 `npm run verify:kangding:v2`，既有 25 節點、雙構型切換、20 項互動、雙構型零重疊與 `CONSOLE_ERRORS: 0`、`NETWORK_ERRORS: 0` 全部通過
