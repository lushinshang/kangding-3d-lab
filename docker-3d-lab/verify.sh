#!/bin/bash
# 跑完整驗證並記下結果；--check 只回報「目前的檔案是否已驗證通過」。
set -u
cd "$(dirname "$0")" || exit 1
STATE="workspace/.verify_status"
LOG="workspace/.verify.log"

fingerprint() {
  (cd workspace && find src scripts public ./*.html package.json package-lock.json vite.config.js -type f ! -name '.DS_Store' -print0 \
    | LC_ALL=C sort -z | xargs -0 shasum | shasum | cut -d' ' -f1)
}

if [ "${1:-}" = "--check" ]; then
  [ -f "${STATE}" ] || { echo "NOT_VERIFIED：還沒跑過驗證"; exit 1; }
  read -r RESULT MARK WHEN < "${STATE}"
  case "${RESULT}" in
    RUNNING) echo "NOT_VERIFIED：驗證還沒跑完，或中途被中斷（開始於 ${WHEN}）"; exit 1 ;;
    FAIL)    echo "NOT_VERIFIED：上次驗證失敗（${WHEN}），見 docker-3d-lab/${LOG}"; exit 1 ;;
    PASS)
      [ "${MARK}" = "$(fingerprint)" ] || { echo "NOT_VERIFIED：驗證通過後檔案又改過，要重跑"; exit 1; }
      echo "VERIFIED：目前的檔案已通過驗證（${WHEN}）"; exit 0 ;;
  esac
  echo "NOT_VERIFIED：狀態檔無法辨識"; exit 1
fi
[ $# -eq 0 ] || { echo "用法：$0 [--check]"; exit 2; }

MARK="$(fingerprint)"
echo "RUNNING ${MARK} $(date '+%F_%T')" > "${STATE}"
docker compose exec -T lab npm run verify:all 2>&1 | tee "${LOG}"
CODE=${PIPESTATUS[0]}
# 驗證途中檔案被改過，結果就不能算數
if [ "${CODE}" -eq 0 ] && [ "${MARK}" = "$(fingerprint)" ]; then RESULT=PASS; else RESULT=FAIL; fi
echo "${RESULT} ${MARK} $(date '+%F_%T')" > "${STATE}"
echo "VERIFY_RESULT=${RESULT}（exit ${CODE}）"
[ "${RESULT}" = PASS ]
