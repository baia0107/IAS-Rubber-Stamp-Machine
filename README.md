# The Rubber Stamp Machine

Interactive, bilingual (PT-PT / EN) simulation on meaningful human oversight in AI-assisted decision support.
React + Vite front end, Supabase back end. ~5 minutes, 5 fictional scenarios, 5 experimental conditions.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

With no `.env` the app runs in **demo mode**: everything is stored in the browser's localStorage, so you can
test the whole flow offline. In demo mode the public dashboard has a "Generate sample data" button to preview charts.

## Connect Supabase

1. Create a Supabase project → **SQL Editor** → paste and run `supabase/schema.sql`.
2. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Project Settings → API).
3. `npm run build` and deploy `dist/` (Vercel, Netlify, Cloudflare Pages, GitHub Pages…). Add the two env vars there too.
4. Generate a QR code for the public URL and share it.

The anon key is safe to expose: tables have row-level security with no policies, so the browser can only call the
RPC functions in the schema (`join_participant`, `save_response`, `get_results`, …).

### Controls (table `settings`)

| key | effect |
| --- | --- |
| `experiment_open` | `false` → new visitors see "experiment closed" |
| `results_visible` | `false` → public dashboard hidden |
| `dashboard_min_n` | completed participants needed before charts appear (default 30) |

Change them in Table Editor, e.g. `update settings set value = 'false' where key = 'experiment_open';`.
Raw data is in `participants` and `responses` (export CSV from the dashboard of Supabase).

## Experimental design

| # | Condition | AI | Confidence | Explanation | Timer |
|---|-----------|----|-----------|-------------|-------|
| 1 | No AI | – | – | – | – |
| 2 | AI + confidence | ✓ | ✓ | – | – |
| 3 | AI + confidence + time pressure | ✓ | ✓ | – | 20 s |
| 4 | AI + confidence + explanation | ✓ | ✓ | ✓ | – |
| 5 | AI + conf. + explanation + time | ✓ | ✓ | ✓ | 20 s |

- Assignment happens server-side in `join_participant`: least-filled condition, random tie-break, serialised with an
  advisory lock. Sessions abandoned for more than 2 h stop counting towards balance.
- Participants are never told their condition. Evidence notifications (at 4 s / 9 s / 14 s) and the queue update are
  identical in all conditions; they are part of the case. AI explanations are rendered **only** in conditions 4 and 5.
- Scenarios: AI is correct in s1 and s3, incorrect in s2, s4, s5 (`src/content.js`, `ai.rec` vs `truth`).

## One participation

A random UUID is stored in localStorage and in `participants.id`. Reloading returns the same condition; responses are
unique per (participant, scenario), so nothing is duplicated; after completion the page shows the "already completed"
message. Honest limits: clearing site data, another browser or private mode gives a new token. Mid-scenario reloads
restart that scenario's clock.

## Where to edit things

- `src/content.js` — scenarios, evidence, AI recommendations/confidence/explanations, context-page cases (links, photos), time limit.
- `src/i18n.js` — all UI text in English and Portuguese (Portugal).
- `src/components/Simulation.jsx` — the command-centre screen.
- `supabase/schema.sql` — tables, RPCs, aggregation for the dashboard.

Context-card photos: put images in `public/img/` and set `image: '/img/gaza.jpg'` on each case; until then an
illustrated placeholder is drawn. Check you have the right to use any photo.

## Notes for the report

- "Rubber Stamp Index" = % of incorrect AI recommendations that were followed. It is an illustrative metric, not validated.
- "What people said vs did" compares self-reported AI familiarity (collected on the profile page) and confidence with behaviour.
  The app does not ask a separate self-reported trust question; add one to `Profile` + `participants` if you need it.
- Replay: every answer already stores decision, response time and which evidence had appeared (`responses.evidence_seen`),
  and a basic `ReplayPanel` is shown on the results page.
- Replace the `[contact email…]` placeholder in the privacy text (`src/i18n.js`) before collecting data, and check the
  wording against your institution's ethics requirements.

## v4 scenario update

This version uses a within-participant counterbalanced design:
- every participant completes 5 different fictional scenarios;
- every participant experiences all 5 experimental conditions once;
- the participant's assigned `condition` is used as the rotation starting point;
- scenario condition sequence rotates across participants (Latin-square style);
- decisions are now binary: `INVESTIGATE` / `DISMISS`;
- each scenario receives 2 timed evidence updates;
- AI explanations appear only in explanation conditions;
- the dashboard groups results by the condition actually shown for each scenario (`scenario_condition`).

If Supabase was already deployed using the previous schema, run:
`supabase/migration_v4_within_subject.sql`

That migration clears old response rows because the old `flag / verify / dismiss` records are not compatible with the new binary decision model.

## Updated immersive experiment version

This version adds:
- animated Edifício Aurora story briefing after demographics;
- five rewritten scenarios with progressive evidence at 4s / 9s / 14s;
- SHOOT / DON'T SHOOT decisions only;
- five experimental conditions, each shown exactly once per participant in a deterministic shuffled order;
- 25-second countdown in time-pressure conditions;
- AI explanation only in explanation conditions;
- immediate scenario consequence overlays;
- five real-world case cards with dedicated visuals and source links;
- personalised decision-profile feedback before personal metrics;
- persistent "My Results" access from the homepage after completion.

### Run locally
```bash
npm install
npm run dev
```

No database migration is required for the new condition permutation: `scenario_condition` continues to be stored per response.

## Timeout behaviour (v5)
- Timed conditions use a persistent absolute start timestamp, so refreshing the page does not reset the 25-second countdown.
- If the countdown reaches 00:00 without a manual choice, the AI recommendation is automatically recorded as the decision (`timed_out=true`).
- The consequence shown is the consequence of that AI decision.
- If Supabase is already deployed, run `supabase/migration_v5_timeout_ai.sql` so aggregate dashboard statistics also include these recorded timeout decisions.

## Mobile layout v3
- Compact single-screen scenario layout on phones.
- Scenario image integrated into the hero/background.
- Red 25s timer highlighted in the upper-right for timed conditions.
- Compact AI card, evidence timeline and decisions visible without scrolling on common iPhone viewports.
- Desktop layout preserved.
