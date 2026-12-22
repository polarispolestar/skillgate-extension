# SkillGate

SkillGate is a Chrome extension that turns time spent on distracting websites into structured learning.

When a user opens a site they have chosen to lock, such as Instagram or LinkedIn, SkillGate covers the page with a short lesson and a timed question. A correct answer unlocks the site for a set period, five minutes by default. When that period ends, the site locks again and the next question is more difficult.

SkillGate is also available as a website for computers where extensions cannot be installed.

## Overview

| | |
|---|---|
| **Type** | Chrome extension (Manifest V3) and static website |
| **Tutor** | Chrome's built-in AI (free, on-device) or Anthropic Claude (API key required) |
| **Offline content** | 20 written finance and quant lessons, 123 written finance and quant questions, plus generated drills |
| **Data storage** | Local to the user's browser |
| **License** | MIT |

## Features

### Learning

- **Personalised course.** The tutor builds a course of 10 to 16 units for the user's goal and level.
- **One concept per lesson.** Each lesson is told as seven short scenes, described below.
- **Core finance lessons.** Learners with a finance goal start with ten lessons written in full, covering equity, compound growth, losses, present value, inflation, diversification, P/E, bonds, fees, and beta and alpha. Quant and trading goals add ten more: expected value, repeated risks, Bayes, small edges, the bid-ask spread, adverse selection, call options, volatility, the Sharpe ratio and bet sizing. Written lessons open instantly and do not depend on the AI.
- **Help on demand.** On any scene, *I don't get this part* explains it again in simpler words with a small example. Incorrect answers offer *Explain it another way*.
- **Timed questions.** Questions are multiple choice, numeric or written. Each question has a time limit and two hints.
- **Feedback after every answer.** The user sees the full solution, the most common mistake and the key points to remember.
- **Adaptive difficulty.** There are five levels: Beginner, Elementary, Intermediate, Advanced and Professional. The learner can switch level on any lesson, and each of the 20 written lessons has its own question at every level. The level rises with each unlock and with sustained accuracy.
- **Spaced review.** Incorrect answers are saved and returned later from a different angle until they are answered correctly.
- **Learner feedback.** Users rate lessons. After five ratings, the tutor adjusts its teaching style to the user's preferences.
- **Answer verification.** The free tutor solves each multiple-choice and numeric question a second time. If the two answers differ, or a calculation is wrong, the question is rewritten once and then the lesson is thrown away. Lessons that repeat a recent topic are thrown away too. A lesson written on demand is checked while the user reads it, and its question is only asked once confirmed. Finance learners receive a built-in question when no checked lesson is ready.

### Teaching method

Each lesson builds an idea from the ground up, so that the learner sees why it is true before being given the rule. It uses seven teaching methods in order:

| Scene | Method | Purpose |
|---|---|---|
| The puzzle | Inquiry | Raises a concrete question and invites a guess |
| Picture this | Analogy | Connects the idea to something familiar, with parts to match up |
| See it | Visualisation | A picture the learner moves with sliders, buttons or dragging, with small missions to complete |
| Build it | Scaffolding | Derives the idea one small step at a time, with colour-matched symbols, then a graph with sliders where a formula fits |
| Watch me | Worked example | Applies the idea to real numbers; the learner picks each result before seeing it |
| Your turn | Socratic check | Tests understanding without a score and corrects the common misconception |
| Say it back | Recall | Asks the learner to explain the idea, then answers the opening puzzle |

A timed question follows the final scene.

### Visuals

Lessons can include bar charts, line charts, pie charts, before-and-after comparisons, balance sheets, payoff diagrams, process flows, timelines, tables and formula breakdowns. No video is used.

### Gamification

About half of the experience is built as a game, to encourage daily practice.

- **Experience points (XP) and ranks.** Correct answers earn XP. Faster answers and fewer hints earn more. Users progress from Intern to Portfolio Manager.
- **Combo multipliers.** Consecutive correct answers multiply XP: ×1.5 at three, ×2 at five and ×3 at ten.
- **Boss questions.** Every fifth question is a boss question. It is one level harder, has 25% less time and is worth double XP.
- **Daily quests.** Three new quests are set each day, for example "Get 3 right with no hints". Each quest awards bonus XP, and completing all three awards an additional 50 XP.
- **Badges.** Fifteen achievements, such as *Boss slayer*, *Speedster* and *Week warrior*, are displayed in a badge cabinet.
- **Course stars.** Each course unit earns up to three stars based on mastery.
- **Daily goal and streak.** The toolbar icon shows progress towards a daily question target. An optional reminder appears in the evening.
- **Rewards screen.** Correct answers show XP earned, bonuses, completed quests, new badges and rank promotions.

### Progress tracking

The Progress page shows:

- Rank, XP, accuracy, average time and hint usage
- Daily quests and badges
- Course units with mastery and stars
- Accuracy by topic and level
- A log of every mistake with its solution
- An AI coach report with strengths, weaknesses and a seven-day study plan

## Supported goals

- **Examinations:** JEE, NEET, UPSC, CBSE board exams, Gaokao, SAT, ACT, GRE, GMAT, MCAT, USMLE, A-Levels, CFA, IELTS and others.
- **Job interviews:** more than 100 roles, including quantitative trading, investment banking, asset management, software engineering, consulting and medicine.
- **Skills:** artificial intelligence, data analysis, programming, investing, languages, public speaking and others.
- **Role models:** courses based on the public ideas of figures such as Warren Buffett and Bill Gates. The tutor teaches their principles through realistic scenarios. It does not impersonate them.
- **Custom goals:** any goal the user describes.

## AI tutor options

| | Free (Chrome built-in AI) | Claude |
|---|---|---|
| **Cost** | Free | About $0.02 to $0.05 per lesson |
| **Account** | None | Anthropic API key from the [Claude Console](https://platform.claude.com/) |
| **Privacy** | Runs entirely on the user's computer | Lessons are generated by Anthropic's API |
| **Quality** | Suitable for core concepts; may contain errors | Higher accuracy and depth |
| **Languages** | English, Spanish, Japanese, German, French | All supported languages |

**Requirements for the free tutor:** Chrome 138 or later, about 22 GB of free disk space, and either 16 GB of RAM or a graphics card with more than 4 GB of memory. The model is downloaded once.

A claude.ai subscription does not include API credits. If the AI tutor is unavailable, the user can answer a question from the built-in bank instead.

## Installation

### Chrome extension

1. Download this repository using **Code → Download ZIP**, then extract it.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Select **Load unpacked** and choose the extracted folder (the folder containing `manifest.json`).
5. The **Quick start** page opens. Answer the three questions and select **Start learning**.
6. Approve Chrome's request to access the selected sites.

The **Full setup** page offers the complete list of goals, additional languages and the Claude option.

### Website

The website offers the same lessons, questions, game features and progress tracking. It cannot lock other websites, because that requires an extension.

To run it locally:

```
node web/build.mjs
python -m http.server 8000 --directory web/dist
```

Then open `http://localhost:8000`.

To publish it to GitHub Pages:

```
node web/publish.mjs
```

This builds the site and pushes it to the `gh-pages` branch. GitHub Pages must be enabled for that branch in the repository settings.

## Privacy

- All progress, settings and keys are stored in the user's browser.
- With the free tutor, no data leaves the user's computer.
- With Claude, lesson requests are sent only to Anthropic's API. The API key is never sent anywhere else.
- The extension runs only on the sites the user chooses to lock.

## Project structure

| Path | Purpose |
|---|---|
| `manifest.json` | Extension configuration |
| `background.js` | Course planning, lesson queue, answer grading, site locking, daily goal and reminders |
| `ai-src/ai.js` | Prompts and Claude API calls, bundled into `ai.bundle.js` (see `ai-src/BUILD.md`) |
| `local-ai.js`, `offscreen.*` | Free tutor using Chrome's built-in AI |
| `teach.js` | Seven-scene lesson player, interactive graphs and formula reader |
| `scenes.js` | Playable picture for each written lesson |
| `core-lessons.js`, `quant-lessons.js` | Written finance and quant lessons |
| `levels.js` | Questions from Beginner to Professional for each written lesson |
| `learn.js` | Charts, timed question, solution and rating screens |
| `game.js` | Combos, boss questions, daily quests, badges and rewards |
| `quiz.js`, `questions.js` | Offline question bank and shared helpers |
| `content.js` | Lock screen shown on locked sites |
| `quickstart.*`, `onboarding.*` | Quick setup and full setup |
| `dashboard.*`, `practice.*`, `popup.*` | Progress page, practice page and toolbar popup |
| `catalog.js` | Exams, roles, skills, role models and sites |
| `web/` | Website version: browser stand-in for extension APIs (`web-shim.js`), build script and publish script |

## Limitations

- The extension can be disabled from `chrome://extensions`. It relies on the user's commitment.
- The free tutor uses a small on-device model. Lessons on advanced material may contain errors, and users can report these from the lesson screen.
- Accounts managed by Google Family Link may not permit unpacked extensions or Chrome's built-in AI. The website version and the built-in question bank remain available.

## License

Released under the MIT License. See [LICENSE](LICENSE).
