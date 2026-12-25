## 任務清單

- [x] 修改 `build_kangding_v2.py`，新增 `HuaYangVLS`（B 砲位 8 聯裝華陽垂直發射系統）與 `AftMastArtisan`（後桅 BAE Systems Type 997 Artisan 3D 雷達）兩個獨立頂級節點
- [x] 容器內執行 `npm run make:kangding:v2` 匯出 `public/kangding_v2.glb`，確認 25 個頂級節點完整
- [x] 更新 `src/kangding_v2.js` 與 `kangding_v2.html`：新增 `原裝構型` / `戰系性能提升` 切換按鈕、節點顯隱與說明文字動態同步、更新 V2.4 標題
- [x] 更新 `verify_kangding_v2.mjs`：新增雙構型真實點擊測試、雙構型分解零重疊檢查，並產出 `kangding_v2_mlu.png`
- [x] 容器內執行 `npm run verify:kangding:v2`，確認全部 `PASS` 並親眼檢視 `kangding_v2_mlu.png`（與原裝 `assembled` 前後比對清楚）
- [x] 同步更新 `README.md` 與 `docker-3d-lab-guide.html` 並驗證 HTML 語法與連結

## 驗收條件

- 情境：當開啟 `http://localhost:5173/kangding_v2.html`，預設顯示 **原裝構型**（海欉樹＋Triton-G 海神雷達＋DRBV-26D 前桅）
- 情境：當點擊 **戰系性能提升** 按鈕，B 砲位立即切換為 **華陽垂直發射系統（8 聯裝）**、後桅切換為 **Artisan 3D 雷達**、前桅 `DRBV-26D` 維持保留，且拖曳聲納／光電追蹤儀說明卡同步反映升級裝備
- 情境：當在 **原裝構型** 與 **戰系性能提升** 兩種構型下分別執行全體分解，各自皆為 `EXPLODED_OVERLAPS: 0` 且無殘留幽靈節點或引導虛線
- 情境：當執行 `npm run verify:kangding:v2`，全部真實互動、雙構型檢查、`CONSOLE_ERRORS: 0`、`NETWORK_ERRORS: 0` 與 `kangding_v2_mlu.png` 皆通過
- 情境：當查看 `README.md` 與 `docker-3d-lab-guide.html`，內容與 V2.4 成果完全一致
