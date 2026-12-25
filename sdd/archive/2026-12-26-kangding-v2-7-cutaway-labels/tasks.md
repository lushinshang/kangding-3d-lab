## 任務清單

- [x] 1. 在 `src/kangding_v2.js` 啟用 `renderer.localClippingEnabled = true`，建立共享 `clipPlane` 與 `CUTAWAY_TARGETS`（只裁切船殼／甲板／艦橋／機庫／煙囪，保留主機與裝備完整），實作 `setCutaway(mode, value)` 與 `window.__setCutaway`
- [x] 2. 在 `src/kangding_v2.js` 引入 `CSS2DRenderer`／`CSS2DObject`，為裝備建立可隨構型／分類顯隱且跟隨分解位移的 3D 短標籤（點擊可直接選取裝備），實作 `setLabels(on)` 與 `window.__setLabels`
- [x] 3. 在 `kangding_v2.html` 新增簡潔的「剖面（關閉／縱剖／橫剖）＋位置滑桿」與「標籤」開關 UI，確保桌機與手機直／橫屏樣式不溢出、不擋艦體，並將 `<title>` 與 `<h1>` 同步為 V2.7
- [x] 4. 更新 `verify_kangding_v2.mjs`：新增剖面切換、標籤開關與構型同步的真實點擊斷言，產出 `kangding_v2_cutaway.png` 與 `kangding_v2_labels.png`
- [x] 5. 容器內執行 `npm run verify:kangding:v2`，確認全部 `PASS`、`CONSOLE_ERRORS: 0`、`NETWORK_ERRORS: 0`、`EXPLODED_OVERLAPS: 0`
- [x] 6. 親眼檢視 `kangding_v2_cutaway.png`（確認船殼剖開露出 CODAD 柴油主機群）與 `kangding_v2_labels.png`（確認 3D 標籤清楚且無重疊亂跑）

## 驗收條件

- 情境：當開啟 `http://localhost:5173/kangding_v2.html`，剖面預設為「關閉」、3D 標籤預設為關閉，畫面維持清爽
- 情境：當切換至「縱剖」並將滑桿調至船中線附近，外殼與上層結構被平整剖開，而 `CODAD 柴油主機群` 與內部裝備完整露出且不被誤裁切
- 情境：當切換至「橫剖」並拖動滑桿，可從艦艏到艦艉連續切片檢視內部配置
- 情境：當點擊「標籤」開啟 3D 浮動標註，畫面顯示目前構型與分類的裝備名稱；切換至「戰系性能提升」時，標籤立即同步為「華陽 VLS」與「Artisan 3D」（隱藏「海欉樹」與「Triton-G」）
- 情境：當點擊任一 3D 浮動標籤，會選取對應裝備並開啟說明卡；且在拖曳空白處時不會被標籤層擋住操作
- 情境：當執行 `npm run verify:kangding:v2`，既有 25 節點、20 項以上互動、雙構型零重疊、手機直／橫屏零溢出與 `CONSOLE_ERRORS: 0` 全部通過
