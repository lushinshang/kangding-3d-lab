## 為什麼做

依使用者確認的 **`1 → 2 → 3 → 4`** 優化路線，階段 1（V2.6：Meshopt 壓縮＋`three-mesh-bvh` 加速）已歸檔。本輪進入 **階段 2（V2.7）：剖面切片（Clipping Planes）＋3D 浮動標註（`CSS2DRenderer`）**，解決兩個展示與教學上的關鍵摩擦：

1. **想看船殼內部裝備只能把整個船殼移開**：`CODAD 柴油主機群` 平時被船殼與主甲板包住，雖然能單獨展開，但缺乏艦艇解剖圖最直覺的「**一刀剖開船殼看內部配置**」透視感。
2. **初看畫面必須盲點才知道裝備名稱**：預設畫面乾淨，但新手想快速辨認前桅 `DRBV-26D`、後桅 `Artisan 3D`、華陽 VLS、方陣快砲位置時，缺少可開關的 3D 浮動標註。

- 需求分類：新功能（互動剖面與 3D 標註）
- 設計取捨：
  - 使用 Three.js 原生 **`renderer.localClippingEnabled = true`** 與 **`CSS2DRenderer`**，零外部新套件、對 SwiftShader 與手機極友善。
  - **選擇性裁切**：剖面切片只套用在結構外殼（`Hull`、`MainDeck`、`BridgeAndSuperstructure`、`HangarAndHelideck`、`Funnel`），**保留** `DieselEnginesCODAD`、武器、聲納與內部裝備完整不裁切，才能一眼看見「外殼切開、主機與裝備露出」。
  - **標籤預設關閉**：保持預設畫面清爽，點「標籤」按鈕即顯示目前構型／分類的裝備名稱，且點標籤可直接選取該裝備。
  - **不動 `.glb` 幾何與節點 ID**：完全建立在現有 25 節點雙構型基礎上。

## 要改什麼

- **新增剖面切片功能（`src/kangding_v2.js`＋`kangding_v2.html`）**：
  - 啟用 `renderer.localClippingEnabled = true`，建立共享的 `clipPlane` 與 `CUTAWAY_TARGETS`（`Hull`、`MainDeck`、`BridgeAndSuperstructure`、`HangarAndHelideck`、`Funnel`）。
  - 提供三段切換：**`關閉`**（預設）／**`縱剖`**（沿 `X` 軸切開左舷，拖桿範圍 `-1.2 ~ 1.2`）／**`橫剖`**（沿 `Z` 軸由艦艏往艦艉切，拖桿範圍 `-6.5 ~ 6.5`）。
  - 啟用 `縱剖` 或 `橫剖` 時自動顯示對應的剖面位置滑桿，並支援 `clipShadows = true` 避免被切掉的外殼繼續擋住內部光線。
  - 暴露 `window.__setCutaway(mode, value)` 供自動化驗證與截圖。
- **新增 3D 浮動標註（`CSS2DRenderer`）**：
  - 在 `canvas` 上方疊加一層 `CSS2DRenderer` DOM 層（容器 `pointer-events: none` 不阻擋拖曳旋轉，單一標籤 `pointer-events: auto` 可直接點擊選取裝備）。
  - 為 `SYSTEMS` 裝備建立精簡中文短標（依目前構型 `legacy`／`mlu` 與分類篩選自動顯隱；成對裝備只標一側或依視野決定避免重複擁擠）。
  - 標籤隨 `mover.node` 位移即時同步（組合態、全體分解、單獨展開皆對位）。
  - 新增「**標籤**」切換按鈕（預設關閉），並暴露 `window.__setLabels(on)` 供自動化驗證與截圖。
- **UI 與版面整合（`kangding_v2.html`）**：
  - 維持手機直屏 (`390×844`) 與橫屏 (`844×390`) **零溢出、不遮蔽艦體**；標題與 `<title>` 同步為 **`康定級飛彈巡防艦 V2.7｜剖面與標註互動解剖圖`**。
- **自動化驗證與新截圖（`verify_kangding_v2.mjs`）**：
  - 新增真實點擊測試：`縱剖` 切換與滑桿調整、`標籤` 開啟與點擊、MLU 構型下標籤自動同步（顯示華陽 VLS／Artisan 3D、隱藏海欉樹／Triton-G）。
  - 新增截圖：`kangding_v2_cutaway.png`（縱剖切開船殼露出 `CODAD 柴油主機群`）與 `kangding_v2_labels.png`（3D 浮動標註開啟全景）。

## 影響範圍

| 檔案 | 動作 | 說明 |
|------|------|------|
| `docker-3d-lab/workspace/src/kangding_v2.js` | 修改 | 加入 `localClippingEnabled` 剖面切片、`CSS2DRenderer` 3D 標註與除錯 API |
| `docker-3d-lab/workspace/kangding_v2.html` | 修改 | 新增剖面切換（關閉／縱剖／橫剖＋滑桿）、標籤開關樣式，並更新標題為 V2.7 |
| `docker-3d-lab/workspace/scripts/verify_kangding_v2.mjs` | 修改 | 新增剖面與標籤互動驗證、產出 `kangding_v2_cutaway.png` 與 `kangding_v2_labels.png` |
| `docker-3d-lab/workspace/kangding_v2_*.png` | 更新 | 新增剖面與標註兩張截圖供視覺檢驗 |
