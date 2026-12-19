# Honest Year

A GenAI year-in-review analyst for the PromptWars Warm-up Challenge. It turns a person's or team's journals, calendars, expenses and project logs into insights you can check, a plan you can keep, and a story you can safely share.

## How it covers the brief

| The brief asks for | Where it happens |
|---|---|
| Make sense of whatever the user brings | **Add your year**: `.md`, `.txt`, `.csv` and `.ics` files, or pasted text. A sample year is built in. |
| Patterns, turning points and blind spots | **Insights**: Gemini reads every type of record together. |
| Every insight tied to specific evidence | Each insight lists its entries. Open one to read the original text. |
| A plain admission when evidence is thin | Strong, moderate or thin ratings, a list of what the data can't show, and a warning for thin months. |
| Ask anything about the year | **Ask**: cited answers with follow-up questions. |
| Challenge or reshape the conclusions | **I disagree**: Gemini rechecks the evidence, then keeps, revises or withdraws the insight. You can also drop or restore one yourself. |
| A realistic plan for the year ahead | **Plan**: goals sized to your spare hours. Anything that doesn't fit is parked. |
| A shareable story without private details | **Story**: written only from entries you left shareable. |

## Try it in two minutes

1. Choose **Load sample year**, then **Check entries**.
2. Under **Keep it private**, type `Rohan, therapy, salary`.
3. Open **Insights** and choose **Find insights**. Open a few entries to check the evidence.
4. Choose **I disagree** on one insight and explain why.
5. In **Ask**, try "Which months drained me most, and why?"
6. Build a **Plan**, then write your **Story**.

## Run it

You need Node.js 22.12 or later and a Gemini API key from [Google AI Studio](https://aistudio.google.com/).

```bash
npm install
cp .env.example .env.local   # then add your GEMINI_API_KEY
npm run dev
```

Open http://localhost:3000.

| Command | What it does |
|---|---|
| `npm test` | Runs the unit tests. No API key needed. |
| `npm run lint` and `npm run typecheck` | Check the code. |
| `npm run build` | Makes the production build. |

To deploy on Vercel, import the repository and set `GEMINI_API_KEY` in the project's environment variables.

## How it works

```
Browser                                    Server                        Gemini
files -> entries with IDs -> privacy  ->   validate -> prompt       ->   structured JSON
insights, answers, plan, story        <-   check citations, rate    <-
```

| Folder | Responsibility |
|---|---|
| `src/lib` | Plain logic shared by browser and server: parsing, monthly totals, evidence ratings, privacy rules |
| `src/server` | Gemini client, prompts, schemas, request checks, and the five analyst tasks |
| `src/app/api` | One thin route per task |
| `src/state` | App state, kept in the browser tab |
| `src/components` | One component per step, plus shared pieces |

### Decisions worth knowing

- **Code checks the AI.** Citations to entries that don't exist are removed, and an insight left with none is dropped. The evidence rating is the weaker of Gemini's confidence and a rule based on how many entries, of how many types, support it.
- **Code does the sums.** Monthly totals are calculated before the prompt is written, so Gemini explains numbers and never adds them up.
- **Privacy doesn't depend on the prompt.** Private entries are never sent to the story writer, and the server rejects a story request that contains one. The story writer also never sees the wording of your insights, because that could hint at private entries. If your privacy choices change, the old story is hidden until you write it again.
- **One failure stays small.** Each step makes its own request. If the main model is busy, it is tried once more, then a second model takes over, and earlier results stay on screen.

### Security

- The API key stays on the server.
- Every request is checked for origin, size, rate and shape before it reaches Gemini.
- Uploaded text is treated as data in prompts and shown as plain text, never as HTML.
- Server logs record the type of failure, never the user's entries.

## Limits

- Your year is kept in the browser tab and disappears when you close it. There are no accounts or database.
- Entries you don't hide are sent to Google's Gemini API. Check its data terms for your plan before using sensitive data.
- The rate limit is held in memory, so each server instance counts separately.
- Repeating calendar events are counted once. Dates such as 04/03/2026 are read day first.
- PDF, Word and Excel files aren't supported yet.
