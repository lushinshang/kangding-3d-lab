## 任務清單

- [x] 1. 在 `src/kangding_v2.js` 建立台灣海峽示意場景 `straitGroup`：東側台灣本島西岸剪影、西側福建沿岸剪影、澎湖群島點位、海圖網格與海峽中線參考虛線（零外部圖磚依賴）
- [x] 2. 加入 God's Eye 動態效果：艦體巡航推進時即時更新的航跡尾線、週期擴散的雷達／聲納光環，以及加速流動的海面波浪與微幅搖晃
- [x] 3. 新增 `setStraitMode(on)`、高空俯瞰預設鏡頭 `godseye`（上帝視角）與安全回正邏輯（進入分解／聚焦／剖面時自動退出航行並歸位）
- [x] 4. 更新 `kangding_v2.html`：新增「海峽航行」按鈕、「上帝視角」預設按鈕、精簡 God's Eye 戰術 HUD（座標／航向／航速，含示意註記），並將 `<title>` 與 `<h1>` 同步為 V3.0
- [x] 5. 更新 `verify_kangding_v2.mjs`：新增真實點擊驗證與 `kangding_v2_godseye.png`、`kangding_v2_strait.png` 截圖
- [x] 6. 容器內執行 `npm run verify:kangding:v2`，確認全部 `PASS`、`CONSOLE_ERRORS: 0`、`EXPLODED_OVERLAPS: 0`，並親眼檢視 `godseye` 與 `strait` 兩張截圖

## 驗收條件

- 情境：當開啟 `http://localhost:5173/kangding_v2.html`，預設維持原本乾淨的解剖模式（海峽航行與戰術 HUD 預設關閉）
- 情境：當點擊「海峽航行」並切換「上帝視角」，畫面顯示台灣本島／福建沿岸示意剪影、澎湖點位、海峽中線虛線、海圖網格、動態航跡線、雷達擴散環與動態更新的戰術 HUD（座標／航向／航速）
- 情境：當在「海峽航行」模式下點擊「全體分解」、「單獨展開」或「縱剖／橫剖」，系統自動退出海峽航行並將船體歸位至原點，不影響分解與點擊精度
- 情境：當執行 `npm run verify:kangding:v2`，既有 25 節點、雙構型切換、全部互動、雙構型零重疊、手機直／橫屏零溢出與 `CONSOLE_ERRORS: 0`、`NETWORK_ERRORS: 0` 全部通過
