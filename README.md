# 1151225_try3D｜全 AI 協作 3D 實驗室

> **已搬家**：康定級 3D 展示搬到 [lushinshang/equipment-gallery](https://github.com/lushinshang/equipment-gallery/tree/main/kangding)，之後只更新那裡。這個 repo 保留影片筆記、規格紀錄與修改歷史，舊網址會自動轉到新頁面。

這個資料夾記錄了從觀看 YouTube 影片《Claude Opus 5.6＋three.js：不用 Blender 就能做 3D？實測＋用法全拆解》，到實際建置並驗證 **原生 arm64 Docker 3D 環境（Node.js 22 + Blender 4.3.2 headless + three.js + Vite + Playwright SwiftShader）** 的完整過程與成果。

## 目錄索引

| 路徑 | 說明 |
| --- | --- |
| [`KANGDING_GUIDE.md`](./KANGDING_GUIDE.md) | **康定級飛彈巡防艦 V3.3 完整操作與技術說明文件**（按鈕、21 項裝備拆解表、架構圖、數據、截圖索引、排錯） |
| [`GLOSSARY.md`](./GLOSSARY.md) | **專案術語正規化對照表（SSOT）**，依國防部／軍聞社公開用語統一軍艦與技術名詞 |
| [`POSITIONS.md`](./POSITIONS.md) | **裝備位置查證表**，附來源；V3.3 已依此修正 7 項位置 |
| [`BUILD_LOG.md`](./BUILD_LOG.md) | **開發 session 紀錄**：agy、Claude Code 等 session 清冊、版本時間線、返工原因 |
| [`BUILD_PROMPTS.md`](./BUILD_PROMPTS.md) | **從 0 到 V3.3 的建基規劃圖與 11 階段提示詞**（重建版，尚未從 0 實跑） |
| [`AGENTS.md`](./AGENTS.md) | **AI 工具共用規則**：位置要查證、驗證通過才能說完成（`CLAUDE.md` 為其連結） |
| [`3d-threejs-claude-notes.html`](./3d-threejs-claude-notes.html) | 影音精讀筆記（含 12 張原片關鍵截圖、三模型實測對照與可複製 Prompt） |
| [`docker-3d-lab-guide.html`](./docker-3d-lab-guide.html) | **環境介紹與使用方式 HTML**（視覺化工作流、一鍵複製指令、實測截圖與排錯） |
| [`docker-3d-lab/`](./docker-3d-lab/) | 可直接啟動的 Docker 3D 開發與自動截圖自檢環境 |
| [`images/`](./images/) | 供影音精讀筆記使用的 12 張關鍵畫面截圖 |
| [`sdd/archive/`](./sdd/archive/) | 已歸檔的 16 份 SDD 紀錄：`docker-3d-lab`、`kangding-frigate-3d`、`kangding-v2-realism`、`kangding-v2-1-fixes`、`kangding-v2-2-focus-explode`、`kangding-v2-3-deep-equipment`、`kangding-v2-4-mlu-toggle`、`kangding-v2-5-surface-realism`、`kangding-v2-6-perf-bvh`、`kangding-v2-7-cutaway-labels`、`kangding-v2-8-sea-motion`、`kangding-v2-9-hygiene-docs`、`kangding-v3-0-strait-godseye`、`kangding-v3-1-animations`、`kangding-v3-2-full-teardown`、`kangding-v3-3-verified-positions` |
| `*.zh-TW.srt` | 原影片的繁中字幕檔（影片檔不在 repo 內） |

## 3D 展示入口

**線上版（GitHub Pages，免安裝）**：

- 康定級 V3.3 展示：<https://lushinshang.github.io/kangding-3d-lab/kangding_v2.html>
- 康定級 V1（9 部件對照組）：<https://lushinshang.github.io/kangding-3d-lab/kangding.html>
- 最小測試場景（`test.glb`）：<https://lushinshang.github.io/kangding-3d-lab/>
- 環境介紹與使用方式：<https://lushinshang.github.io/kangding-3d-lab/guide.html>
- 裝備分解圖首頁（康定級與其他裝備，另一個 repo）：<https://lushinshang.github.io/equipment-gallery/>

推送到 `main` 後由 GitHub Actions 自動部署。

**本機版**：

啟動容器後，Mac 本機瀏覽器可直接開啟**三個**獨立頁面：

- **康定級飛彈巡防艦 V3.3 全裝備拆解展示（25 節點／21 項裝備可拆解／雙構型／台灣海峽 God's Eye／全套動畫）**：`http://localhost:5173/kangding_v2.html`
  - 完整功能操作與技術細節請直接參閱 [`KANGDING_GUIDE.md`](./KANGDING_GUIDE.md)。
  - **核心亮點**：**裝備位置依公開資料查證（[`POSITIONS.md`](./POSITIONS.md)）**、**21 項裝備可再拆解內部並標出零件中文名稱**、原裝／戰系性能提升雙構型切換、戶外海空 PMREM＋`normalMap` 仿真渲染、Meshopt **`1.35 MB`**＋`three-mesh-bvh` 射線加速、選擇性縱／橫剖面切片、`CSS2DRenderer` 3D 浮動標註、**台灣海峽 God's Eye 動態航行**、**雙雷達／雙軸螺旋槳／76＆方陣快砲警戒擺動／S-70C 垂直起降盤旋／一鍵 6 分鏡自動巡禮**。
  - 完整互動驗證：`docker compose exec lab npm run verify:kangding:v2`（**40/40 互動測試**，輸出 **15 張截圖與 21 張拆解圖**）
- **康定級飛彈巡防艦 V1（9 部件對照組）**：`http://localhost:5173/kangding.html`
  - 由 Claude Code（Opus 5.6）以 Blender 4.3.2 headless 建立 9 個獨立命名子系統（`Hull`、`MainDeck`、`Superstructure`、`MastsAndRadar`、`Funnel`、`MainGun`、`MissileSystems`、`HangarAndHelideck`、`CIWS`），支援 0%–100% 分解滑桿、一鍵分解／復原、引導虛線、點擊部件繁中說明卡與 5 種視角預設。
  - 產生模型：`docker compose exec lab npm run make:kangding`
  - 雙態截圖驗證：`docker compose exec lab npm run verify:kangding`（輸出 `kangding_assembled.png` 與 `kangding_exploded.png`）
- **最小測試場景（`test.glb`）**：`http://localhost:5173/`

## 環境規格（已實測驗證）

- **主機環境**：macOS（Apple Silicon `aarch64` 原生 Linux 容器）
- **Docker**：Server `29.10.2` / Compose `v5.8.1`
- **基底映像**：`node:22-trixie-slim`（避開 Bookworm 過舊的 Blender 3.4.1）
- **Node.js**：`v22.24.0`
- **Blender（headless）**：`4.3.2`（含 `python3-numpy`，支援 glTF 2.0 `.glb` 匯出）
- **前端工具**：`three` (`^0.172.0`)、`vite` (`^6.0.0`)
- **自動截圖自檢**：`playwright` (`^1.50.0`) + Chromium（SwiftShader WebGL2 軟體渲染）

## 快速開始

```bash
cd docker-3d-lab  # 從 repo 根目錄執行

# 1. 啟動容器與 Vite 開發伺服器
docker compose up -d

# 2. 用 headless Blender 匯出測試模型 (.glb)
docker compose exec lab npm run make:glb

# 3. 執行 Playwright + SwiftShader 自動截圖自檢
docker compose exec lab npm run verify
```

啟動後，用 **Mac 本機瀏覽器**開啟：

```text
http://localhost:5173
```

（容器只綁定 `127.0.0.1:5173:5173`，並直接吃到 Mac 本機 GPU 硬體加速。）

## 工作流程（全靠 AI，不手動建模）

```mermaid
flowchart TD
    A["1. 下需求給 AI Agent<br/>（Claude Code / Codex / Gemini）"] --> B{"需要精細零件或真人模型？"}
    B -- 是 --> C["AI 寫 Blender Python 腳本<br/>容器內 headless 匯出 .glb"]
    B -- 否 --> D["AI 直接寫 three.js 幾何與材質"]
    C --> D
    D --> E["容器內 Vite 即時預覽<br/>Mac 瀏覽器開 localhost:5173"]
    E --> F["容器內 Playwright + SwiftShader<br/>截圖並檢查 WebGL2／console error"]
    F -- 有問題 --> A
    F -- 通過 --> G["用第二句話精準微調<br/>（顏色、燈光、鏡頭）"]
```

## 常用指令與排錯

- **停止容器**（保留本機檔案與 `node_modules` volume）：
  ```bash
  docker compose down
  ```
- **檢查版本**：
  ```bash
  docker compose exec lab node -v
  docker compose exec lab blender --version | head -n 3
  ```
- **為什麼本機 `docker-3d-lab/workspace/node_modules/` 是空的？**
  刻意設計。`docker-compose.yml` 使用 named volume（`docker-3d-lab_node_modules_data`）掛載 `/workspace/node_modules`，避免 Linux 與 macOS 套件二進位衝突，並防止本機目錄覆蓋容器依賴。
- **Blender log 出現 `Draco mesh compression is not available` 怎麼辦？**
  可忽略。Debian 套件預設未編入可選的 Draco 壓縮函式庫，標準未壓縮 `.glb` 匯出完全正常（實測 0.04 秒完成匯出）。
- **如何讓 AI 自己檢查畫面？**
  在給 AI 的 Prompt 結尾加上：「`做完自己跑 npm run verify 截圖檢查 verify_screenshot.png，確認 WebGL2 可用且無 console error，修好再告訴我`」。

## 實測驗證紀錄

- **基礎環境（`test.glb`）**：`INDEX_HTTP=200` / `GLB_HTTP=200`（`189,368 bytes`）、`CONSOLE_ERRORS: 0`、截圖 [`verify_screenshot.png`](./docker-3d-lab/workspace/verify_screenshot.png)
- **康定級 V3.3（`kangding_v2.glb`）**：Meshopt **`1.35 MB`**（原 `6.78 MB`）、`KANGDING_V2_NODES(25/25)`、`EXPLODED_UNITS: 32`、`EXPLODED_OVERLAPS: 0`（雙構型皆為 0）、`INTERACTIONS(40/40)`、`TEARDOWN(21/21)`、`POSITIONS(9/9)`、`glbLoadMs: 31 ms`、`bvhEnabled: true`、`singlePickMs: 0.18 ms`、`DECOY_STBD_VISIBILITY_MESH: 1.00`、`CONSOLE_ERRORS: 0`、`NETWORK_ERRORS: 0`
- **底層渲染器**：`UNMASKED_RENDERER: ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))`
- **版面檢核**：`LAYOUT_STERN: covered=[]`、`STERN_WAKE_UNDER_CONTROLS: 0`、`LAYOUT_LANDSCAPE: covered=[], widthRatio 0.59`、直屏 3 種狀態皆 `covered=[]`
- **拆解圖（21 張）**：[`teardown/`](./docker-3d-lab/workspace/teardown/)
- **截圖成果（15 張）**：[`assembled`](./docker-3d-lab/workspace/kangding_v2_assembled.png)、[`mlu`](./docker-3d-lab/workspace/kangding_v2_mlu.png)、[`exploded`](./docker-3d-lab/workspace/kangding_v2_exploded.png)、[`stern`](./docker-3d-lab/workspace/kangding_v2_stern.png)、[`landscape`](./docker-3d-lab/workspace/kangding_v2_landscape.png)、[`focus`](./docker-3d-lab/workspace/kangding_v2_focus.png)、[`subexplode`](./docker-3d-lab/workspace/kangding_v2_subexplode.png)、[`engines`](./docker-3d-lab/workspace/kangding_v2_engines.png)、[`detail`](./docker-3d-lab/workspace/kangding_v2_detail.png)、[`waterline`](./docker-3d-lab/workspace/kangding_v2_waterline.png)、[`cutaway`](./docker-3d-lab/workspace/kangding_v2_cutaway.png)、[`labels`](./docker-3d-lab/workspace/kangding_v2_labels.png)、[`strait`](./docker-3d-lab/workspace/kangding_v2_strait.png)、[`godseye`](./docker-3d-lab/workspace/kangding_v2_godseye.png)、[`heli_flight`](./docker-3d-lab/workspace/kangding_v2_heli_flight.png)
