# 本專案的工作規則（所有 AI 工具共用）

適用 agy、Codex、Copilot、Claude Code。由來見 `BUILD_LOG.md` 第 4 節。

## 1. 位置與型號要查證

- 裝備的位置、數量、型號以 `POSITIONS.md` 為準，顯示文字以 `GLOSSARY.md` 為準。
- 表上沒有、或標「未查證」的，先上網查再做。查到就把來源補進 `POSITIONS.md`；查不到就標「示意，未查證」，不要編。
- 派工給其他 CLI 時要開網路搜尋：
  - `claude -p` 的 `--allowedTools` 要含 `WebSearch`。
  - `codex exec` 要確認該次執行能搜尋；不能就由派工的一方先查好，連同來源寫進 prompt。
- 派工 prompt 裡的位置要附來源。接手的 AI 發現 prompt 與 `POSITIONS.md` 不符，要停下來問，不可照做。
- 被派工的 AI 回報「未查證」時，派工的一方要查完或轉告使用者，不可略過。

## 2. 驗證通過才能說完成

- 改過程式或模型後，跑 `./docker-3d-lab/verify.sh`。
- 說「完成」「通過」「已修好」之前，跑 `./docker-3d-lab/verify.sh --check`，要看到 `VERIFIED` 且 exit 0，並把輸出貼進回報。
- 驗證還在背景跑，就說「驗證中」。失敗就說失敗，並貼出失敗的那幾行。
- 驗證失敗後又改了檔案，要重跑，不可沿用上一次的結果。
