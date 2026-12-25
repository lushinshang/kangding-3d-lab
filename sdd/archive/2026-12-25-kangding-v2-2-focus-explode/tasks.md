## 任務清單

- [x] 由 Claude Code（Opus 5.6）修改 `src/kangding_v2.js` 與 `kangding_v2.html`：新增「單一裝備獨立拉出／收回」互動模式（點擊部件 → 說明卡可按「單獨展開」，僅移動該部件＋引導虛線＋自動拉近鏡頭＋淡化其他無關部件；保留「全體分解」按鈕）
- [x] 將 `DecoyLaunchers` 分解 X 位移由 `1.25` 微調至 `1.65`，確認不與其他部件重疊
- [x] 統一 `kangding_v2.html` 與 `kangding.html` 的 `<title>` 與 `<h1>` 正式艦名與版本標示
- [x] 由 Claude Code（Opus 5.6）升級 `verify_kangding_v2.mjs`：實測真實點擊互動（單獨展開、收回、分類篩選、全體分解）、計算右舷 `DAGAIE` 2D 投影可見率（目標 ≥ 80%），並新增 `kangding_v2_focus.png` 與手機直／橫屏檢查
- [x] 在容器內執行 `npm run verify:kangding:v2`，確認全部 `PASS` 並目視檢視新截圖
- [x] 同步更新 `README.md` 與 `docker-3d-lab-guide.html`（目錄樹、驗證指令與 SDD 歸檔連結）
- [x] 驗證 HTML 語法與本地連結無誤

## 驗收條件

- 情境：當開啟 `http://localhost:5173/kangding_v2.html` 且未按全體分解，點擊「Mk 15 方陣快砲」或任一裝備後按「單獨展開」，就只將該裝備拉出並拉近鏡頭、其餘部件維持原位並輕微淡化
- 情境：當按下「收回」或點擊背景空白處，該裝備就平順回到原位、所有部件恢復正常透明度
- 情境：當按下「全體分解」或拖曳滑桿至 100%，18 個系統（23 個展開單元）照常展開且 `EXPLODED_OVERLAPS: 0`，右舷 `DAGAIE` 2D 投影可見率 ≥ 80%
- 情境：當執行 `npm run verify:kangding:v2`，真實點擊測試與直屏 `390×844`／橫屏 `844×390` 版面皆通過，且 `CONSOLE_ERRORS: 0`、`NETWORK_ERRORS: 0`
- 情境：當查看 `kangding_v2.html`、`kangding.html`、`README.md` 與 `docker-3d-lab-guide.html`，標題、艦名、版本與驗證指令皆一致無殘留舊文字
