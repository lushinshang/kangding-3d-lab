## 任務清單

- [x] 由 Claude Code（Opus 5.6）修改 `build_kangding_v2.py`：前後桅雷達對調（DRBV-26D 移前桅、Triton-G 移後桅）、40mm 副砲移至機庫兩側、S-70C 對齊 H 圈圓心、DAGAIE 改斜置矩形套筒箱、細化水密門外框
- [x] 容器內重新執行 `npm run make:kangding:v2` 匯出 `kangding_v2.glb`（確認 18 個節點完整）
- [x] 由 Claude Code（Opus 5.6）修改 `src/kangding_v2.js` 與 `kangding_v2.html`：更正雷達與 MLU 說明、改善平面 `seaShadow` 穿幫與鋼板磁磚感、修正 `aviation` 與 `exploded` 構圖、補齊 `NaN`／null／硬跳／誤點／`BASE_URL`／觸控與手機橫屏防呆
- [x] 由 Claude Code（Opus 5.6）補強 `verify_kangding_v2.mjs`（`WEBGL_debug_renderer_info`、`requestfailed`、並新增手機橫屏 844×390 檢核）並執行驗證
- [x] 親眼檢視重產出的 `kangding_v2_assembled.png`、`kangding_v2_exploded.png`、`kangding_v2_stern.png` 與橫屏截圖，確認史實位置與視覺穿幫皆已修復
- [x] 同步更新 `README.md`、`docker-3d-lab/README.md` 與 `docker-3d-lab-guide.html`（收錄 V1/V2、真實數據與全部 SDD 歸檔）
- [x] 驗證 HTML 語法與本地連結無誤

## 驗收條件

- 情境：當開啟 `kangding_v2.html` 並檢視組合態與航空特寫截圖，就看到大型鏤空網面雷達位於**前桅**、中程雷達位於**後桅**，點擊說明卡文字與真實康定級及 MLU 升級史實一致
- 情境：當檢視 `kangding_v2_stern.png`，就看到 40mm 副砲位於機庫兩側平台、S-70C 停放於 H 圈中央不壓前緣白線，且左上標題與底部控制列不裁切後桅雷達或艦艉船殼
- 情境：當檢視組合態與航空特寫海面，就不再出現突兀的艦艏三角黑影與生硬平面格柵陰影，鋼板紋理自然不呈明顯磁磚感
- 情境：當在 844×390 手機橫屏視窗開啟 `kangding_v2.html`，就仍能清楚看到艦體主體而不被 UI 遮死
- 情境：當開啟 `README.md`、`docker-3d-lab/README.md` 與 `docker-3d-lab-guide.html`，就看得到一致且同步的 V1/V2 入口、實測數據與 SDD 歸檔清單
