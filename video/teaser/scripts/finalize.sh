#!/usr/bin/env bash
# Loudness pass on the Remotion render: -17 LUFS-I, true peak <= -1 dBTP, AAC 48 kHz.
# Video stream is copied untouched (H.264).
set -euo pipefail
cd "$(dirname "$0")/.."
IN=out/_raw.mp4
OUT=out/pluto-erp-system-coming-soon.mp4
M=$(ffmpeg -hide_banner -i "$IN" -af loudnorm=I=-17:TP=-1.5:LRA=11:print_format=json -f null - 2>&1 | sed -n '/^{/,/^}/p')
g() { echo "$M" | python3 -c "import json,sys;print(json.load(sys.stdin)['$1'])"; }
ffmpeg -y -hide_banner -loglevel error -i "$IN" -c:v copy \
  -af "loudnorm=I=-17:TP=-1.5:LRA=11:measured_I=$(g input_i):measured_TP=$(g input_tp):measured_LRA=$(g input_lra):measured_thresh=$(g input_thresh):offset=$(g target_offset):linear=true,aresample=48000" \
  -c:a aac -b:a 256k -ar 48000 -t 60 -shortest -movflags +faststart "$OUT"
echo "wrote $OUT"
ffmpeg -hide_banner -i "$OUT" -af ebur128=peak=true -f null - 2>&1 | grep -E "^\s+(I|Peak):"
