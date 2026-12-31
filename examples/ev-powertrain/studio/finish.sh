#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
node overlay.mjs
{
  cat out/ranges
  echo '1380 1529'
} | sort -n | (
  pos=0
  while read -r n last; do
    [[ $pos == "$n" ]]
    actual=$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 "out/$n.mp4")
    [[ "$actual" == "$((last-n+1))" ]]
    printf "file '%s.mp4'\n" "$n"
    pos=$((last+1))
  done
  [[ "$pos" == 2250 ]]
) > out/parts.txt
echo "Encoding $(date -u +%T)"
ffmpeg -nostdin -y -hide_banner -loglevel error -nostats -progress out/encode.log -f concat -safe 0 -i out/parts.txt -an -filter_threads 2 -vf 'settb=1/30000,setpts=N*1000,ass=out/overlay.ass,format=yuv420p' -r 30 -colorspace bt709 -color_trc bt709 -color_primaries bt709 -c:v libx264 -threads 5 -preset veryfast -crf 15 -movflags +faststart -video_track_timescale 30000 out/EV-Studio.mp4
echo "Encoded $(date -u +%T)"
node verify.mjs
echo "Checked $(date -u +%T)"
