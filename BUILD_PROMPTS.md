# 康定級 3D 圖鑑｜從 0 到 V3.3 的建基規劃與提示詞

> **這是依開發紀錄整理的重建版，還沒有從 0 完整實跑過。** 它把 15 個歷史版本併成 11 個階段，並把當時的返工改成事前規定。
> 歷史經過與返工原因見 [`BUILD_LOG.md`](./BUILD_LOG.md)。

## 1. 建基規劃圖

每一階段都站在前一階段的產物上，驗收沒過就不往下走。

```mermaid
flowchart TD
    classDef base fill:#DBEAFE,stroke:#1D4ED8,color:#172554,stroke-width:2px
    classDef model fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px
    classDef ui fill:#DCFCE7,stroke:#15803D,color:#14532D,stroke-width:2px
    classDef ship fill:#FDF4FF,stroke:#9333EA,color:#3B0764,stroke-width:2px

    S1["1 環境與上線骨架<br/>Docker、git、Pages"]:::base
    S2["2 史實位置表與用語<br/>每項附來源"]:::base
    S3["3 建模<br/>25 節點、子零件、轉軸"]:::model
    S4["4 壓縮與載入<br/>Meshopt、BVH"]:::model
    S5["5 基本互動<br/>分解、篩選、說明卡"]:::ui
    S6["6 單件展開與拆解<br/>21 項裝備、零件標名"]:::ui
    S7["7 雙構型切換<br/>原裝與性能提升"]:::ui
    S8["8 表層渲染<br/>戶外反射、法線、水線"]:::ui
    S9["9 剖面與 3D 標註"]:::ui
    S10["10 海面、海峽、動畫、巡禮"]:::ui
    S11["11 文件、上線、獨立驗收"]:::ship

    S1 --> S2 --> S3 --> S4 --> S5 --> S6 --> S7 --> S8 --> S9 --> S10 --> S11
```

| 階段 | 對應歷史版本 | 過關門檻 |
| --- | --- | --- |
| 1 | 環境、V2.9、上線 | 容器截圖非黑屏，測試頁線上可開 |
| 2 | V2.1 | 每件裝備都有位置與來源，或標「未查證」 |
| 3 | V1、V2、V2.3、V2.4、V3.1、V3.2 的模型 | 匯出後讀回，節點與子零件完全相符 |
| 4 | V2.6 | 體積縮小 50% 以上，節點不少 |
| 5 | V1、V2、V2.1 | 分解零重疊，真實點擊全過 |
| 6 | V2.2、V2.3、V3.2 | 21/21 可拆可收，標籤不重疊 |
| 7 | V2.4 | 兩構型都零重疊 |
| 8 | V2.5 | 無過曝或死黑，分解時水線不錯位 |
| 9 | V2.7 | 外殼切開，內部裝備完整 |
| 10 | V2.8、V3.0、V3.1 | 進入分解就自動停止並歸位 |
| 11 | V2.9、V3.2 | 另一個 agent 驗收通過 |

## 2. 怎麼用

1. 每個新 session 先貼「共用規則」，再貼該階段的提示詞。
2. 先讓 AI 交提案，你回「實作」它才動手；驗收過了再 commit，進下一階段。
3. 階段 2 要開放網路搜尋。用 `claude -p` 派工時，`--allowedTools` 記得加 `WebSearch`。
4. 階段 3、5、6、8 改動大，建議實作前先讓另一個模型唯讀審查提案。

### 共用規則（每次都貼）

```text
你在 <repo> 工作，這是全靠 AI 產生的 3D 網頁專案，我不手動建模。全程用繁體中文（台灣用語）。

流程：先寫 sdd/<短名稱>/proposal.md（為什麼、改什麼、影響檔案、驗收條件）與 tasks.md，
寫完停下等我說「實作」。沒確認前不寫程式。

規則：
1. 所有建置與驗證都在 docker-3d-lab 容器內跑。
2. 顯示文字以 GLOSSARY.md 為準；裝備位置以 POSITIONS.md 為準。與我的提示詞衝突時，停下來問我。
3. 查不到來源的位置、型號或構造，標「示意，未查證」，不要編。
4. 所有頁面的模型與圖片路徑都用 import.meta.env.BASE_URL，不寫死 "/"。
5. 不改動我沒點名的既有頁面；動手前後各算一次雜湊值比對。
6. 驗證指令跑完且 exit 0 才能說完成。還在背景跑、或 exit 非 0，就照實說。
   有 docker-3d-lab/verify.sh 之後，回報前要跑 verify.sh --check，並貼出 VERIFIED 那一行。
7. 截圖要真的打開看，不能只看數值。
8. 回報格式：改了什麼、指令與輸出、沒驗證的部分。
9. 沒有我的指示，不 commit、不 push。
```

## 3. 分階段提示詞

### 階段 1：環境與上線骨架

**前置**：本機有 Docker；GitHub 有一個空的 public repo，且 Settings → Pages → Source 已選 **GitHub Actions**。

```text
建立可重現的 3D 開發環境，並先把上線管線打通。

環境（docker-3d-lab/）：
- 基底 node:22-trixie-slim，apt 裝 blender、python3-numpy。不要用 bookworm，它的 Blender 只有 3.4.1。
- workspace/package.json（"type": "module"）放 three、vite、playwright。
  先用同一個基底映像跑一次 npm install 產生 package-lock.json，Dockerfile 再用 npm ci，然後裝 Playwright Chromium。
- npm scripts：
  dev = vite --host 0.0.0.0 --port 5173
  build = vite build
  make:glb = blender --background --python /workspace/scripts/make_test_glb.py
  verify = node /workspace/scripts/verify_render.mjs
- vite.config.js 用 build.rollupOptions.input 列出每個 HTML 入口，先放 index.html。
  之後每新增一頁都要加進來，否則 build 不會輸出那一頁，線上會 404。
- compose：掛 ./workspace:/workspace；/workspace/node_modules 用 named volume，避免被掛載蓋掉；
  埠只綁 127.0.0.1:5173:5173；shm_size 1gb。
  之後加套件一律用 docker compose exec lab npm install，只重建映像不會更新既有的 volume。
- .dockerignore 排除 node_modules、before、dist、*.png。
- 若 Playwright 不支援此架構，停下回報，不要硬湊。

測試頁：
- scripts/make_test_glb.py：headless Blender 匯出 public/test.glb。
- index.html 載入 test.glb。
- scripts/verify_render.mjs：Chromium 加 --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader，
  檢查 WebGL2、console error 為 0、畫面非純黑也非單色，並存截圖。

上線：
- git init；.gitignore 排除 *.mp4、node_modules、dist、before、*.log。
- .github/workflows/pages.yml：push main 時在 ubuntu runner 上
  rm -f package-lock.json && npm install，再 npx vite build --base=./，然後部署到 Pages。
  刪 lockfile 是因為它產自 arm64 容器，x64 runner 會缺 rollup 的選用套件。

我確認 commit 與 push 後，用 curl 檢查線上頁面與 test.glb 都是 200。
```

**驗收**

```bash
docker compose up -d --build
docker compose exec lab blender --version
docker compose exec lab npm run make:glb
docker compose exec lab npm run verify
```

**停止條件**：Blender 不是 4.x，或截圖是黑的。

### 階段 2：史實位置表與用語

**前置**：開放網路搜尋。這一階段不寫程式。現有的 [`POSITIONS.md`](./POSITIONS.md) 可當起點，但仍要重新核對。

```text
只做研究，不寫程式。產出兩份文件：

1. POSITIONS.md：康定級飛彈巡防艦每件裝備一列，欄位為
   裝備、所在位置（前後、左右、高低）、數量、原裝或性能提升、來源網址、信心（已查證／未查證）。
   範圍：船殼、艦底附屬結構、艦艏聲納、柴油主機、拖曳陣列聲納、推進與舵、主甲板、艦橋、前桅、
   射控雷達與光電、電戰與衛星通訊、後桅（兩種）、煙囪、76 公厘快砲、海欉樹、華陽 VLS、雄風二型、
   40 公厘快砲、方陣快砲、Mk 32 魚雷發射管、DAGAIE、RHIB、機庫與飛行甲板、S-70C。

   下列幾項過去做錯過或容易弄錯，請特別核對：
   - DRBV-26D 長程雷達在前桅，性能提升後保留；後桅原裝是 Triton-G，性能提升後換 Artisan 3D。
   - 40 公厘快砲在機庫兩側，不在煙囪旁。
   - 動力是 4 具柴油主機，沒有燃氣渦輪。
   - DAGAIE 是斜置矩形套筒箱，不是圓管蜂巢。
   - Castor-2C 前後各一：前桅前方與後桅後側。Najir 只有一具，在艦橋頂最前面。
   - CS/SLQ-6 天線在後桅，不在前桅。
   - Mk 32 魚雷管在飛行甲板兩側，不在艦舯艙內。
   - 沒有獨立煙囪，排煙口併在前桅與後桅。
   若查到的資料與上述不符，列出來源讓我決定。

2. GLOSSARY.md：顯示文字的唯一來源，以國防部與軍聞社公開用語為準。
   除了裝備名，也要涵蓋 UI 分類、船體結構、拆解零件、Mk 型號與口徑寫法，並列出「避免混用」欄。
   分類固定為：武器系統、偵蒐與雷達、水下與航空、艦體結構。

只用公開資料。
```

**驗收**：每列都有來源或「未查證」標記；你親自看過雷達、副砲、射控三項。

**停止條件**：關鍵裝備位置有兩種說法而無法判定。

### 階段 3：建模

**前置**：階段 2 的兩份文件已確認。

```text
寫 scripts/build_kangding_v2.py，用 headless Blender 建模並匯出 public/kangding_v2.glb。
npm script：make:kangding:v2 = blender --background --python /workspace/scripts/build_kangding_v2.py
這是外觀與教學示意模型，不是工程圖。位置一律照 POSITIONS.md。

座標：+Z 朝艦艏，+X 為左舷，水線在 y=0 附近，船長約 12、寬約 1.6。export_yup=True。

25 個頂級節點，互相獨立，不可合併：
Hull, SonarAndUnderhull, BowSonarDome, DieselEnginesCODAD, TowedArraySonar, PropulsionAndRudders,
MainDeck, BridgeAndSuperstructure, ForeMastAndRadars, FireControlAndEO, EWSysAndSatcom,
AftMastAndSearchRadar（原裝）, AftMastArtisan（性能提升）, Funnel, MainGun76mm,
AirDefenseLauncher（原裝）, HuaYangVLS（性能提升）, AntiShipMissiles, Bofors40mmGuns, CIWSPhalanx,
TorpedoTubes, DecoyLaunchers, RHIBBoats, HangarAndHelideck, HelicopterS70C

左右成對的裝備，其下分 _Port 與 _Stbd：
AntiShipMissiles, Bofors40mmGuns, TorpedoTubes, DecoyLaunchers, EWSysAndSatcom, RHIBBoats

分裝在不同位置的裝備，其下再分組，各組可分別位移：
FireControlAndEO 分 _Fore 與 _Aft；Funnel 分 _Fore 與 _Aft；EWSysAndSatcom 另有 _Satcom

子零件（命名為 <父節點>_<名稱>；成對者為 <父節點>_Port_<名稱> 與 _Stbd_）：
- MainGun76mm: Shield Barrel Cradle Trunnion Ring Magazine Hoist
- CIWSPhalanx: Radome SearchAntenna Tracker Gun Drum Base
- HelicopterS70C: MainRotor TailRotor Skids Fuselage Door
- DieselEnginesCODAD: Engine1Crankcase Engine1BankPort Engine1BankStbd Engine1Exhaust Engine1Turbo
  Engine1Intercooler Engine1Coupling Engine2 Engine3 Engine4 GearboxAndShaft
- PropulsionAndRudders: ShaftPort RudderPort ShaftStbd RudderStbd
- SonarAndUnderhull: Keel BilgeKeels Fins ShaftStruts
- BowSonarDome: FrontDome RearBody Array Strut
- TowedArraySonar: Drum Base Motor Winder SternDoor
- ForeMastAndRadars: Mast NavRadar（艦橋頂那座）
- AftMastAndSearchRadar、AftMastArtisan: Mast TopMast SideAntennas
- FireControlAndEO: Fore_CastorBase Fore_CastorDish Fore_EoTracker Aft_CastorBase Aft_CastorDish
- Funnel: Fore_Shell Fore_Suppressor Fore_Uptakes Aft_Shell Aft_Uptakes
- AirDefenseLauncher: Ring Cabin Arms MissilesPort MissilesStbd
- HuaYangVLS: Hatches Frame Plenum Cells
- AntiShipMissiles（每舷）: Cover Missile Box Saddle
- Bofors40mmGuns（每舷）: Shield Barrel Body Magazine Mount
- TorpedoTubes（每舷）: TubeOuter TubeInner TubeTop Mount
- DecoyLaunchers（每舷）: Boxes Trunnion Turntable
- EWSysAndSatcom（每舷）: Jammer EsmAntenna；另有 Satcom_Radome Satcom_Pedestal
- HangarAndHelideck: body NavRadar（飛行甲板左側末端那座，不提供拆解）
- RHIBBoats（每舷）: Hull Tubes Console Outboard Davit

以上清單若與 POSITIONS.md 的位置衝突，先停下問我。
寫一支位置檢查腳本，直接讀 GLB 包圍盒，逐項比對 POSITIONS.md 第 1 節；不符就 exit 1。

另外 5 個會轉的子節點，名稱照寫，不加父節點前綴：
- ForeMastAndRadars 底下：ForeMast_DRBV26D_Dish
- AftMastAndSearchRadar 底下：AftMast_TritonG_Dish
- AftMastArtisan 底下：AftMast_Artisan_Dish
- PropulsionAndRudders 底下：Prop_Port、Prop_Stbd
這 5 個，加上直升機的 MainRotor 與 TailRotor，原點都必須在轉軸中心。

外形：
- 船殼內傾（tumblehome）、艦艏修長；水線以下磚紅，水線一道黑帶；艦艏兩側舷號 1202。
- 上層結構傾斜、有深色舷窗帶；飛行甲板有白色 H 圈與黃白標線。
- 前桅長程雷達是大型鏤空網面；方陣快砲是白色圓筒罩。

材質用 Principled BSDF，名稱照下列，階段 8 會依名稱套貼圖：
HullGrey UpperGrey DeckGrey AntifoulRed BootBlack MarkWhite MarkYellow RadomeWhite Glass Recess
GunMetal Bronze Rubber HeliNavy EngineBlue EngineMetal SignalOrange LampGreen LampAmber

細節：
- 直升機旋翼軸與飛行甲板 H 圈共用同一個圓心常數。
- 飛彈與魚雷只做外形，不做彈體內部。
- 內部零件依通用機械構造示意。

腳本結尾要讀回匯出的 GLB，節點或子零件與清單不完全相符就報錯。
Blender 背景模式遇例外仍可能回傳 0，所以要接住例外並 sys.exit(1)。
最小檢視頁：建 kangding_v2.html 與 src/kangding_v2.js，只載入 GLB，附斜視、側視、俯視三個視角，
不做其他互動。把這頁加進 vite.config.js 的 input。
另寫 scripts/verify_kangding_v2.mjs，目前只檢查載入成功、console error 為 0，並存三個視角的截圖。
npm script：verify:kangding:v2 = node /workspace/scripts/verify_kangding_v2.mjs

分批做：船體 → 武器 → 動力與水下 → 桅桿與電子 → 航空與小艇，每批匯出一次並截圖給我看。
```

**驗收**

```bash
docker compose exec lab npm run make:kangding:v2; echo "exit=$?"
docker compose exec lab npm run verify:kangding:v2
docker compose exec lab npx vite build --base=./
ls docker-3d-lab/workspace/dist/kangding_v2.html   # 在 repo 根目錄執行
```

exit 為 0，並列出 25 個頂級節點與全部子零件。側視圖要由你對照實艦照片看過。

**停止條件**：位置表標「未查證」的裝備會影響外形判讀。

### 階段 4：壓縮與載入

**前置**：階段 3 的 GLB 已定稿。

```text
壓縮模型並讓網頁能快速載入與點選。

- 用 docker compose exec lab npm install 裝 three-mesh-bvh；@gltf-transform/cli 與 meshoptimizer 裝成 devDependencies。
- 加 npm script optimize:kangding:v2 =
  npx gltf-transform optimize /workspace/before/kangding_v2.raw.glb /workspace/public/kangding_v2.glb
  --compress meshopt --simplify false --join false --flatten false --instance false --palette false
  後面五個不關掉，節點會被合併、細節會破面。
- 固定順序：make → mkdir -p before → 把 public 的 GLB 複製成 before/kangding_v2.raw.glb → optimize。
  漏掉複製，就會拿舊模型壓縮。
- 在階段 3 的最小檢視頁接上 three 內建的 MeshoptDecoder；載入後為每個 mesh 建 BVH。
- 提供 window.__kangdingV2Perf()，回報載入時間、BVH 建置時間、單次點選時間。
```

**驗收**

```bash
docker compose exec lab npm run make:kangding:v2
docker compose exec lab mkdir -p /workspace/before
docker compose exec lab cp /workspace/public/kangding_v2.glb /workspace/before/kangding_v2.raw.glb
docker compose exec lab npm run optimize:kangding:v2
docker compose exec lab npm run verify:kangding:v2
```

體積縮小 50% 以上，25 個節點都在。V3.2 的實績是 6.88 MB → 1.35 MB。

**停止條件**：壓縮後節點變少，或砲管、雷達網面破面。

### 階段 5：基本互動

**前置**：階段 4 的模型可載入。

```text
把階段 3 的最小檢視頁擴充成完整互動頁，驗證腳本 scripts/verify_kangding_v2.mjs 一併擴充。

互動：
- 0–100% 分解滑桿、「全體分解／復原組合」按鈕、引導虛線。
- 四個分類篩選；選中的高亮，其餘淡化。
- 六個視角：全艦斜視、側視、俯視、艦艏、航空特寫、水下推進。
- 點部件顯示說明卡：中文名稱、分類、機能。內容照 GLOSSARY.md。
- 選取時畫面不可跳動；淡化的船殼不可被誤點；拖曳取消時不可誤選。
- 節點缺失或點集為空時，不可算出 NaN。

版面：桌機、直屏 390×844、橫屏 844×390 都不可遮住艦體或溢出。

每件裝備用資料表 SYSTEMS 描述：名稱、分類、是否成對、分解位移、所屬構型、子零件。
後面階段都靠這張表擴充。

驗證腳本：
- 用滑鼠真的點按鈕與部件，不只呼叫函式。
- 檢查 console 與 network 錯誤為 0、分解後零重疊、三種螢幕無遮擋無溢出。
- 零重疊還不夠：用射線取樣算右舷干擾彈發射器的畫面可見率，要達 0.8 以上。
  不要用包圍盒算，前桅的包圍盒大半是空的，會誤判。
- 任何一項失敗就 exit 1。
```

**驗收**：`docker compose exec lab npm run verify:kangding:v2`，exit 0，`EXPLODED_OVERLAPS: 0`。

**停止條件**：為了讓測試過而需要放寬門檻時，先問我。

### 階段 6：單件展開與拆解內部

**前置**：階段 5 通過。

```text
加上「只拆一件」的看法。

單獨展開：
- 選取裝備後，說明卡出現「單獨展開／收回」。只拉出那一件，鏡頭拉近，其餘淡化並留在原位。
- 點空白、拖滑桿、全體分解、換分類、改選別件，都要乾淨退出並還原視角。
- 主甲板單獨展開時往上拉；往下會沉進船殼。
- 聚焦完成後，選取的高亮要歸零，否則金屬會變磚紅色。

拆解內部：
- 21 項裝備都有「拆解內部／收合內部」。船殼、主甲板、艦橋、機庫是船體結構，不提供。
- 子零件資料寫在 SYSTEMS 的 subParts。未聚焦時位移固定為 0，不影響全體分解。
- 成對裝備兩舷同時拆，鏡頭取左舷。
- 每個零件旁用引線標中文名稱，收合後消失。標籤不可互相重疊，不可蓋住控制列，引線要指到零件本身。

驗證：21 項逐一真實點擊「單獨展開 → 拆解內部 → 收合」。
- 每個零件都離開原位，收合後誤差小於 0.001。
- 標籤檢查要跑「六個視角 × 桌機與直屏」，不能只測預設視角。
- 每項存一張圖到 teardown/，並逐張打開看。
```

**驗收**：`TEARDOWN(21/21)`，21 張圖都看過。

**停止條件**：某項裝備的零件太少或太碎，拆開看不懂時，先給我看圖。

### 階段 7：雙構型切換

**前置**：階段 6 通過。

```text
加「原裝構型／戰系性能提升」切換，預設原裝。

- 性能提升：隱藏 AirDefenseLauncher、顯示 HuaYangVLS；隱藏 AftMastAndSearchRadar、顯示 AftMastArtisan。
- 前桅 DRBV-26D 保留不動。
- 拖曳陣列聲納與光電射控儀只換說明文字（CAPTAS-1、PASEO NS）。
- 切換時若正在展開被隱藏的裝備，要先退出。

驗證：兩種構型都要真實點擊切換、零重疊、無殘留引導線，各自專屬的裝備都能拆解。
```

**驗收**：兩構型 `EXPLODED_OVERLAPS: 0`。

**停止條件**：性能提升後的外形查不到公開資料。

### 階段 8：表層渲染

**前置**：階段 7 通過；先把現有截圖備份到 `before/`，方便前後對照。

```text
提升材質真實感。只改前端，不動 GLB。先交提案，我會請另一個模型審查後才讓你做。

- 環境反射用自製的戶外天空加深海，不用 RoomEnvironment。
  天空球半徑要小於 100，否則會被 PMREM 預設的遠平面裁掉。不要放太陽，避免與主光重複。
- 玻璃與銅材質要自己指定 envMap，否則各自的反射強度會被場景設定蓋掉。
- 用程式產生高度場，再換算成 normalMap，並明確設定 normalScale。不要與 bumpMap 並用。
- 依「部件＋材質」套貼圖，避免舷號與旋翼誤吃甲板顆粒。
- 水線潮濕與鹽漬只套在 Hull，用組合時的原始座標判斷，不可用當下的世界高度，
  否則船殼分解下移後，會整片被當成泡在水裡。
- 不做全螢幕 SSAO 或 SSR。

驗證：固定海面時間後截圖；檢查過曝與死黑比例；分解 0、5、35、100% 時水線都在同一位置。
```

**驗收**：前後截圖並排給你看，既有測試全過。

**停止條件**：手機模擬或驗證時間明顯變慢。

### 階段 9：剖面與 3D 標註

**前置**：階段 8 通過。

```text
- 剖面：關閉／縱剖／橫剖加位置滑桿，用 three 內建的 clipping plane。
  只切 Hull、MainDeck、BridgeAndSuperstructure、HangarAndHelideck、Funnel，主機與裝備保持完整。
- 3D 標註：用 CSS2DRenderer，預設關閉。跟著構型、分類、分解同步；點標籤可選取裝備。
  標籤層不可擋住拖曳。標籤互不重疊。

驗證：縱剖要看得到 4 具柴油主機；切到性能提升構型時，標籤要換成華陽 VLS 與 Artisan 3D。
```

**驗收**：剖面與標註兩張截圖都看過，既有測試全過。

**停止條件**：直屏標籤怎麼排都會重疊時，先提出要隱藏哪些。

### 階段 10：海面、海峽、動畫、巡禮

**前置**：階段 9 通過。建議拆成兩案：先海面與海峽，再動畫與巡禮。

```text
全部預設關閉。

海面與海峽：
- 航行搖晃：微幅起伏、俯仰、橫搖，只在組合且未聚焦時生效。
- 海峽航行加上帝視角：低模海岸剪影、澎湖點位、海圖網格、航跡、雷達環、座標航向航速 HUD。
  不用外部圖磚。畫面上標明「示意」。
- 新物件一定要在 scene 建立之後才加入。過去順序放錯，整艘船都不見。

動畫：
- 裝備動畫：雷達、螺旋槳、旋翼旋轉，76 公厘快砲與方陣快砲小幅擺動。
- 直升機起飛：加速、離艦、盤旋、降落。
- 自動巡禮：六個分鏡；使用者一拖曳或滾輪就立刻交還控制。
- 尊重 prefers-reduced-motion。

共同規則：進入全體分解、單獨展開、拆解或剖面時，全部停止並歸位。

驗證：每個開關都真實點擊；開著動畫進入分解後，位置與零重疊都正確；新按鈕在直屏不可溢出。
```

**驗收**：既有測試全過，新增截圖都看過。

**停止條件**：頁面有任何 console error。

### 階段 11：文件、上線、獨立驗收

**前置**：階段 10 通過。

```text
1. 加 npm script verify:all = npm run verify && npm run verify:kangding:v2。
   再寫 docker-3d-lab/verify.sh：跑 verify:all，並記下結果與檔案指紋；--check 時，沒跑過、還在跑、
   失敗、或通過後檔案又改過，都要回報 NOT_VERIFIED 並 exit 1。
2. 寫 KANGDING_GUIDE.md（操作、拆解表、架構圖、實測數據、排錯）並同步 README。
   數字一律從這次的驗證輸出抄，不沿用舊文件。
3. 派一個沒參與實作的 agent 驗收：只給它 proposal 的驗收條件與執行方式，不給你的結論。
   它要自己重跑，並逐一切換視角與螢幕尺寸看畫面。有任何一條沒過就修，修完重驗。
4. 我同意後才 commit 與 push。
5. 部署後檢查線上：每個頁面與模型都是 200、頁內每個連結都有效、console 無錯誤，
   並在線上版實際拆解 21 項裝備。Pages 不會渲染 .md，這類連結要改指到 GitHub。
```

**驗收**

```bash
docker compose exec lab npm run verify:all; echo "exit=$?"
```

**停止條件**：獨立驗收與你的自測結果不一致。

## 4. V3.3 驗收基準

重做後應達到或超過這些數字，來源是 [`KANGDING_GUIDE.md`](./KANGDING_GUIDE.md)。

| 指標 | V3.3 |
| --- | --- |
| 頂級節點 | 25/25 |
| 可拆解裝備 | 21/21，共 126 個子零件節點 |
| 真實互動 | 40/40 |
| 分解重疊 | 0（兩構型） |
| 模型大小 | 1.35 MB（壓縮前 6.78 MB） |
| 裝備位置檢查 | 9/9 |
| console／network 錯誤 | 0／0 |

## 5. 還沒做的方向

- 用實體手機與真實 GPU 量測流暢度。
- 查證 [`POSITIONS.md`](./POSITIONS.md) 第 3 節剩下的項目，例如性能提升後的後座射控雷達。
- 從 0 實跑本文件一次，把不通的地方改回來。
