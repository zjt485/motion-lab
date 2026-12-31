#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out
part(){
 local n=$1 stop=$2 path="out/$1"
 if [[ ! -e $path.mp4 ]];then
 ./film "$n" "$stop" 1080 2> "$path.log" | ffmpeg -nostdin -v error -y -f rawvideo -s 1080x1920 -r 30 -pix_fmt rgb24 -i - -an -filter_threads 1 -vf 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p' -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:v libx264 -threads 2 -preset veryfast -crf 14 -video_track_timescale 30000 "$path.temp.mp4"
 mv "$path.temp.mp4" "$path.mp4"
 fi
 echo "$(date -u +%T) $n..$stop $(stat -c %s "$path.mp4")"
}
export -f part
cat > out/ranges <<'RANGES'
0 149
150 299
300 449
450 599
600 749
750 899
900 1049
1050 1109
1110 1244
1245 1379
1530 1628
1629 1709
1710 1809
1810 1898
1899 1985
1986 2060
2061 2159
2160 2249
RANGES
echo "$(date -u +%T) start"
if [[ -f Motor-Macro.mp4 && ${REBUILD_MACRO:-0} == 0 ]]; then
  cp Motor-Macro.mp4 out/1380.mp4
else
  if [[ ${REBUILD_MACRO:-0} == 1 ]]; then rm -f out/1380.mp4; fi
  part 1380 1529
fi
xargs -n2 -P "${JOBS:-4}" bash -ec 'set -o pipefail; part "$1" "$2"' _ < out/ranges
echo "$(date -u +%T) end"
