#!/bin/zsh
# Sets up speech-to-text on this Mac, about 1 GB, free, all inside tools/transcribe_mac (delete that folder to remove it).
set -e
T="$(cd "$(dirname "$0")/.." && pwd)/tools/transcribe_mac"
mkdir -p "$T"
python3 -m venv "$T/venv"
"$T/venv/bin/pip" -q install sherpa-onnx numpy
curl -L --fail -o "$T/m.tar.bz2" https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8.tar.bz2
tar xjf "$T/m.tar.bz2" -C "$T"
rm "$T/m.tar.bz2"
du -sh "$T"
echo "Speech-to-text is ready."
