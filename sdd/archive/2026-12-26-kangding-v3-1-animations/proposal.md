## 為什麼做

康定級飛彈巡防艦 V3.0 已完成 25 節點雙構型互動解剖、表層仿真渲染、Meshopt 壓縮＋BVH 加速、選擇性剖面切片、3D 浮動標註與台灣海峽 God's Eye 動態航行，但**裝備本身仍處於靜止狀態**。使用者希望加入**全套動態動畫效果**（旋翼起飛、雙雷達旋轉、螺旋槳轉動、艦砲警戒擺動、自動導覽巡禮），讓這艘軍艦真正「活起來」。

- 需求分類：新功能（全套裝備動畫與自動巡禮）
- 設計取捨：
  - **保留全部 25 個頂級節點 ID 與既有 `subParts` 名稱**，只在需要旋轉的部位拆出以轉軸中心為原點（`origin`）的獨立子節點（例如 `*_Antenna`、`*_PropPort`、`*_PropStbd`），不影響分解零重疊與雙構型切換。
  - 每次修改 `build_kangding_v2.py` 重匯 `.glb` 後，立即接續執行 **`npm run optimize:kangding:v2`**（Meshopt 壓縮），維持 ~1.2 MB 輕量體積。
  - **安全邊界**：
    - 動畫預設為**待機可開啟**（新增「**裝備動畫**」與「**自動巡禮**」兩顆按鈕，或開啟「海峽航行」時自動啟動旋翼／雷達／螺旋槳動畫）。
    - 一旦使用者進入 **全體分解、單獨展開、二次內部拆解或剖面切片**，自動暫停並平滑歸位至靜止正位，確保解剖、點擊與截圖零穿模。
    - 尊重 `prefers-reduced-motion: reduce`。

## 要改什麼

- **1. 拆出旋轉樞紐子節點（`build_kangding_v2.py`）**：
  - 前桅 `ForeMastAndRadars`：拆出 **`ForeMast_DRBV26D_Dish`**（以頂桅旋轉基座軸心為原點，繞垂直軸旋轉）。
  - 後桅 `AftMastAndSearchRadar`：拆出 **`AftMast_TritonG_Dish`**。
  - 後桅 `AftMastArtisan`：拆出 **`AftMast_Artisan_Dish`**。
  - 推進 `PropulsionAndRudders`：拆出 **`Prop_Port`** 與 **`Prop_Stbd`**（各以推進軸中心為原點，繞 `Z` 軸轉動）。
  - 既有可獨立旋轉／擺動節點沿用：`HelicopterS70C`、`HelicopterS70C_MainRotor`、`HelicopterS70C_TailRotor`、`MainGun76mm`（水平迴旋）、`CIWSPhalanx`（水平警戒掃描）。
  - 重新匯出 `public/kangding_v2.glb` 並執行 Meshopt 壓縮（`before/kangding_v2.raw.glb` 同步更新後重壓）。
- **2. 前端動畫狀態機與安全回正（`src/kangding_v2.js`）**：
  - **裝備動畫開關（`setEquipAnim(on)`）**：
    - **雙雷達掃描旋轉**：DRBV-26D 慢速穩定旋轉（約 12 rpm）、Triton-G / Artisan 3D 較快旋轉（約 24 rpm）。
    - **雙軸五葉螺旋槳轉動**：左右舷反向同步旋轉。
    - **艦砲警戒擺動**：76 公厘快砲（`±22°` 慢速左右掃描）與 Mk 15 方陣快砲（`±35°` 警戒掃描）。
    - **S-70C 反潛直升機動態**：主／尾旋翼持續旋轉，提供獨立階段或搭配「**直升機起飛**」按鈕執行 **加速 → 垂直離艦 → 艦艉小幅盤旋 → 降落回甲板** 循環動畫。
  - **一鍵自動巡禮（`setTour(on)`）**：
    - 相機自動依序平滑飛越 6 個經典分鏡：`艦艏斜視` → `76 快砲／B 砲位` → `縱剖面看 4 具 CODAD 柴油主機` → `航空甲板直升機起飛` → `雙構型切換預覽` → `God's Eye 上帝視角台灣海峽`。
    - 任何手動拖曳、滾輪、或點擊分解／剖面按鈕立即中止巡禮並交還控制權。
  - 暴露 `window.__setEquipAnim(on)`、`window.__setHeliFlight(on)`、`window.__setTour(on)` 與 `window.__kangdingV2Anim()` 供自動化驗證。
- **3. UI 按鈕整合（`kangding_v2.html`）**：
  - 在 `#tools` 工具膠囊列新增精簡按鈕：**`裝備動畫`**、**`直升機起飛`**、**`自動巡禮`**（手機版維持橫向可滑、零溢出）。
  - 標題更新為 **`康定級飛彈巡防艦 V3.1｜全動態展示與巡禮`**。
- **4. 自動化驗證與新截圖（`verify_kangding_v2.mjs`）**：
  - 驗證旋轉子節點完整存在、開啟「裝備動畫」後雷達／螺旋槳／旋翼／艦砲確實產生位移與旋轉、進入全體分解時自動停止歸零、以及「自動巡禮」與「直升機起飛」可正常開關。
  - 新增截圖：**`kangding_v2_heli_flight.png`**（S-70C 旋翼轉動並垂直離艦懸停於飛行甲板上方）。

## 影響範圍

| 檔案 | 動作 | 說明 |
|------|------|------|
| `docker-3d-lab/workspace/scripts/build_kangding_v2.py` | 修改 | 拆出 5 個旋轉樞紐子節點（DRBV-26D、Triton-G、Artisan 3D、左右螺旋槳） |
| `docker-3d-lab/workspace/public/kangding_v2.glb` | 更新 | Blender 重匯並以 `npm run optimize:kangding:v2` Meshopt 壓縮 |
| `docker-3d-lab/workspace/src/kangding_v2.js` | 修改 | 裝備動畫狀態機、直升機起降盤旋動畫、自動巡禮鏡頭與安全回正 |
| `docker-3d-lab/workspace/kangding_v2.html` | 修改 | 新增「裝備動畫」「直升機起飛」「自動巡禮」按鈕與更新 V3.1 標題 |
| `docker-3d-lab/workspace/scripts/verify_kangding_v2.mjs` | 修改 | 驗證全部動畫開關、旋轉角度變化、分解歸零，並產出 `kangding_v2_heli_flight.png` |
