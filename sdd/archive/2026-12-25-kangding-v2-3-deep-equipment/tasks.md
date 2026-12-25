## 任務清單

- [x] 由 Claude Code（Opus 5.6）擴充 `build_kangding_v2.py`：新增 `DieselEnginesCODAD`（4 具柴油主機＋減速齒輪箱）、`TowedArraySonar`、`BowSonarDome`、`FireControlAndEO`、`EWSysAndSatcom` 共 5 個獨立頂級節點（總計 23 個）
- [x] 在 `build_kangding_v2.py` 為 `MainGun76mm`、`CIWSPhalanx`、`AntiShipMissiles`、`HelicopterS70C` 建立可獨立操控的內部拆解子節點
- [x] 容器內執行 `npm run make:kangding:v2` 匯出 `public/kangding_v2.glb`，核對 23 個頂級節點與子節點清單無誤
- [x] 由 Claude Code（Opus 5.6）更新 `src/kangding_v2.js` 與 `kangding_v2.html`：支援 23 節點說明、4 大裝備「拆解內部／收合內部」按鈕與動畫、子零件虛線、`MainDeck` 聚焦位移修正與 V2.3 標題
- [x] 由 Claude Code（Opus 5.6）更新 `verify_kangding_v2.mjs`：驗證 `KANGDING_V2_NODES(23/23)`、二次拆解真實點擊、並產出 `kangding_v2_subexplode.png` 與 `kangding_v2_engines.png`
- [x] 容器內執行 `npm run verify:kangding:v2`，確認全部 `PASS` 並親眼檢視最新截圖（無穿模、無遮擋、內部構造清晰可辨）
- [x] 同步更新 `GLOSSARY.md`、`README.md` 與 `docker-3d-lab-guide.html` 並驗證 HTML 語法與連結

## 驗收條件

- 情境：當執行 `npm run make:kangding:v2`，就匯出含 **23 個獨立頂級節點** 的 `kangding_v2.glb`，且 4 大主角裝備內含各自的子零件節點
- 情境：當開啟 `http://localhost:5173/kangding_v2.html` 並點擊 `DieselEnginesCODAD`「單獨展開」，就看到船殼淡化、內部 4 具柴油主機與減速齒輪箱清楚拉出展示
- 情境：當單獨展開 `CIWSPhalanx`（或其他 3 個支援裝備之一）並按下「拆解內部」，就看到雷達罩上掀、追蹤天線與六管 20 公厘機砲獨立拉開並附引導虛線，按下「收合內部」即平順合回
- 情境：當執行 `MainDeck`「單獨展開」，主甲板向上拉出清晰可見，不再沉進淡化船殼內
- 情境：當執行 `npm run verify:kangding:v2`，所有真實互動、23 節點檢查、零重疊、`CONSOLE_ERRORS: 0`、`NETWORK_ERRORS: 0` 與全部截圖皆通過
