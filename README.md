# SAA Study Tracker

A study app for the **AWS Certified Solutions Architect – Associate (SAA-C03)** exam.
Built by Khalil Ahmednoor as **Artifact 5: The Moonshot** for TCSS 490 (UW Tacoma, Autumn 2026).

**Live site:** https://kahmed1-00.github.io/SAA-Study-Tracker/

## What it does

- **Dashboard:** weighted exam readiness across the four SAA-C03 domains, exam-date countdown, study streak, cards mastered, recent sessions
- **Flashcards:** spaced repetition (Leitner boxes). Cards you miss come back sooner, and cards you know move out to 1, 3, 7 and 14 days
- **Practice quiz:** 10 multiple-choice questions, weighted toward your weakest domains, with per-domain accuracy tracked over time
- **Notes:** study notes for each domain
- **AI questions:** "Generate a new question" asks Claude (through AWS Lambda) for a fresh practice question in any domain
- **Accounts and sync (optional):** sign in with Amazon Cognito and your progress syncs across devices through DynamoDB
- **Data:** export and import your progress as a JSON file
- **Immersive ship:** a spyglass intro zooms onto a hand-drawn night deck. The pixel-art crew are the menu: Captain Khalil at the helm opens the Voyage dashboard, Rook opens Flashcards, Sparks opens the Quiz, Pepper opens Notes, and the cargo hatch opens backup. Day/night toggle, optional sound, mouse parallax.
- **Look and feel:** original sea-chart theme with parchment cards, a turning compass, moving waves, a twinkling night sky, a ship that sails toward the treasure as readiness grows, flipping flashcards, and a gold shine with stars and coins on every right answer. Respects the system "reduce motion" setting.

Progress is always saved in your browser (localStorage). If you sign in, it is also synced to the cloud. The AWS backend is written and tested locally but not deployed yet, so the live site shows the AI generator and sign-in as "not connected yet".

## Architecture

```mermaid
flowchart LR
  B[Browser app<br/>GitHub Pages] -- sign in, code flow + PKCE --> C[Amazon Cognito<br/>hosted sign-in]
  B -- POST /question --> G[API Gateway HTTP API<br/>CORS + rate limit]
  B -- GET/PUT /progress<br/>Bearer ID token --> G
  G -- JWT authorizer checks token --> C
  G --> Q[Lambda<br/>generate-question]
  G --> P[Lambda<br/>progress]
  Q --> S[Secrets Manager<br/>Claude API key]
  Q --> A[Claude API]
  P --> D[(DynamoDB<br/>saa-tracker-progress)]
```

Everything on the AWS side is defined in one SAM template, [`infra/template.yaml`](infra/template.yaml). Deploy steps are in [`infra/README.md`](infra/README.md).

## Run it locally

The app loads `data/cards.json` with `fetch`, so it needs a local server rather than opening the file directly:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Project files

| File | What it is |
|---|---|
| `index.html` | The ship scene and all five views |
| `css/style.css` | Styles |
| `js/storage.js` | Domains, default state, load/save to localStorage |
| `js/app.js` | Dashboard, flashcards, quiz, notes, export/import, AI question button |
| `js/sync.js` | Cognito sign-in (PKCE) and cloud sync of progress |
| `js/scene.js` | Ship scene: pixel crew sprites, intro, panel, day/night, sound, parallax |
| `css/scene.css` | Scene layout and animation |
| `data/cards.json` | The starting card deck (62 cards across 4 domains) |
| `lambda/generate-question/` | Lambda that asks Claude for a new practice question |
| `lambda/progress/` | Lambda that reads and saves a signed-in user's progress in DynamoDB |
| `infra/` | AWS SAM template and deploy notes |
| `PLAN.md` | The five-week plan, broken into pieces |
| `LOG.md` | Log of plans and changes, session by session |
| `CLAUDE.md` | What the coding agent needs to know about this project |

## Roadmap

See [PLAN.md](PLAN.md). Next up: deploy the AWS stack, connect the live site, then share it with classmates for feedback.

## Disclaimer

Not affiliated with or endorsed by Amazon Web Services. Card content is written for study practice and is not official exam material.
