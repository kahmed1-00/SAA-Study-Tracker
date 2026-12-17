"""Writes captions.srt, timed to the scene marks that record.js saved.
Usage: python3 captions.py MARKS_JSON RECORDING_SECONDS OUT_SRT"""
import json, sys
TITLE = 5.0   # seconds of title card before the recording
TRIM = 1.2    # seconds cut from the start of the recording
LAG = 1.5     # the screen shows a scene about this long after its mark is logged
# (scene mark, caption); a scene with two captions splits its time in half
SCENES = [
 ("intro", ["A study app for the AWS Solutions Architect – Associate exam. It opens with a spyglass intro."]),
 ("sail",  ["Set sail, and you land on the deck of the Cloud Chaser."]),
 ("deck",  ["The ship is the menu. Each pixel-art crew member opens a different part of the app."]),
 ("flash", ["Rook's crate holds the flashcards: 62 original cards across the four exam domains.",
            "Spaced repetition: cards I miss come back sooner, and cards I know move out to 1, 3, 7 and 14 days."]),
 ("quiz",  ["Sparks runs a 10-question practice quiz, weighted toward my weakest domains.",
            "Every right answer gets a gold shine, and accuracy is tracked for each domain."]),
 ("ai",    ["Claude can write a brand-new question for any domain, through API Gateway and AWS Lambda. The API key stays in Secrets Manager."]),
 ("notes", ["Pepper's logbook keeps study notes for each domain, saved automatically."]),
 ("dash",  ["Captain Khalil's dashboard shows weighted readiness across the four SAA-C03 domains, an exam countdown and a study streak.",
            "The captain's log records every study session. Sign in with Amazon Cognito and progress syncs through DynamoDB."]),
 ("day",   ["There's also a day mode and sound, and it respects the system's reduce-motion setting."]),
]
marks = dict(json.load(open(sys.argv[1])))
lead = float(sys.argv[2]) - marks["end"]          # video starts this long before the first mark
at = lambda m: min(max(TITLE, marks[m] + lead - TRIM + TITLE + (LAG if m != "end" else 0)), marks["end"] + lead - TRIM + TITLE)
names = [s for s, _ in SCENES] + ["end"]
def ts(t):
    ms = round(t * 1000); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"
out, n = [], 0
for i, (scene, caps) in enumerate(SCENES):
    a, b = at(scene), at(names[i + 1])
    step = (b - a) / len(caps)
    for j, c in enumerate(caps):
        n += 1
        out.append(f"{n}\n{ts(a + j*step)} --> {ts(a + (j+1)*step)}\n{c}\n")
open(sys.argv[3], "w").write("\n".join(out))
