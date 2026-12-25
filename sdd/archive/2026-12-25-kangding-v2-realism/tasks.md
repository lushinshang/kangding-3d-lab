## 任務清單

- [x] 由 Claude Code（Opus 5.6）撰寫 `workspace/scripts/build_kangding_v2.py`，實作對照真實康定級配置的 18 個獨立命名子系統（含水下聲納、雙軸螺旋槳、兩舷 40mm 副砲、內藏魚雷管、干擾彈、RHIB 救生艇與 S-70C 直升機）
- [x] 容器內執行 `make:kangding:v2` 匯出 `public/kangding_v2.glb`，核對 18 個頂級節點名稱完整無遺漏
- [x] 由 Claude Code（Opus 5.6）撰寫 `workspace/kangding_v2.html` 與 `workspace/src/kangding_v2.js`（程序化鋼板／甲板貼圖、動態海面 Shader、PMREM 環境反射、軟陰影、18 部件分解與分層篩選 UI）
- [x] 更新 `workspace/vite.config.js` 與 `workspace/package.json`（保留 V1 `kangding.html` 與 `index.html` 不動）
- [x] 由 Claude Code（Opus 5.6）撰寫 `workspace/scripts/verify_kangding_v2.mjs`，截取「組合態」、「分解態」與「側視／航空」三張截圖並檢查 `EXPLODED_OVERLAPS`
- [x] 檢視 V2 三張截圖並與 V1 `kangding_assembled.png` 比對寫實感與部件清晰度；若有明顯穿模、貼圖異常或重疊則迭代修正
- [x] 更新根目錄 `README.md` 補充 V2 入口 `http://localhost:5173/kangding_v2.html`

## 驗收條件

- 情境：當在容器內執行 `npm run make:kangding:v2`，就在 `public/kangding_v2.glb` 產出有效檔案且內含 18 個獨立命名子系統節點
- 情境：當開啟 `http://localhost:5173/kangding_v2.html`，就看到具鋼板微紋理、軟陰影、動態海面波浪、S-70C 直升機、兩舷 40mm 副砲與水下聲納／螺旋槳的康定級模型，且既有 V1 `kangding.html` 仍正常運作
- 情境：當拉動分解滑桿至 100%，就看到 18 個子系統（含內藏式魚雷管與救生艇）沿明確向量展開且 `EXPLODED_OVERLAPS` 為 0，引導虛線清楚連回原位
- 情境：當點擊分層篩選按鈕（全部／武裝系統／船電桅桿／水下與航空／艦體結構）或點擊任一部件，就能正確高亮並顯示對應繁體中文名稱與機能說明
- 情境：當執行 `npm run verify:kangding:v2`，就通過 WebGL2 檢查、`console error` 為 0、像素統計非純黑／單色，並成功產出三張 PNG 截圖
