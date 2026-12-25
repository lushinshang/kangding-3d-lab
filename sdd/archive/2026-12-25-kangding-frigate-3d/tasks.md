## 任務清單

- [x] 確認本機 Claude Code CLI 支援的 Opus 5.6 模型名稱參數與 `docker-3d-lab` 容器為運行狀態
- [x] 由 Claude Code（Opus 5.6）撰寫 `workspace/scripts/build_kangding.py`，建立康定級 9 個獨立命名子系統並保持清楚比例與匿蹤傾斜外觀
- [x] 在容器內執行 headless Blender 匯出 `workspace/public/kangding.glb`，並檢查檔案大小與節點清單
- [x] 由 Claude Code（Opus 5.6）撰寫 `workspace/kangding.html` 與 `workspace/src/kangding.js`（整體檢視、0%–100% 分解滑桿、一鍵分解按鈕、視角預設、點擊部件繁中說明卡）
- [x] 更新 `workspace/vite.config.js` 與 `workspace/package.json`（保留既有 `index.html` 與 `test.glb`）
- [x] 由 Claude Code（Opus 5.6）撰寫 `workspace/scripts/verify_kangding.mjs`，分別截取「組合態」與「分解態」PNG 截圖
- [x] 檢視兩張截圖與 `console error`／`WebGL2`／像素統計；若出現穿模、文字遮擋或角度不佳，交由 Claude Code 迭代修正並重驗
- [x] 更新根目錄 `README.md` 補充 `http://localhost:5173/kangding.html` 入口與指令

## 驗收條件

- 情境：當在容器內執行 `npm run make:kangding`，就在 `public/kangding.glb` 產出有效的 `.glb` 檔案，且內含 9 個可獨立操控的命名子系統節點
- 情境：當從 Mac 本機瀏覽器開啟 `http://localhost:5173/kangding.html`，就看到具匿蹤傾斜船殼、艦橋、主砲、飛彈區、桅桿與直昇機庫特徵的康定級巡防艦，且既有 `http://localhost:5173/` 仍正常運作
- 情境：當拖曳「分解圖」滑桿至 100% 或點擊「一鍵分解」，就看到 9 個子系統沿預設方向平滑展開且彼此不互相重疊、畫面清楚可辨
- 情境：當點擊模型上任一部件，就高亮該部件並顯示繁體中文名稱與外觀機能說明
- 情境：當執行 `npm run verify:kangding`，就產出「組合態」與「分解態」兩張 PNG 截圖，且 `WebGL2` 可用、`console error` 為 0、兩張畫面皆非純黑或單色
