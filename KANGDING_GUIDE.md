# 康定級飛彈巡防艦 V3.3｜完整操作與技術說明文件

> **聲明**：本模型為外觀與內部配置示意，非精確 CAD 圖資；台灣海峽海岸線、海峽中線、澎湖群島點位、航跡與戰術 HUD 座標均為示意用途。海軍裝備與系統名稱以 [`GLOSSARY.md`](./GLOSSARY.md) 為準，裝備位置與來源見 [`POSITIONS.md`](./POSITIONS.md)。

## 1. 快速開啟

線上版（免安裝）：<https://lushinshang.github.io/kangding-3d-lab/kangding_v2.html>，也可以從[裝備分解圖首頁](https://lushinshang.github.io/equipment-gallery/)進入。

本機版：確認 Docker 容器正在執行後，在瀏覽器開啟：

- **V3.3 全裝備拆解展示（最新主入口）**：`http://localhost:5173/kangding_v2.html`
- **V1 基礎 9 部件對照組**：`http://localhost:5173/kangding.html`
- **環境測試場景（`test.glb`）**：`http://localhost:5173/`

若尚未啟動容器：

```bash
cd docker-3d-lab  # 從 repo 根目錄執行
docker compose up -d
```

---

## 2. 操作介面與功能總覽

### A. 頂部工具列（`#tools`）

| 按鈕 | 功能說明 |
| --- | --- |
| **剖面關／縱剖／橫剖** | 選擇性剖面切片：只裁切船殼、主甲板、艦橋、機庫與排煙段，**保留 4 具藍色 CODAD 柴油主機群與內部裝備完整露出**。啟用時會展開位置滑桿。 |
| **顯示標籤／隱藏標籤** | 開關 `CSS2DRenderer` 3D 浮動標註（預設關閉）。開啟後隨雙構型、分類與分解同步，**點擊標籤可直接選取該裝備**，全部標籤零重疊。 |
| **航行搖晃／停止搖晃** | 啟用微幅海浪姿態（Heave / Pitch / Roll）。僅在組合態且未聚焦時生效。 |
| **海峽航行／退出航行** | 啟用 **台灣海峽 × God's Eye** 模式：顯示台灣本島／福建沿岸剪影、澎湖群島光環、深藍戰術海圖網格、琥珀色海峽中線虛線、發光航跡尾線、雷達擴散環與動態 HUD。 |
| **上帝視角** | 將鏡頭拉高斜俯瞰整個台灣海峽航行態勢。 |
| **裝備動畫／暫停裝備** | 同步啟動 **前桅 DRBV-26D 雷達、後桅 Triton-G／Artisan 3D 雷達、雙軸五葉螺旋槳、S-70C 主／尾旋翼與 76／方陣快砲警戒擺動**。 |
| **直升機起飛／降落復位** | 執行 S-70C 反潛直升機循環動畫：旋翼加速 → 垂直離艦 → 艦艉盤旋 → 平穩降落回甲板。 |
| **自動巡禮／停止巡禮** | 一鍵自動飛越 6 個經典分鏡（斜視全景 → 艦艏細節 → 縱剖面主機 → 航空甲板直升機起飛 → 戰系性能提升構型 → God's Eye 台灣海峽）。**任意手動拖曳或滾輪即立即中止交還控制權。** |

### B. 底部控制列（`#controls`）

- **構型切換**：`原裝構型` ⇄ `戰系性能提升`（MLU）
  - B 砲位：**海欉樹防空飛彈** ⇄ **華陽垂直發射系統（8 聯裝／32 枚海劍二）**
  - 後桅：**Triton-G 海神中程雷達** ⇄ **BAE Systems Type 997 Artisan 3D 雷達**
  - 前桅：**DRBV-26D 木星二型長程對空搜索雷達**（依史實保留）
- **分類篩選**：`全部` / `武器系統` / `偵蒐與雷達` / `水下與航空` / `艦體結構`
- **預設視角**：`全艦斜視` / `側視` / `俯視` / `艦艏` / `航空特寫` / `水下推進`
- **分解控制**：0%–100% 滑桿＋`全體分解／復原組合` 按鈕（兩構型皆 **`EXPLODED_OVERLAPS: 0`**）

### C. 右側說明卡與二次拆解

- 點擊艦上任一裝備（或 3D 標籤）即可開啟說明卡，並可按 **「單獨展開／收回」**。
- **21 項裝備**支援 **「拆解內部／收合內部」**：先按「單獨展開」，再按「拆解內部」，鏡頭會拉近，零件旁以引線標出中文名稱。左右成對的裝備兩舷同時拆開，鏡頭取左舷特寫，拉遠後右舷也會標名。
- 船殼、主甲板、艦橋與機庫屬船體結構，不提供拆解，請用剖面功能檢視。
- 除外形外，零件的內部構造依通用機械構造繪製，僅為**示意**，不代表實際裝備的工程細節。

| 裝備 | 件數 | 子零件 |
| --- | --- | --- |
| 76 公厘快砲 | 7 | 砲盾、砲管、搖架與砲閂、耳軸支架、座圈、旋轉彈鼓、揚彈供彈機構 |
| Mk 15 方陣快砲 | 6 | 雷達罩、搜索天線、追蹤天線、六管機砲、彈鼓、砲座 |
| 雄風二型攻船飛彈 | 4（每舷） | 防爆蓋、飛彈彈體、發射箱、鞍座支腿 |
| 海欉樹防空飛彈（原裝構型） | 5 | 座圈、操作艙、發射臂、左／右飛彈組 |
| 華陽垂直發射系統（戰系性能提升） | 4 | 艙口蓋、甲板框架、發射模組箱、排氣導流槽 |
| 40 公厘快砲 | 5（每舷） | 護盾、砲管、砲身、供彈匣、砲座 |
| Mk 32 三聯裝魚雷發射管 | 4（每舷） | 上方／外側／內側發射管、旋回座 |
| DAGAIE Mk 2 干擾火箭發射系統 | 3（每舷） | 發射箱組、耳軸支架、旋轉座 |
| S-70C(M) 反潛直升機 | 5 | 主旋翼、尾旋翼、起落架、機身、左側艙門 |
| CODAD 柴油主機群 | 11 | 1 號機細拆 7 件（曲軸箱、左／右汽缸列、排氣總管、增壓器、中間冷卻器、聯軸節），2–4 號主機整件，齒輪箱與傳動軸 |
| 推進軸、螺旋槳與舵 | 6 | 左／右推進軸、螺旋槳、舵 |
| 桅桿一體式煙囪 | 5 | 前段外殼、前段黑色排煙罩、前段排氣管、後段黑色排煙罩、後段排氣管 |
| 艦底附屬結構 | 4 | 龍骨與艉鰭、舭龍骨、減搖鰭、軸支架 |
| TSM-2633 艦艏球型聲納 | 4 | 透聲罩前段、內部陣列、罩體後段與安裝環、整流支座 |
| 艦艉拖曳陣列聲納 | 5 | 捲盤與纜、支架底座、液壓馬達、排纜機構、艉門導流口 |
| 前桅桿與長程雷達 | 3 | 木星二型天線、導航雷達、桅桿 |
| 後桅桿（原裝構型） | 4 | 海神天線、頂桅、桅側天線、桅桿 |
| 後桅桿（戰系性能提升） | 4 | Artisan 陣列、頂桅、桅側天線、桅桿 |
| 射控雷達與光電射控儀 | 5 | 前／後 Castor 天線、前／後 Castor 基座、光電射控儀 |
| 電子戰系統與衛星通訊罩 | 4（兩種天線為每舷各一） | SLQ-6 干擾天線、弧形偵測天線、衛通球罩、罩座 |
| 剛性充氣救生艇（RHIB） | 5（每舷） | 艇身、充氣浮筒、駕駛台與座椅、舷外機、吊架 |

> **安全邊界**：一旦進入 **全體分解、單獨展開、二次拆解或剖面切片**，系統會自動退出海峽航行／暫停裝備動畫並歸位至正位，確保點擊與解剖零穿模。

---

## 3. 系統架構與管線

```mermaid
flowchart TD
    A["build_kangding_v2.py<br/>Blender 4.3.2 headless"] --> B["kangding_v2.raw.glb<br/>6.78 MB / 120,716 tris"]
    B --> C["glTF-Transform + Meshopt<br/>npm run optimize:kangding:v2"]
    C --> D["public/kangding_v2.glb<br/>1.35 MB（縮小 80.1%）"]
    D --> E["src/kangding_v2.js<br/>Three.js 0.172.0 + MeshoptDecoder"]
    E --> F["three-mesh-bvh<br/>射線加速 ~0.18 ms"]
    E --> G["表層仿真管線<br/>戶外 PMREM + normalMap + aRestPos 水線濕潤"]
    E --> H["互動層<br/>雙構型 / 剖面 / CSS2D 標註 / God's Eye / 全套動畫"]
    H --> I["verify_kangding_v2.mjs<br/>Playwright + SwiftShader（40 項互動 + 15 張截圖 + 21 張拆解圖）"]
```

---

## 4. 版本演進與實測數據（V3.3）

| 指標 | 實測數值 |
| --- | --- |
| 頂級節點數 | **25 / 25**（32 個展開單元） |
| 可拆解裝備 | **21 / 21**（126 個子零件節點，成對裝備兩舷合計） |
| 旋轉樞紐子節點 | **5 個新增**（`ForeMast_DRBV26D_Dish`、`AftMast_TritonG_Dish`、`AftMast_Artisan_Dish`、`Prop_Port`、`Prop_Stbd`） |
| 模型體積 | 原始 `6.78 MB` → Meshopt **`1.35 MB`**（`120,716` 三角面） |
| 載入／BVH 建置 | `glbLoadMs: 31 ms`、`bvhBuildMs: 43.1 ms`（314 / 358 mesh） |
| 單次射線點擊 | `singlePickMs: 0.18 ms` |
| 真實互動驗證 | **`INTERACTIONS(40/40)` PASS** |
| 逐項拆解驗證 | **`TEARDOWN(21/21)`**：桌面與直屏各跑一輪，每件都離開原位、標籤不重疊、收合後歸位 |
| 裝備位置檢查 | **`POSITIONS(9/9)`**：7 項裝備、前後順序與頂桅，依 [`POSITIONS.md`](./POSITIONS.md) 第 1 節 |
| 分解重疊數 | **`EXPLODED_OVERLAPS: 0`**（原裝與 MLU 雙構型皆 0） |
| 錯誤數 | `CONSOLE_ERRORS: 0`、`NETWORK_ERRORS: 0` |
| 版面檢核 | `STERN_WAKE_UNDER_CONTROLS: 0`，手機直屏 `390×844`／橫屏 `844×390` 零溢出 |

---

## 5. 常用指令

```bash
cd docker-3d-lab  # 從 repo 根目錄執行

# 啟動 / 停止容器
docker compose up -d
docker compose down

# 重匯康定級模型並以 Meshopt 壓縮
docker compose exec lab npm run make:kangding:v2
docker compose exec lab mkdir -p /workspace/before
docker compose exec lab cp /workspace/public/kangding_v2.glb /workspace/before/kangding_v2.raw.glb
docker compose exec lab npm run optimize:kangding:v2

# 執行 V3.3 完整驗證（產出 15 張截圖與 21 張拆解圖，約 3 分鐘）
docker compose exec lab npm run verify:kangding:v2

# 一鍵全量回歸（test.glb + V1 + V3.3）
docker compose exec lab npm run verify:all

# 只檢查裝備位置是否符合 POSITIONS.md
docker compose exec lab node scripts/check_positions.mjs

# 跑全量回歸並記下結果；--check 回報目前檔案是否已驗證通過
./verify.sh
./verify.sh --check
```

---

## 6. 截圖成果索引（15 張＋21 張拆解圖）

| 類別 | 截圖 |
| --- | --- |
| 總覽與構型 | [`assembled`](./docker-3d-lab/workspace/kangding_v2_assembled.png)、[`mlu`](./docker-3d-lab/workspace/kangding_v2_mlu.png)、[`exploded`](./docker-3d-lab/workspace/kangding_v2_exploded.png) |
| 細部與仿真 | [`detail`](./docker-3d-lab/workspace/kangding_v2_detail.png)、[`waterline`](./docker-3d-lab/workspace/kangding_v2_waterline.png)、[`stern`](./docker-3d-lab/workspace/kangding_v2_stern.png) |
| 聚焦與二次拆解 | [`focus`](./docker-3d-lab/workspace/kangding_v2_focus.png)、[`subexplode`](./docker-3d-lab/workspace/kangding_v2_subexplode.png)、[`engines`](./docker-3d-lab/workspace/kangding_v2_engines.png) |
| 21 項裝備拆解 | [`teardown/`](./docker-3d-lab/workspace/teardown/)（每項裝備一張） |
| 剖面與標註 | [`cutaway`](./docker-3d-lab/workspace/kangding_v2_cutaway.png)、[`labels`](./docker-3d-lab/workspace/kangding_v2_labels.png) |
| 海峽與全動態 | [`strait`](./docker-3d-lab/workspace/kangding_v2_strait.png)、[`godseye`](./docker-3d-lab/workspace/kangding_v2_godseye.png)、[`heli_flight`](./docker-3d-lab/workspace/kangding_v2_heli_flight.png) |
| 行動端版面 | [`landscape`](./docker-3d-lab/workspace/kangding_v2_landscape.png) |

---

## 7. 排錯與常見問題

- **重新開啟網頁突然看不到船或一片空白**：先檢查 Browser Console；若曾修改 `src/kangding_v2.js` 導致初始化例外，修正後重跑 `npm run verify:kangding:v2` 確認 `CONSOLE_ERRORS: 0`。
- **為什麼本機 `docker-3d-lab/workspace/node_modules/` 是空的**：刻意使用 Docker named volume（`docker-3d-lab_node_modules_data`）隔離 Linux 與 macOS 套件。
- **Blender log 出現 `Draco mesh compression is not available`**：可忽略。本專案已改用 `glTF-Transform`＋**Meshopt** 壓縮管線，解碼更快且不需 Draco。
- **想看完整開發歷程與決策紀錄**：所有 SDD 提案與任務清單均歸檔於 [`sdd/archive/`](./sdd/archive/)。
