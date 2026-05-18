# SingScore — Congregation Singability Analyzer

> Find out if your congregation can actually sing that song — before Sunday.

SingScore analyzes any worship song across five evidence-based dimensions and gives worship leaders an objective singability score, key comparison grid, actionable recommendations, and optional AI-powered song intelligence.

---

## Features

- **5-Factor Scoring Engine** — Vocal Range (30%), Key Friendliness (22%), Rhythmic Accessibility (20%), Syllabic Density (16%), Melodic Simplicity (12%)
- **Animated Score Circle** — Instant visual score from 0–100 with grade (A–F)
- **Key Transposition Grid** — Compares all 12 keys and shows how your score changes with each one (accounting for how the highest note shifts between keys)
- **Plain-English Recommendations** — Specific, actionable advice including capo suggestions and transposition options
- **AI Song Intelligence** — Powered by Claude, recognizes specific worship songs and gives song-aware analysis (requires API key — see below)
- **Fully Responsive** — Works on tablet and phone for rehearsal use
- 100% client-side scoring — no data leaves your browser (except for the optional AI analysis call)

---

## Scoring Methodology

| Factor | Weight | What It Measures |
|--------|--------|-----------------|
| Vocal Range | 30% | Highest note in the lead melody vs. average congregation ability |
| Key Friendliness | 22% | How natural the key is for volunteer bands and untrained voices |
| Rhythmic Accessibility | 20% | Tempo (BPM) + syncopation level |
| Syllabic Density | 16% | How many syllables are packed into the hook/chorus |
| Melodic Simplicity | 12% | Stepwise motion vs. large melodic leaps |

**Score interpretation:**
- 85–100 → A — Excellent for congregation
- 70–84 → B — Generally accessible
- 55–69 → C — Moderate challenge
- 40–54 → D — Difficult, band must carry
- 0–39 → F — Congregation likely to disengage

---

## Deploying to Vercel (Without AI)

This works as a pure static site with no API key needed:

```bash
# Push to GitHub
git init
git add .
git commit -m "Initial SingScore"
git remote add origin https://github.com/YOUR_USERNAME/singscore.git
git push -u origin main
```

Then go to [vercel.com](https://vercel.com) → Import Repository → Deploy. No build settings needed.

---

## AI Setup

The AI Song Intelligence feature calls Claude to give song-specific insights (e.g., "Reckless Love peaks at G#4 in the original recording, and moving to F with capo 3 in D brings it down to E4…").

**To enable it:**

1. Get an API key at [console.anthropic.com](https://console.anthropic.com)
2. In your Vercel project: **Settings → Environment Variables**
3. Add: `ANTHROPIC_API_KEY` = `sk-ant-...your key...`
4. Redeploy

The serverless function in `api/analyze.js` handles the API call server-side, so your key is never exposed to the browser.

Without the key, the tool works fully — AI Insights shows a configuration prompt instead.

---

## Project Structure

```
SingScore/
├── index.html           # App shell & UI
├── style.css            # Styling (Epilogue + Plus Jakarta Sans)
├── script.js            # Scoring engine + UI logic
├── favicon.svg          # Music note favicon
├── api/
│   └── analyze.js       # Vercel serverless function (AI)
└── README.md
```

---

## Local Development

No build step needed. Open `index.html` directly in a browser for the scoring tool.

For the AI feature locally, you'll need to run a local server (the `/api/` route requires Vercel's dev environment):

```bash
npm install -g vercel
vercel dev
```

Then set your API key in a `.env` file:
```
ANTHROPIC_API_KEY=sk-ant-...
```

---

## License

MIT
