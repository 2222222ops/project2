#!/usr/bin/env bash
# 导出提交记录到仓库根目录的 git.log
# 用法：bash tools/export-gitlog.sh
# 每次做完提交后重跑一次，覆盖旧的 git.log 即可

set -e
cd "$(dirname "$0")/.."

BRANCH=$(git rev-parse --abbrev-ref HEAD)
TOTAL=$(git rev-list --count HEAD)
OUT="git.log"

{
  echo "=============================================================="
  echo " 拾遗 · 八种非遗玩法  提交记录"
  echo "=============================================================="
  echo " 仓库分支：$BRANCH"
  echo " 提交总数：$TOTAL"
  echo " 导出时间：$(date '+%Y-%m-%d %H:%M:%S')"
  echo " 说明：本文件由 tools/export-gitlog.sh 生成，"
  echo "       记录的是导出那一刻之前的所有提交。"
  echo "=============================================================="
  echo

  # 倒序：最新在上，方便老师一眼看到进度
  git log --date=format:'%Y-%m-%d %H:%M:%S' --pretty=format:'--------------------------------------------------------------
commit %H
作者：%an <%ae>
时间：%ad
标题：%s%n%n%b' | sed '/^$/N;/^\n$/D'

  echo
  echo "--------------------------------------------------------------"
  echo " 共 $TOTAL 次提交"
  echo "--------------------------------------------------------------"
} > "$OUT"

echo "已生成 $OUT（$TOTAL 次提交）"
