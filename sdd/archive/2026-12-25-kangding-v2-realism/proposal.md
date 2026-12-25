## 為什麼做

經查證真實康定級巡防艦（PFG-1202 / 拉法葉級衍生）公開資料與外觀配置，對比目前 V1 模型後，發現三個最明顯的「塑膠感／失真」來源：
1. **缺少關鍵識別裝備與水下細節**：V1 漏掉了兩舷 **40mm 副砲**、隱藏式 **Mk 32 三聯裝魚雷管**、**干擾彈發射器（DAGAIE）**、**艦艏球型聲納**、**雙軸螺旋槳與減搖鰭**、**救生小艇（RHIB）** 以及能帶來比例尺靈魂的 **S-70C(M) 反潛直升機**。
2. **材質與海面過度平淡**：V1 為純色 `Principled BSDF` 搭配扁平圓盤底板，缺少鋼板分縫、水線微舊化／防滑甲板紋理、軟陰影、真實環境反射與動態海面波浪。
3. **分解層級可更細緻**：V1 僅 9 個大區塊，升級為 **18 個獨立命名子系統** 後，連內藏式魚雷艙、救生小艇、水下推進與雷達群都能清晰拆解教學。

> 註：本模型依公開外觀特徵製作（經典服役配置，附註 MLU 升級改換華陽 VLS 與 Artisan 雷達之說明），仍為教學與外觀展示用幾何模型，非軍規精確 CAD。

- 需求分類：新功能（V2 寫實升級版，保留 V1 供前後對比）
- 執行工具：Claude Code CLI（Opus 5.6）＋ `docker-3d-lab`

## 要改什麼

- 新增獨立的 V2 建模腳本 `scripts/build_kangding_v2.py`（保留 V1 `kangding.html` / `kangding.glb` 作為對照組），於 Blender 4.3.2 headless 建立 **18 個獨立 Named Node**：
  1. `Hull`（精修內傾匿蹤船殼、錨孔、水線分界、艦艏舷號 1202）
  2. `SonarAndUnderhull`（艦艏球型聲納罩、雙軸支架、減搖鰭、龍骨細節）
  3. `PropulsionAndRudders`（雙五葉螺旋槳與雙平衡舵）
  4. `MainDeck`（前中後甲板、防浪牆、安全網框架、錨機絞盤與甲板繫泊柱）
  5. `BridgeAndSuperstructure`（傾斜匿蹤上層結構、深色玻璃舷窗帶、百葉通風口與水密門）
  6. `ForeMastAndRadars`（前整合式主桅桿、射控雷達與白色球罩）
  7. `AftMastAndSearchRadar`（後整合式桅桿與對空搜索雷達天線）
  8. `Funnel`（匿蹤煙囪、紅外線抑制側排氣口與散熱百葉）
  9. `MainGun76mm`（艦艏 OTO 76mm 匿蹤多面切角砲盾、散熱砲管與旋轉座）
  10. `AirDefenseLauncher`（B 砲位四聯裝海欉樹防空飛彈發射座，註記 MLU 改裝華陽 VLS）
  11. `AntiShipMissiles`（艦舯半埋式交錯配置之雙四聯裝雄風二型發射箱＋加強筋）
  12. `Bofors40mmGuns`（中後段兩舷 40mm 副砲座與砲管）
  13. `CIWSPhalanx`（機庫上方 MK-15 方陣快砲：白色圓筒雷達罩、基座與六管砲身）
  14. `TorpedoTubes`（內藏於艦體兩側魚雷艙的 Mk 32 三聯裝魚雷管，分解時拉出揭示）
  15. `DecoyLaunchers`（DAGAIE Mk2 干擾彈發射器）
  16. `RHIBBoats`（兩側隱蔽式剛性充氣救生小艇與吊架）
  17. `HangarAndHelideck`（艦艉直昇機庫、捲門內凹空間、飛行甲板「H」與降落導引燈）
  18. `HelicopterS70C`（縮比風格化 S-70C(M) 反潛直升機，含機身、尾桁、旋翼與起落架）
- **寫實化渲染升級（`three.js`）**：
  - **程序化貼圖（Procedural CanvasTexture）**：艦體鋼板接縫與輕微粗糙度變化（roughnessMap）、水線輕微海鹽舊化色差、防滑甲板微顆粒凹凸（bumpMap）。
  - **動態海面 Shader（Custom GLSL）**：起伏海浪法線／高光、艦艏微白浪與艦艉柔和尾流，取代平面圓盤。
  - **光影與環境反射**：加入 `PMREMGenerator`＋`RoomEnvironment`（讓玻璃、砲管、雷達罩產生自然高光反射）與 `PCFSoftShadowMap` 軟陰影。
- **互動分解 UI 升級**：
  - 新增 `kangding_v2.html`、`src/kangding_v2.js` 與 `scripts/verify_kangding_v2.mjs`。
  - 支援 **0%–100% 分解滑桿**、**依系統分層篩選（全部／武裝系統／船電桅桿／水下與航空／艦體結構）**、**引導虛線**、**18 部件點擊高亮與繁中說明卡**、以及 **6 個視角預設**（含「艦艉航空特寫」與「水下推進」）。

## 影響範圍

| 檔案 | 動作 | 說明 |
|------|------|------|
| `docker-3d-lab/workspace/scripts/build_kangding_v2.py` | 新增 | Blender 4.3 headless 18 部件寫實康定級建模與 `kangding_v2.glb` 匯出 |
| `docker-3d-lab/workspace/public/kangding_v2.glb` | 新增 | 18 個獨立命名節點的 `.glb` 模型 |
| `docker-3d-lab/workspace/kangding_v2.html` | 新增 | V2 寫實展示與 18 部位分解圖入口頁 |
| `docker-3d-lab/workspace/src/kangding_v2.js` | 新增 | 程序化貼圖、動態海面 Shader、PMREM 環境反射、軟陰影、18 部件分解與分層篩選 |
| `docker-3d-lab/workspace/scripts/verify_kangding_v2.mjs` | 新增 | Playwright SwiftShader 多視角驗證（組合態／分解態／側視對比） |
| `docker-3d-lab/workspace/vite.config.js` | 修改 | 多頁設定新增 `kangding_v2.html` |
| `docker-3d-lab/workspace/package.json` | 修改 | 新增 `make:kangding:v2` 與 `verify:kangding:v2` scripts |
| `README.md` | 修改 | 補上 V2 入口與 V1 對照說明 |
