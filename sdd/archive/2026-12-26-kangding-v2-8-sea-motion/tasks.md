## 任務清單

- [x] 1. 優化 `sea` shader 反射計算與 `hitBox` 柔化，消除 `waterline` 低角度倒影灰階條帶
- [x] 2. 新增「航行搖晃」開關（僅組合態且未聚焦時套用微幅 Heave / Pitch / Roll）與 `window.__setSeaMotion(on)`，並微調 `AntiShipMissiles` 標籤偏移
- [x] 3. 更新 `kangding_v2.html`（`#tools` 新增 `航行搖晃` 按鈕、標題同步 V2.8）與 `verify_kangding_v2.mjs`（新增 `航行搖晃` 驗證）
- [x] 4. 執行 `npm run verify:kangding:v2` 確認全部 `PASS`、`CONSOLE_ERRORS: 0`，並親眼檢視 `kangding_v2_waterline.png` 與 `kangding_v2_labels.png`

## 驗收條件

- 情境：當檢視 `kangding_v2_waterline.png`，船身倒影柔和自然，不再有明顯硬邊灰階條帶
- 情境：當點擊「航行搖晃」且處於組合態未聚焦時，艦體隨時間產生微幅俯仰／橫搖／起伏；一旦進入分解或單獨展開則立即歸零回正
- 情境：當開啟 3D 浮動標註時，`DAGAIE 干擾` 與 `雄風二型` 不再重疊
- 情境：當執行 `npm run verify:kangding:v2`，既有 25 節點、全部互動、雙構型零重疊與 `CONSOLE_ERRORS: 0` 全部通過
