# Company Hype Checker

Compares what people say about a company (news, Reddit, YouTube) with what can be measured
(share price, GitHub activity, product ratings, hiring), and says which side is ahead.

**[Live demo](https://axiom-gold-three.vercel.app/)** · [Portfolio](https://portfolio-coral-two-53.vercel.app)

![The built-in Cursor demo: news on the left, the verdict in the middle, measurable signals on the right](screenshot.png)

*A built-in demo. Its numbers are illustrative: written by hand to show how the scoring works, not measured.*

Built with Next.js and TypeScript for the Anakin Build-a-thon.

## Try it in a minute

1. Open the live demo. The Cursor example loads by itself.
2. Pick another built-in example, such as Byju's or WeWork, to see a different verdict.
3. Type a company and press **RUN LIVE** to query the real sources. This can take up to a minute.

## What it does

- Queries eight sources at the same time and shows each card as soon as its source answers.
- Scores every source with fixed rules, and links each card to its evidence.
- Gives a verdict, a risk level and a score for the gap between the two sides.
- Optionally asks Gemini to explain the verdict in plain words. Gemini never decides it.

| Side | Source | What is read |
|---|---|---|
| Narrative | Google News search | hype words minus bad-news words |
| Narrative | Google News related coverage | hype words minus bad-news words |
| Narrative | Reddit | tone of the posts |
| Narrative | YouTube | tone of the titles |
| Reality | Yahoo Finance | price change |
| Reality | GitHub | number of repositories and stars |
| Reality | Amazon | product ratings |
| Reality | Y Combinator | number of companies hiring |

All eight are read through [Anakin Wire](https://anakin.io). If Reddit or Yahoo Finance fails there,
the app tries their public endpoints. One failed source does not stop the others.

## Run it

Needs Node.js 18 or newer.

```bash
git clone https://github.com/Aasritha6/company-hype-checker.git
cd company-hype-checker
npm install
cp .env.example .env.local
npm run dev
```

Then open http://localhost:3000. The built-in examples work without keys. Live scans need
`ANAKIN_API_KEY`; `GEMINI_API_KEY` is optional and adds the written explanation.

`npm test` runs 15 tests for the scoring, the verdict rules, the tickers, the rate limit and the
Gemini fallback. They need no keys.

## How it works

```
company name
  -> /api/stream        starts eight requests at the same time
  -> lib/extractors.ts  turns each reply into a score and a signal
  -> lib/discrepancy.ts works out the verdict and the gap
  -> lib/gemini.ts      optional explanation, built only from those facts
  -> page               shows each result as it arrives (server-sent events)
```

**Signals.** A source scoring above 0.12 is bullish, below -0.12 bearish, and neutral in between.

**Gap (Δ-Sigma).** `0.6 x average narrative score - 1.4 x average reality score`, limited to -2 to +2.
Averages are weighted by volume. Above 0.5 the story is ahead of the evidence; below -0.5 it is behind.

**Verdict.** At least two sources on each side have to answer, otherwise it says "insufficient data".

| When | Verdict |
|---|---|
| Mostly positive coverage, weak evidence | Hype dominates reality |
| Little coverage, strong evidence | Reality exceeds hype |
| Clearly more positive narrative sources than reality sources | Narrative deviation |
| Anything else | Consensus aligned |

**Gemini.** It receives only the collected facts and must cite a source for each claim. If the reply
is missing, malformed or cites a source that does not exist, the app shows a rule-based explanation.

**Limits on use.** Live scans are limited to 5 a minute per IP address, and results are cached for 2 hours.

## Known limits

- The weights and cutoffs were chosen by hand. They have not been tested against real outcomes, so a
  verdict is a prompt to look closer, not investment advice.
- Tone is judged by counting words, so irony and context are missed.
- A company without a known ticker has no finance data. Common names are mapped by hand; otherwise
  type the ticker in capitals.
- The cache and the rate limit live in memory, so each server instance has its own.
- The parsers for Amazon, GitHub and hiring data, and the Anakin client, have no automated tests.
  `npm run recon -- --test "Cursor"` checks them against the real services.
