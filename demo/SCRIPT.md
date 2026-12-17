# Demo video script: SAA Study Tracker

Artifact 5 (The Moonshot), TCSS 490, Autumn 2026, by Khalil Ahmednoor.

- **Video:** [`demo.mp4`](demo.mp4) (1280×720, about 91 seconds, captions burned in, AI voiceover)
- **Captions:** [`captions.py`](captions.py) holds the caption text and writes [`captions.srt`](captions.srt)
- **Build:** run `bash demo/build.sh`. It makes the whole video in one go: records the app, draws the title and end cards with [`cards.js`](cards.js), burns in the captions with ffmpeg, adds the voiceover, then checks with ffprobe that the video runs 60–120 seconds.
- **Voiceover:** [`narrate.py`](narrate.py) reads a short spoken line for each caption with the open-source [Kokoro](https://github.com/thewh1teagle/kokoro-onnx) text-to-speech model (voice `am_michael`), starting with that caption.
- **Recording:** [`record.js`](record.js) drives the real app in a headless browser (Playwright) and records the screen. The app ran from this repo on a local server (`python3 -m http.server 8765`).
- **Made with:** Claude Code wrote this script, recorded the app and edited the video with ffmpeg.

The AI question generator is shown but not clicked, because the recording machine could not reach the AWS endpoint. Every other scene is the app being used for real.

## Scenes and captions

Times are approximate. `captions.py` times each caption to the scene marks of the recording it is burned into, and writes them to `captions.srt`.

| Time | On screen | Caption |
|---|---|---|
| 0:00–0:05 | Title card | SAA Study Tracker. Artifact 5: The Moonshot. Khalil Ahmednoor, TCSS 490 |
| 0:05–0:10 | Spyglass intro | A study app for the AWS Solutions Architect – Associate exam. It opens with a spyglass intro. |
| 0:10–0:14 | Set sail onto the deck | Set sail, and you land on the deck of the Cloud Chaser. |
| 0:14–0:20 | The crew | The ship is the menu. Each pixel-art crew member opens a different part of the app. |
| 0:20–0:27 | Rook's flashcards | Rook's crate holds the flashcards: 62 original cards across the four exam domains. |
| 0:27–0:34 | Grading cards | Spaced repetition: cards I miss come back sooner, and cards I know move out to 1, 3, 7 and 14 days. |
| 0:34–0:43 | Sparks' quiz | Sparks runs a 10-question practice quiz, weighted toward my weakest domains. |
| 0:43–0:51 | Right answers | Every right answer gets a gold shine, and accuracy is tracked for each domain. |
| 0:51–0:59 | AI question generator | Claude can write a brand-new question for any domain, through API Gateway and AWS Lambda. The API key stays in Secrets Manager. |
| 0:59–1:07 | Pepper's notes | Pepper's logbook keeps study notes for each domain, saved automatically. |
| 1:07–1:13 | Voyage dashboard | Captain Khalil's dashboard shows weighted readiness across the four SAA-C03 domains, an exam countdown and a study streak. |
| 1:13–1:19 | Captain's log | The captain's log records every study session. Sign in with Amazon Cognito and progress syncs through DynamoDB. |
| 1:19–1:24 | Day mode | There's also a day mode and sound, and it respects the system's reduce-motion setting. |
| 1:24–1:30 | End card | Live at kahmed1-00.github.io/SAA-Study-Tracker. Code at github.com/kahmed1-00/SAA-Study-Tracker |
