## 為什麼做

依使用者確認的 **`A → B → C`** 三階段演進路線，階段 A（V2.2 單件獨立展開與真實互動驗證）已歸檔完成。本輪進入 **階段 B（V2.3）**，解決「想看更多真實裝備」與「想對單一裝備再拆得更細」兩大需求：

1. **補齊艦內心臟與獨立偵蒐／電戰裝備**：公開資料顯示康定級**無燃氣渦輪**，採 4 具柴油主機（CODAD）；且艦艉拖曳陣列聲納、射控雷達、光電追蹤儀、電子戰系統與衛星通訊罩都極具教學價值，過去卻未做出或黏在主桅裡。
2. **實現「再拆一次內部構造（Sub-Explode）」**：在 V2.2「單獨展開」的基礎上，為 **4 個最具代表性的主角裝備** 加入內部子零件，使用者點選單獨展開後可再按下 **「拆解內部」** 一層層看清楚內部機構。
3. **順手修復 V2.2 小問題**：替 `MainDeck` 加入聚焦專用向上位移，避免單獨展開時沉進淡化船殼內。

> 本輪維持 **經典原裝構型（PFG-1202 康定軍艦）** 為主，並預留節點介面給 **階段 C（V2.4）** 做「原裝 ⇄ 戰鬥系統性能提升構型（華陽 VLS／Artisan 3D 雷達）」一鍵切換。

- 需求分類：新功能（裝備擴充＋二次內部拆解）
- 執行工具：Claude Code CLI（Opus 5.6）＋ `docker-3d-lab`

## 要改什麼

- **擴充 `build_kangding_v2.py`，由 18 個頂級節點擴充為 23 個獨立頂級節點**（維持原 18 個核心概念相容，並將新裝備獨立命名匯出至 `public/kangding_v2.glb`）：
  - **新增 5 個獨立頂級節點**：
    1. `DieselEnginesCODAD`：船殼內 4 具 **SEMT Pielstick 12 PA6 280 STC 柴油主機**＋減速齒輪箱＋連接雙軸之主傳動示意（無燃氣渦輪）
    2. `TowedArraySonar`：艦艉 **拖曳陣列聲納** 捲盤與艉門艙位（原裝 ATAS／備註性能提升後改裝 CAPTAS-1）
    3. `BowSonarDome`：獨立出來的 **TSM-2633 Spherion-10B 艦艏球型聲納**（從 `SonarAndUnderhull` 分離，保留減搖鰭與舭龍骨在 `HullUnderStructure` 或既有節點）
    4. `FireControlAndEO`：獨立出來的 **Thales Castor-2C 射控雷達 × 2** 與 **光電追蹤儀**（原裝 Najir Mk 2／備註性能提升後改裝 Safran PASEO NS）
    5. `EWSysAndSatcom`：獨立出來的 **CS/SLQ-6 電子戰系統天線** 與 **白色衛星通訊罩（Satcom）**
- **為 4 大主角裝備加入子節點，支援「二次內部拆解（Sub-Explode）」**：
  1. **76 公厘快砲 (`MainGun76mm`)**：`Shield`（匿蹤砲盾上掀）、`Barrel`（76 mm 砲管前移）、`Mount`（旋轉砲座與簡易供彈機構）
  2. **Mk 15 方陣快砲 (`CIWSPhalanx`)**：`Radome`（白色圓筒罩上掀）、`Tracker`（追蹤天線）、`Gun`（六管 20 公厘機砲前移）、`Base`（砲座）
  3. **雄風二型攻船飛彈 (`AntiShipMissiles`)**：`Cover`（防爆蓋掀開）、`Missile`（飛彈彈體往前滑出示意）、`Box`（四聯裝發射箱體）
  4. **S-70C(M) 反潛直升機 (`HelicopterS70C`)**：`MainRotor`（主旋翼上移）、`TailRotor`（尾旋翼後側移）、`Skids`（起落架下移）、`Fuselage`（機身主體）
- **升級 `src/kangding_v2.js` 與 `kangding_v2.html`**：
  - 說明卡在支援二次拆解的 4 個裝備處，於「單獨展開」後顯示 **「拆解內部／收合內部」** 按鈕（滑順動畫＋子零件獨立引導虛線＋自動微調特寫距離）。
  - 修正 `MainDeck` 單獨展開專用位移為向上 `+1.15`，不再沉入船殼。
  - 更新所有新增節點與子零件的台灣海軍正式用語說明（同步 `GLOSSARY.md`）。
  - 畫面標題更新為 **`康定級飛彈巡防艦 V2.3｜23 部件互動解剖圖`**。
- **升級 `verify_kangding_v2.mjs`**：
  - 驗證 23 個頂級節點皆存在（`KANGDING_V2_NODES(23/23)`）。
  - 新增真實點擊測試：**單獨展開 `CIWSPhalanx` → 再按「拆解內部」**，截圖存為 `/workspace/kangding_v2_subexplode.png`；以及單獨展開 `DieselEnginesCODAD` 截圖 `/workspace/kangding_v2_engines.png`。

## 影響範圍

| 檔案 | 動作 | 說明 |
|------|------|------|
| `docker-3d-lab/workspace/scripts/build_kangding_v2.py` | 修改 | 新增 5 個頂級裝備節點＋4 大裝備二次拆解子節點 |
| `docker-3d-lab/workspace/public/kangding_v2.glb` | 更新 | 重新由 Blender 4.3.2 headless 匯出（23 個頂級節點） |
| `docker-3d-lab/workspace/src/kangding_v2.js` | 修改 | 支援 23 節點資料、二次內部拆解狀態機、子零件虛線、`MainDeck` 聚焦位移修正 |
| `docker-3d-lab/workspace/kangding_v2.html` | 修改 | 更新 V2.3 標題、說明卡新增「拆解內部／收合內部」按鈕 |
| `docker-3d-lab/workspace/scripts/verify_kangding_v2.mjs` | 修改 | 驗證 23 節點、二次內部拆解互動、新增 `subexplode` 與 `engines` 截圖 |
| `GLOSSARY.md` | 修改 | 補齊 CODAD 柴油主機、CAPTAS-1／ATAS 拖曳聲納、Castor-2C、PASEO NS、CS/SLQ-6 正式用語 |
| `README.md` / `docker-3d-lab-guide.html` | 修改 | 同步 V2.3 節點數、新截圖與指令 |
