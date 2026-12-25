## 為什麼做

依使用者確認的 **`A → B → C`** 三階段演進路線，階段 A（V2.2 單件獨立展開）與階段 B（V2.3 23 部件深度裝備＋4 大主角二次內部拆解）均已歸檔。本輪進入壓軸的 **階段 C（V2.4）**，讓這艘康定級飛彈巡防艦 3D 圖鑑能夠**一鍵切換「原裝構型 ⇄ 戰鬥系統性能提升構型（MLU）」**，把台灣海軍近年最受關注的戰系性能提升差異直接立體呈現。

> 史實依據：前桅 `DRBV-26D 木星二型` 長程對空搜索雷達於戰系性能提升後**保留裝回前桅**；主要外觀變化在於拆除 B 砲位海欉樹改裝 **華陽垂直發射系統（8 聯裝／32 枚海劍二）**，以及後桅 Triton-G 改換 **BAE Systems Type 997 Artisan 3D 雷達**（搭配 CAPTAS-1 拖曳陣列聲納與 Safran PASEO NS 光電追蹤系統）。

- 需求分類：新功能（構型切換）
- 執行工具：Claude Code CLI（Opus 5.6）或本機直接實作 ＋ `docker-3d-lab`

## 要改什麼

- **擴充 `build_kangding_v2.py`（新增 2 個性能提升構型專用節點，獨立保留原裝節點供切換）**：
  - `HuaYangVLS`：位於 B 砲位，8 聯裝（2×4 格蓋板）**華陽垂直發射系統**外框與發射井蓋細節（可另附「開蓋示意」或乾淨低可視度甲板整合）。
  - `AftMastArtisan`：位於後桅頂端，**BAE Systems Type 997 Artisan 3D 相位陣列雷達**（具代表性的厚實平板／梯形陣列面與旋轉基座），替換原裝 Triton-G。
  - 重新匯出 `public/kangding_v2.glb`（原裝 23 個節點全數保留，加上 `HuaYangVLS`、`AftMastArtisan` 共 25 個頂級節點）。
- **升級 `src/kangding_v2.js` 與 `kangding_v2.html`**：
  - 在控制列新增 **構型切換分段按鈕**：**`原裝構型`** / **`戰系性能提升`**（預設為 `原裝構型`）。
  - 切換至 **`戰系性能提升`** 時：
    - 隱藏 `AirDefenseLauncher`（海欉樹），顯示 `HuaYangVLS`（華陽垂直發射系統）。
    - 隱藏 `AftMastAndSearchRadar`（Triton-G），顯示 `AftMastArtisan`（Artisan 3D 雷達）。
    - 同步更新 `TowedArraySonar` 與 `FireControlAndEO` 的說明卡文字（標註已升級為 **CAPTAS-1** 與 **Safran PASEO NS**），前桅 `DRBV-26D` 維持顯示並標記保留。
    - 維持所有 V2.2／V2.3 互動（單獨展開、拆解內部、全體分解零重疊、分類篩選、手機直／橫屏）。
  - 暴露 `window.__setVariant('legacy' | 'mlu')` 方便自動化驗證。
  - 畫面標題更新為 **`康定級飛彈巡防艦 V2.4｜雙構型互動解剖圖`**。
- **升級 `verify_kangding_v2.mjs`**：
  - 新增真實點擊切換 **`戰系性能提升`** 按鈕驗證（確認 `HuaYangVLS`／`AftMastArtisan` 顯示、`AirDefenseLauncher`／`AftMastAndSearchRadar` 隱藏）。
  - 新增截圖 **`/workspace/kangding_v2_mlu.png`**（展示戰系性能提升構型斜視全景）。
  - 確認兩種構型在 100% 全體分解時皆 **`EXPLODED_OVERLAPS: 0`**。

## 影響範圍

| 檔案 | 動作 | 說明 |
|------|------|------|
| `docker-3d-lab/workspace/scripts/build_kangding_v2.py` | 修改 | 新增 `HuaYangVLS` 與 `AftMastArtisan` 兩個頂級節點 |
| `docker-3d-lab/workspace/public/kangding_v2.glb` | 更新 | 重新由 Blender 4.3.2 headless 匯出（25 個頂級節點） |
| `docker-3d-lab/workspace/src/kangding_v2.js` | 修改 | 加入 `variant`（`legacy` / `mlu`）切換狀態機與動態說明卡文字 |
| `docker-3d-lab/workspace/kangding_v2.html` | 修改 | 新增構型切換按鈕與更新 V2.4 標題 |
| `docker-3d-lab/workspace/scripts/verify_kangding_v2.mjs` | 修改 | 驗證雙構型切換、雙構型零重疊並產出 `kangding_v2_mlu.png` |
| `README.md` / `docker-3d-lab-guide.html` | 修改 | 同步 V2.4 雙構型功能、最新數據與全部已歸檔紀錄 |
