#!/usr/bin/env bash
# 把建置程式放回它們預期的絕對路徑。於 repo 根目錄執行：bash build/setup.sh
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

mkdir -p /home/claude/cute-law /home/claude/stitch/diffdata /home/claude/tvet
cp "$HERE"/cute-law/*            /home/claude/cute-law/
cp "$HERE"/stitch/*.py           /home/claude/stitch/
cp "$HERE"/stitch/*.json         /home/claude/stitch/
cp "$HERE"/stitch/diffdata/*     /home/claude/stitch/diffdata/
cp "$HERE"/tvet/tvet_data.json   /home/claude/tvet/

echo "已就位："
ls -1 /home/claude/cute-law /home/claude/stitch /home/claude/tvet | sed 's/^/  /'
echo
echo "接著依 build/REBUILD.md 第三節起操作。"
