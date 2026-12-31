#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out
case "${1:-preview}" in
 preview) bash compile.sh; bash check.sh 2 30 46 60; node overlay.mjs; bash proof.sh 2 30 46 60;;
 render) bash compile.sh; date +%s > out/start; bash stages.sh | tee out/render.log; bash finish.sh | tee out/finish.log;;
 finish) bash finish.sh | tee out/finish.log;;
 *) echo "bash render.sh [preview|render|finish]"; exit 1;;
esac
