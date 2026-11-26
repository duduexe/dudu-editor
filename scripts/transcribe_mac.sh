#!/bin/zsh
# Transcribes one video or sound on this Mac, free, with word timings (set up with scripts/setup_transcribe_mac.sh).
# Usage: scripts/transcribe_mac.sh <video or sound file> <out_captions.json>
set -e
R="$(cd "$(dirname "$0")/.." && pwd)"
T="$R/tools/transcribe_mac"
W="$(mktemp -t dudu_audio).wav"
ffmpeg -y -v error -i "$1" -vn -ac 1 -ar 16000 -c:a pcm_s16le "$W"
"$T/venv/bin/python" -I "$R/scripts/transcribe_cloud.py" "$T/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8" "$W" "$2"
rm -f "$W"
