## 任務清單

- [x] 1. 修改 `build_kangding_v2.py` 拆出 5 個以軸心為原點的旋轉子節點：`ForeMast_DRBV26D_Dish`、`AftMast_TritonG_Dish`、`AftMast_Artisan_Dish`、`Prop_Port`、`Prop_Stbd`（保留全部 25 個頂級節點 ID）
- [x] 2. 容器內執行 `npm run make:kangding:v2` 重匯 `.glb`，更新備份並執行 `npm run optimize:kangding:v2`（Meshopt 壓縮），確認體積與節點完整
- [x] 3. 在 `src/kangding_v2.js` 實作「裝備動畫」（雙雷達旋轉、雙螺旋槳轉動、76 快砲／方陣快砲警戒擺動、旋翼旋轉）與安全歸零邏輯（進入分解／聚焦／二次拆解／剖面時自動暫停回正）
- [x] 4. 在 `src/kangding_v2.js` 實作「直升機起飛盤旋」循環動畫與「一鍵自動巡禮（Showcase Tour）」鏡頭分鏡（含手動拖曳立即中止）
- [x] 5. 更新 `kangding_v2.html` 新增「裝備動畫」「直升機起飛」「自動巡禮」按鈕與同步 V3.1 標題（確保手機直／橫屏零溢出）
- [x] 6. 更新 `verify_kangding_v2.mjs`：驗證 5 個旋轉子節點、動畫角度變化、分解歸零、起降與巡禮開關，並產出 `kangding_v2_heli_flight.png`
- [x] 7. 容器內執行 `npm run verify:kangding:v2`，確認全部 `PASS`、`CONSOLE_ERRORS: 0`、`EXPLODED_OVERLAPS: 0`，並親眼檢視 `kangding_v2_heli_flight.png`

## 驗收條件

- 情境：當開啟 `http://localhost:5173/kangding_v2.html`，全部動畫預設待機（畫面靜止清晰），點擊「裝備動畫」後前桅 DRBV-26D、後桅 Triton-G／Artisan 3D、雙軸螺旋槳、S-70C 主／尾旋翼與 76／方陣快砲開始平滑運轉
- 情境：當切換至「戰系性能提升」構型並開啟「裝備動畫」，後桅 Artisan 3D 雷達正常旋轉不穿模
- 情境：當點擊「直升機起飛」，S-70C 主／尾旋翼加速旋轉並垂直離艦懸停於甲板上方盤旋，再平穩降落
- 情境：當點擊「自動巡禮」，鏡頭依序平滑飛越關鍵裝備、縱剖面主機與 God's Eye 台灣海峽；任意拖曳滑鼠或滾輪立即交還鏡頭控制權
- 情境：當執行全體分解、單獨展開或剖面切片，裝備動畫自動暫停並歸位至正位，維持 `EXPLODED_OVERLAPS: 0`
- 情境：當執行 `npm run verify:kangding:v2`，既有 25 節點、全部互動、雙構型零重疊、手機直／橫屏零溢出與 `CONSOLE_ERRORS: 0` 全部通過
