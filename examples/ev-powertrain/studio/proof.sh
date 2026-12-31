#!/bin/bash
set -euo pipefail
files=()
for t in "$@"; do
 ffmpeg -nostdin -v error -y -i out/k$t.png -filter_threads 1 -vf "setpts=PTS+$t/TB,ass=out/overlay.ass" -frames:v 1 -q:v 2 out/proof$t.jpg
 files+=(out/proof$t.jpg)
done
montage "${files[@]}" -tile 4x -geometry 360x640+1+1 out/keyframes.jpg
