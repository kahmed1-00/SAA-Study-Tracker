#!/usr/bin/env bash
# Builds demo/demo.mp4 from scratch: records the real app with Playwright,
# draws the title and end cards, burns in the captions, adds an AI voiceover,
# then checks the length.
# Needs: node with Playwright (and Chromium), python3, ffmpeg with libass.
# Run from anywhere: bash demo/build.sh
set -euo pipefail
DEMO="$(cd "$(dirname "$0")" && pwd)"
REPO="$(dirname "$DEMO")"
export WORK="$DEMO/work/"
mkdir -p "$WORK"
cd "$WORK"

# Local copies of the app's Google Fonts, so the recording looks right offline
[ -d node_modules/@fontsource/pirata-one ] || npm i --silent @fontsource/pirata-one @fontsource/im-fell-english @fontsource/inter

# Serve the app from the repo root
python3 -m http.server 8765 --directory "$REPO" >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null' EXIT
sleep 1

# 1. Record the walkthrough (writes work/rec/*.webm)
rm -rf rec
NODE_PATH="${NODE_PATH:-$(npm root -g)}" node "$DEMO/record.js"
REC=$(ls rec/*.webm)

# Captions timed to this recording's scene marks
RECLEN=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$REC")
python3 "$DEMO/captions.py" marks.json "$RECLEN" "$DEMO/captions.srt"

# 2. Title and end cards (work/title.png, work/end.png)
NODE_PATH="${NODE_PATH:-$(npm root -g)}" node "$DEMO/cards.js"

# 3. Title card (5 s) + recording + end card (6 s), captions burned in
ffmpeg -v error -y \
  -framerate 30 -i title.png -ss 1.2 -i "$REC" -framerate 30 -i end.png -filter_complex \
"[0]format=yuv420p,loop=-1:1,trim=duration=5,setpts=PTS-STARTPTS,fade=in:d=0.6,fade=out:st=4.5:d=0.5[a];\
[1]fps=30,scale=1280:720,format=yuv420p,setpts=PTS-STARTPTS,fade=in:d=0.4[b];\
[2]format=yuv420p,loop=-1:1,trim=duration=6,setpts=PTS-STARTPTS,fade=in:d=0.6,fade=out:st=5.3:d=0.7[c];\
[a][b][c]concat=n=3:v=1:a=0,subtitles=$DEMO/captions.srt:force_style='FontName=Inter,FontSize=13,Bold=1,PrimaryColour=&H00FFFFFF,BackColour=&H33000000,BorderStyle=4,Outline=4,Shadow=0,MarginV=10,MarginL=24,MarginR=24'[v]" \
  -map "[v]" -c:v libx264 -crf 20 -preset veryfast -pix_fmt yuv420p -movflags +faststart demo_tmp.mp4
mv demo_tmp.mp4 "$DEMO/demo.mp4"

# 4. AI voiceover (open-source Kokoro model, voice am_michael) read from narrate.py
if [ ! -f kokoro-v1.0.onnx ]; then
  for f in kokoro-v1.0.onnx voices-v1.0.bin; do
    curl -sL -o "$f" "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f"
  done
fi
python3 -c "import kokoro_onnx, soundfile" 2>/dev/null || pip install -q kokoro-onnx soundfile
python3 "$DEMO/narrate.py" "$DEMO/captions.srt" kokoro-v1.0.onnx voices-v1.0.bin "$DEMO/demo.mp4" voiced.mp4
mv voiced.mp4 "$DEMO/demo.mp4"

# 5. The assignment requires 60-120 seconds
LEN=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$DEMO/demo.mp4")
echo "demo.mp4 is ${LEN} seconds"
python3 -c "import sys; d=float('$LEN'); sys.exit(0 if 60<=d<=120 else 'Length out of range: %.1f s' % d)"
