"""Adds an AI voiceover to demo.mp4 with the open-source Kokoro text-to-speech model.
Each spoken line is a shorter version of a caption and starts with that caption.
Usage: python3 narrate.py CAPTIONS_SRT MODEL_ONNX VOICES_BIN VIDEO_IN VIDEO_OUT"""
import re, subprocess, sys
import numpy as np, soundfile as sf
from kokoro_onnx import Kokoro

VOICE, SPEED, SR = "am_michael", 0.95, 24000
TITLE_LINE = "S.A.A. Study Tracker. My Moonshot, by Khalil Ahmednoor."
END_LINE = "It's live on GitHub Pages. Fair winds, sailor."
# One spoken line per caption in captions.srt, in order
SPOKEN = [
    "A study app for the AWS Solutions Architect Associate exam.",
    "Set sail, and you're on the Cloud Chaser.",
    "The ship is the menu. Each crew member opens a different tool.",
    "Rook keeps sixty-two original flashcards.",
    "Cards I miss come back sooner. Cards I know wait longer.",
    "Sparks runs a ten-question quiz, aimed at my weakest domains.",
    "Right answers earn a gold shine.",
    "Claude can also write a brand-new question, through API Gateway and Lambda.",
    "Pepper keeps my study notes, saved automatically.",
    "The captain's dashboard tracks readiness, the exam countdown, and my streak.",
    "Sign in with Cognito, and progress syncs through DynamoDB.",
    "And there's a day mode too.",
]
# How some words should sound
SAY = [("API", "A.P.I.")]

srt, model, voices, vin, vout = sys.argv[1:6]
secs = lambda t: (lambda h, m, s: int(h)*3600 + int(m)*60 + float(s.replace(",", ".")))(*t.split(":"))
caps = [(secs(a), secs(b), txt.strip().replace("\n", " ")) for a, b, txt in
        re.findall(r"(\S+) --> (\S+)\n(.+?)(?:\n\n|\Z)", open(srt).read(), re.S)]
length = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                        "-of", "csv=p=0", vin]))
assert len(caps) == len(SPOKEN), "need one spoken line per caption"
lines = ([(0.4, 5.0, TITLE_LINE)] + [(a, b, t) for (a, b, _), t in zip(caps, SPOKEN)]
         + [(caps[-1][1] + 0.6, length - 0.3, END_LINE)])

k = Kokoro(model, voices)
track = np.zeros(int(length * SR) + SR, dtype=np.float32)
free = 0.0                                          # when the narrator finishes the previous line
for n, (start, end, text) in enumerate(lines):
    for a, b in SAY:
        text = text.replace(a, b)
    start = max(start + 0.1, free + 0.25)          # never talk over the previous line
    # room runs to the next caption, plus a little spill into it
    nxt = lines[n + 1][0] if n + 1 < len(lines) else length - 0.3
    room = max(1.0, nxt + (1.0 if n + 1 < len(lines) else 0) - start)
    speed = SPEED
    audio, sr = k.create(text, voice=VOICE, speed=speed, lang="en-us")
    if len(audio) / sr > room:                      # speed up a little, never past 1.15x
        speed = min(1.15, SPEED * (len(audio) / sr) / room)
        audio, sr = k.create(text, voice=VOICE, speed=speed, lang="en-us")
    free = start + len(audio) / sr
    i = int(start * SR)
    seg = audio[: len(track) - i]
    track[i:i + len(seg)] += seg
    print(f"{start:6.2f}s  {len(audio)/sr:4.1f}s of {end-start:4.1f}s  x{speed:.2f}  {text[:50]}")

track /= max(1.0, float(np.abs(track).max()) / 0.9)
sf.write(vout + ".wav", track, SR)
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", vin, "-i", vout + ".wav", "-map", "0:v", "-map", "1:a",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", vout],
               check=True)
