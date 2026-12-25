## 任務清單

- [x] 0. 將現有 `kangding_v2_*.png` 備份至 `docker-3d-lab/workspace/before/`；確認容器內 `three` 確切版本，並對照該版原始碼核實 `normalScale`、`envMapIntensity`、`PMREMGenerator.fromScene()` 的 `far` 與 `customProgramCacheKey()` 行為
- [x] 1. 修復 `refreshLook()`：聚焦完成時將橘色 emissive 歸零（`0.34 * (1 - focusAmount)`），保留未聚焦選取時的高亮提示，並確認 `subexplode` 的 `GunMetal` 回復中性灰
- [x] 2. 烘焙戶外海空 `PMREM`：離屏天空球半徑 `< 100`、獨立深海下半球、移除銳利太陽項；`Glass`／`Bronze` 明確指定 `envMap`；整組重調 `environmentIntensity`、`HemisphereLight`、`key`、`rim` 光比，最後才微調 `exposure`
- [x] 3. 重構 `dressMaterial(source, code)`（同步修改呼叫端），依「部件＋材質」指定貼圖，避免跨部件誤套
- [x] 4. 改寫 `makeSurface()` 以 `Float32Array` 高度場環繞取樣計算切線空間 `normalMap`（修正 `y` 列方向符號與 `r % rows` 週期），移除 `bumpMap`，明確設定 `m.normalScale.set(s, s)`，並以已知凸起測試圖確認法線方向
- [x] 5. 補齊 `GunMetal`、`RadomeWhite`、`EngineBlue`／`EngineMetal`、`Rubber` 的等向顆粒與低頻變化貼圖（256–512 px，平均值接近 1）；`MarkWhite`／`MarkYellow` 於 `HangarAndHelideck` 共用 `deck` 法線與粗糙度（加朝上法線遮罩）
- [x] 6. 在 `setupModel()` `updateMatrixWorld(true)` 之後寫入 `aRestPos` 頂點屬性；僅對 `code === 'Hull'` 透過 `onBeforeCompile` 注入以 `SEA_LEVEL = -0.075` 為基準的濕潤帶與鹽漬（濕反光隨海面淡出，鹽漬保留）；共用外部 uniform 參照、`customProgramCacheKey()` 含功能旗標、錨點缺失時 `throw`
- [x] 7. 同步更新 `kangding_v2.html` 的 `<title>` 與 `<h1>` 為 V2.5，並更新 `verify_kangding_v2.mjs`：新增不選取部件的 `detail`（76 快砲／艦橋）與 `waterline` 兩張截圖、固定海面 `uTime`、除錯介面回報 `normalMap`／`envMap`／注入狀態，並加入過曝與死黑像素比例檢查
- [x] 8. 容器內執行 `npm run verify:kangding:v2`，確認全部 `PASS`、`CONSOLE_ERRORS: 0`、`NETWORK_ERRORS: 0`、無 shader 編譯錯誤，並與 `before/` 逐張比對截圖
- [x] 9. （可選，依步驟 8 比對結果決定）甲板接觸漸暗：以 `aRestPos` 與 `sheer()` 只壓暗間接光，並隨分解量淡出 — **使用者決定本期跳過，直接歸檔**

## 驗收條件

- 情境：當開啟 `http://localhost:5173/kangding_v2.html`，艦體玻璃、金屬、銅質螺旋槳與白色雷達罩呈現天空藍與深海青的戶外環境反射，且無過曝或死黑破圖
- 情境：當查看 `kangding_v2_subexplode.png`（Mk 15 方陣快砲），`GunMetal` 呈中性金屬灰而不帶橘色 emissive，且與 `RadomeWhite` 皆有等向微變化與法線光影
- 情境：當在全體分解 `0%`、`5%`、`35%`、`100%` 以及單獨展開 `Hull` 時，水線濕潤與鹽漬痕跡都固定在船殼同一位置（不因位移誤判），且濕反光隨海面淡出
- 情境：當檢視 `kangding_v2_detail.png` 與 `kangding_v2_stern.png`，飛行甲板標線帶有與甲板對齊的顆粒磨損；但舷號 `1202`、飛彈環、旋翼尖與機庫門警示條**沒有**誤吃甲板顆粒
- 情境：當部件經過聚焦淡化再恢復後，濕潤帶與法線效果仍正常維持
- 情境：當執行 `npm run verify:kangding:v2`，既有的 25 節點、雙構型切換、單獨展開、二次拆解與全體分解零重疊全部維持通過，且 `CONSOLE_ERRORS: 0`、`NETWORK_ERRORS: 0`
