## 為什麼做

康定級飛彈巡防艦 V2.4 已完成 25 節點雙構型互動解剖圖、單獨展開與 4 大裝備二次拆解，但從實拍截圖（`kangding_v2_assembled.png`、`kangding_v2_stern.png`、`kangding_v2_subexplode.png`）與 Claude Code Opus 審查結果檢視，表層渲染主要有四個問題：

1. **選取／聚焦的橘色 emissive 蓋掉材質質感**：`kangding_v2.js` 在聚焦完成後仍保留 `0.16` 的 `#ff8a1f` emissive，讓低漫射、高金屬度的 `GunMetal`（Mk 15 方陣快砲、76 快砲）在特寫中呈現磚紅塑膠色；emissive 不受法線與光影影響，只補貼圖救不回來。
2. **環境光貼圖（IBL）錯位**：目前 `scene.environment` 使用 `RoomEnvironment()`（室內攝影棚白箱），缺乏戶外天空藍與深海青的反射；同時 `Glass`/`Bronze` 未明確指定 `m.envMap`，導致 `envMapIntensity` 很可能被 `scene.environmentIntensity` 覆蓋而失效。
3. **缺少真實切線空間 `normalMap` 與材質覆蓋不全**：目前只用灰階 `bumpMap`，且 `SURFACES` 只覆蓋 5 個材質；`GunMetal`、`RadomeWhite`、`Rubber`、`EngineBlue`／`EngineMetal`、`MarkWhite`／`MarkYellow` 缺乏對應貼圖或甲板磨損共用。
4. **水線缺乏潮濕與鹽漬過渡**：`Hull` 紅黑水線交界過於乾淨死板，且若誤用世界高度 `vWorldPos.y`，在全體分解或單獨展開時（`Hull` `offset.y = -1.55`）會把整條船殼判定在水下，必須改用組合態座標 `aRestPos`。

- 需求分類：新功能（表層渲染與仿真升級）
- 設計取捨（依 Claude Code 審查修訂）：
  - **不做**全螢幕 SSAO / SSR，避免 SwiftShader 驗收超時與手機掉幀。
  - **刪除**低 ROI 項目：艦體 `HAZE`（`assembled` 距離約 17，海面 45 才起霧）、`BootBlack` 專屬貼圖（約 4 px 高，併入濕潤帶）、`GunMetal` 拉絲與邊緣磨損／`RadomeWhite` 接縫線（box projection 無法表達方向與曲率）、`__setRenderQuality`。
  - **降級為可選**：甲板接觸漸暗（需 `aRestPos` 與 `sheer()`，非轉角/凹陷 AO）與海面倒影輪廓。
  - **保護對比基準**：非 git repo，動手前先將既有 `kangding_v2_*.png` 備份至 `before/`。
- 執行策略：純前端 shader 與程序化 PBR 貼圖升級，**不變動** `public/kangding_v2.glb` 幾何與節點 ID，保留全部 V2.4 互動與零重疊驗證。

## 要改什麼

- **Step 0 基準備份與 Three.js 行為核實**：
  - 備份既有 `kangding_v2_*.png` 至 `docker-3d-lab/workspace/before/`（避免驗證腳本覆寫失去對比圖）。
  - 確認容器內 `three` 確切版本，核實 `normalScale`、`envMapIntensity`、`PMREMGenerator.fromScene()` 的 `far` 與 `customProgramCacheKey()` 行為。
- **修復聚焦完成後的橘色 emissive 染色**：
  - 在 `refreshLook()` 將聚焦高亮改為 `0.34 * (1 - focusAmount)`，聚焦完成時歸零，保留未聚焦選取時的高亮提示，讓特寫 `GunMetal` 回復中性金屬灰。
- **戶外海空 PMREM 環境貼圖（取代 `RoomEnvironment`）**：
  - 建立離屏天空球（半徑 `< 100`，避開 `fromScene` 預設 `far = 100` 裁剪）＋獨立深海下半球（不沿用分解圖深色背景），移除銳利太陽項 `pow(s, 90.0)` 避免與 `key` 重複計算。
  - `Glass`、`Bronze` 明確設定 `m.envMap = envTexture` 並重調數值；整組重調 `environmentIntensity`、`HemisphereLight`、`key`、`rim` 光比，最後才動 `exposure`。
- **重構 `dressMaterial(source, code)` 與程序化 `normalMap` 管線**：
  - `dressMaterial` 改接 `(source, code)`，依「部件＋材質」指定貼圖，避免舷號 `1202`、飛彈環、旋翼尖、機庫門警示條誤吃甲板顆粒或雷達罩紋理。
  - `makeSurface()` 改以 `Float32Array` 高度場環繞取樣計算切線空間 `normalMap`（修正 `y` 列方向符號與 `r % rows` 週期），移除被忽略的 `bumpMap`，明確設定 `m.normalScale.set(s, s)`，並用已知凸起的測試圖驗證法線方向。
  - 補齊 `GunMetal`、`RadomeWhite`、`EngineBlue`／`EngineMetal`、`Rubber` 的**等向顆粒與低頻變化**貼圖（256–512 px，平均值接近 1 以免乘暗底色/粗糙度），控制總貼圖記憶體與載入時間（以 V2.4 實測為基準設定上限）。
  - `MarkWhite`／`MarkYellow` 在 `HangarAndHelideck`（搭配朝上法線遮罩）直接共用 `deck` 的法線與粗糙度，顆粒自然對齊。
- **輕量級 `onBeforeCompile` 水線濕潤與鹽漬（僅限 `Hull`）**：
  - 在 `setupModel()` `updateMatrixWorld(true)` 之後，寫入靜態組合態世界座標頂點屬性 `aRestPos`（每頂點 +12 bytes，分解／展開／二次拆解皆不錯位）。
  - **僅對 `code === 'Hull'`** 注入以 `SEA_LEVEL = -0.075` 為基準的濕潤帶（降粗糙度、微暗）與淡鹽漬過渡（`map_fragment` / `roughnessmap_fragment` 之後）。
  - 分離行為：鹽漬屬於船體表面保留；濕反光隨海面可見度淡出。
  - 安全性：在 `clone()` 後掛上、共用外部 uniform 物件、`customProgramCacheKey()` 含功能旗標（如 `kd25:wet1:mark0`）、shader 錨點不存在時直接 `throw`。
- **自動化驗證與前後對比**：
  - 更新 `verify_kangding_v2.mjs`：新增不選取部件的 `detail`（76 快砲／艦橋）與 `waterline` 兩張截圖，固定海面 `uTime` 以便前後比對；新增除錯介面回報 `normalMap`、`envMap` 與 shader 注入狀態；加入過曝與死黑像素比例檢查。
  - 標題同步為 **`康定級飛彈巡防艦 V2.5｜仿真渲染互動解剖圖`**（`<title>` 與 `<h1>`）。
- **可選項目（完成主流程截圖比對後再決定）**：
  - 甲板接觸漸暗：以 `aRestPos` 與 `sheer()`（0.62 → 0.92）僅壓暗間接光（`aomap_fragment`），並隨 `amountOf(m)` 與 `subAmount` 淡出。
  - 海面船身倒影輪廓優化。

## 影響範圍

| 檔案 | 動作 | 說明 |
|------|------|------|
| `docker-3d-lab/workspace/before/` | 新增 | 備份 V2.4 既有 `kangding_v2_*.png` 供前後對比 |
| `docker-3d-lab/workspace/src/kangding_v2.js` | 修改 | emissive 修正、戶外 PMREM、`aRestPos`、`normalMap`、`dressMaterial(source, code)`、等向材質貼圖、`onBeforeCompile` 水線濕潤／鹽漬 |
| `docker-3d-lab/workspace/kangding_v2.html` | 修改 | `<title>` 與 `<h1>` 同步為 V2.5 |
| `docker-3d-lab/workspace/scripts/verify_kangding_v2.mjs` | 修改 | 新增 `detail`、`waterline` 截圖、固定 `uTime`、過曝／死黑比例檢查與 shader 注入狀態斷言 |
| `docker-3d-lab/workspace/kangding_v2_*.png` | 更新 | 重新產出截圖並新增 `kangding_v2_detail.png`、`kangding_v2_waterline.png` |
