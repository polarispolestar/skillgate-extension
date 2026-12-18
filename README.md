# SkillGate

SkillGate is a Chrome extension that makes me learn before I scroll.

When I open Instagram, LinkedIn or any site I pick, SkillGate covers it. An AI tutor teaches me one idea. Then it asks me one timed question. If I get it right, the site unlocks for 5 minutes. When the time runs out, it locks again and the next question is a bit harder.

I built it because I wanted to prep for finance interviews and kept losing time on social media. Now every scroll costs me one question.

## What it does

- **Locks the sites I choose.** Instagram, YouTube, LinkedIn, TikTok, X, Reddit or any other site.
- **Teaches one idea at a time.** Each lesson is short. It has an explanation, key points, an example and a picture.
- **Asks a timed question.** Multiple choice, a number, or a written answer. I get 2 hints.
- **Gets harder as I improve.** Every unlock raises the level. Good scores raise my starting level.
- **Brings back my mistakes.** Anything I get wrong comes back later from a new angle.
- **Learns from my ratings.** I rate lessons with 👍 or 👎 and tags like "too easy". After 5 ratings, the tutor changes how it teaches me.
- **Draws charts.** Bar charts, line charts, pie charts, before/after bars, balance sheets, payoff charts, flows, timelines, tables and formulas.
- **Double-checks questions.** The free tutor solves each question a second time. If the two answers don't match, it writes a new question.
- **Tracks a daily goal.** The toolbar icon shows how many questions I did today. A reminder pops up in the evening if I'm behind.
- **Shows my progress.** The Progress page shows my course, my weak spots, my mistakes and an AI coach report with a 7-day plan.

## What it can train you for

- **Exams.** JEE, NEET, UPSC, CBSE boards, Gaokao, SAT, ACT, GRE, GMAT, MCAT, USMLE, A-Levels, CFA, IELTS and many more.
- **Job interviews.** Over 100 roles. Quant trader, investment banking, asset management, software engineer, consultant, doctor and more.
- **Skills.** AI, data, coding, investing, languages, public speaking and more.
- **Becoming like someone.** Warren Buffett, Bill Gates, Charlie Munger and others. It teaches their public ideas through real situations. It never pretends to be them.
- **Anything else.** You can type your own goal.

## Free or Claude

You pick the tutor when you set it up.

- **Free.** Uses the AI that is built into Chrome. It runs on your computer. No account, no key, no cost. It works offline after a one-time download. It is slower and makes more mistakes than Claude. It writes in English, Spanish, Japanese, German or French.
- **Claude.** Better and more accurate lessons. You need your own Anthropic API key from the [Claude Console](https://platform.claude.com/). A lesson costs about 2 to 5 cents. A claude.ai Pro plan does not include API credits.

The free AI needs Chrome 138 or newer, about 22 GB of free disk space, and 16 GB of RAM or a graphics card with more than 4 GB.

If the AI is slow or down, you can answer a built-in finance question instead. You are never stuck.

## Website version

There is also a website version. It has the same lessons, charts, questions and progress page. It can't lock other sites, because only an extension can do that. It is good for computers where you can't add extensions.

The website is built from the same files by `web/build.mjs`. To publish it, run `node web/publish.mjs`. That puts the site on the `gh-pages` branch, and GitHub Pages serves it from there.

To try it on your own computer:

```
node web/build.mjs
python -m http.server 8000 --directory _site
```

Then open http://localhost:8000.

## Install

1. Download this repo. Click **Code**, then **Download ZIP**, then unzip it.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** in the top right.
4. Click **Load unpacked** and pick the unzipped folder. Pick the folder that has `manifest.json` in it.
5. The **Quick start** page opens. Answer 3 questions and click **Start learning**.
6. Click **Allow** when Chrome asks about your sites.

That's it. Open a locked site and your first lesson shows up.

Want more options? Use **Full setup**. It has every exam and job, other languages, and the Claude option.

## Privacy

- Your progress stays in your browser.
- With the free tutor, nothing leaves your computer.
- With Claude, lessons are made by Anthropic's API. Your key is stored only in your browser and is only sent to Anthropic.
- SkillGate only runs on the sites you lock.

## How it's built

- `manifest.json`: the extension setup (Manifest V3).
- `background.js`: the brain. It plans the course, writes lessons ahead of time, checks answers, locks sites and runs the daily goal.
- `ai-src/ai.js`: the prompts and Claude calls. It is built into `ai.bundle.js`. See `ai-src/BUILD.md`.
- `local-ai.js`, `offscreen.*`: the free tutor that uses Chrome's built-in AI.
- `learn.js`: the lesson, chart, quiz and rating screens.
- `content.js`: puts the lock screen over the sites.
- `quiz.js`, `questions.js`: the offline question bank (123 finance and quant questions) and the shared helpers.
- `quickstart.*`, `onboarding.*`: the 3-question setup and the full setup.
- `dashboard.*`, `practice.*`, `popup.*`: the Progress page, the Practice page and the toolbar popup.
- `catalog.js`: the list of exams, jobs, skills, people and sites.
- `web/`: the website version. `web-shim.js` stands in for the Chrome extension features, and `build.mjs` puts the site together.

## Turning it off

SkillGate can't stop you from turning it off in `chrome://extensions`. That part is up to you.

## License

MIT. See [LICENSE](LICENSE).
