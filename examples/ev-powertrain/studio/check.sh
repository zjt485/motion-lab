#!/bin/bash
set -euo pipefail
mkdir -p out
for t in "$@"; do
 n=$((t*30)); ./film $n $n 1080 | ffmpeg -loglevel error -y -f rawvideo -s 1080x1920 -r 30 -pix_fmt rgb24 -i - -frames:v 1 "out/k$t.png"
done
montage $(for t in "$@"; do echo out/k$t.png; done) -tile 4x -geometry 322x572+1+1 out/raw-keyframes.jpg
