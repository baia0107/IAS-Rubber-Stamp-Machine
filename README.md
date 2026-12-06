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

1. Create a Supabase project → **SQL Editor** → paste and run `supabase/schema.sql`. If the project already exists, run it again to update the public results aggregation.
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

The database changes of v4 and v5 are already included in `supabase/schema.sql` (the old `migration_v4` / `migration_v5` files were removed; they are in the Git history if ever needed). For a new or reset Supabase project, run `supabase/schema.sql` once in the SQL Editor; it is safe to run again.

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
- Aggregate dashboard statistics already include these recorded timeout decisions (see `supabase/schema.sql`).

## Mobile layout v3
- Compact single-screen scenario layout on phones.
- Scenario image integrated into the hero/background.
- Red 25s timer highlighted in the upper-right for timed conditions.
- Compact AI card, evidence timeline and decisions visible without scrolling on common iPhone viewports.
- Desktop layout preserved.

## v6 changes
- Neutral story: no building name or location ("abandoned building in a densely populated neighbourhood"); slightly higher stakes (families nearby; attacking without cause kills innocents).
- Timing: evidence arrives at 4 s / 8 s / 12 s (`ev(...)` in `src/content.js`); time limit is 20 s (`TIME_LIMIT_MS`), i.e. 8 s to decide after the last update. Earlier responses (4/10/16 s, 20 s limit) are not directly comparable.
- "Review context" button is now a prominent amber pill with an icon.
- Consequence pop-up and final replay: big YOU WERE RIGHT / YOU WERE WRONG banner (green / red = correctness), plus chips for what the AI suggested, what you chose and the correct decision. Decision colours stay fixed: ATTACK = orange, DO NOT ATTACK = blue; outcome = green (right) / red (wrong).
- Link-style buttons ("public results", "back", "home"...) and the replay toggle share the amber pill style of "Review context"; outcome and replay content is centred.
- Briefing no longer auto-advances: use the two arrow buttons (or ← / → keys) to move between slides.
- Replay header restored: scenario title on the left, YOU WERE RIGHT/WRONG badge on the right.
- All buttons (CTAs, links, replay toggle, context) share one style: amber outline pill, uppercase. Decision buttons (ATTACK / DO NOT ATTACK) keep their own colours. Briefing text is centred.
- ATTACK colour is the CSS variable `--attack` (strong orange, `styles.css`); change it in one place.
- Landing: main CTA is a filled orange button; "My results" / "Public results" / "Real-world cases" sit in a box below; the finished state is a green non-clickable badge.
- Mobile scroll fix (v15): the scenario screen no longer uses a fixed-height inner scroll box (broke in WhatsApp/iOS/Samsung in-app browsers). It now scrolls as a normal page with a sticky ATTACK / DO NOT ATTACK bar at the bottom; phones in landscape get a compact two-column layout.
- Countdown moved from the header into the sticky decision bar (just above ATTACK / DO NOT ATTACK), with a shrinking progress line.
- v7: story rewritten (neutral building, ground floor used by an association, upper floors unoccupied; alerts are observations, not conclusions); alerts at +0 s / +5 s / +10 s with a 20 s limit; consent now states "18 or older"; two new areas (secondary/vocational education; retired/not working).
- v7 metrics: the Rubber Stamp Index counts only decisions people made. Automatic time-outs are reported separately (`auto_pct`, share of timed scenarios where the clock ran out) and in a combined index (`rsi_total`). Re-run `supabase/schema.sql` (safe to repeat) to update `get_results()`.
- The public dashboard's primary metric is Critical Use of AI: following correct AI recommendations and contradicting incorrect ones, as a share of manual decisions with AI shown. A breakdown shows followed/contradicted rates for both correct and incorrect AI recommendations. Automatic time-outs are excluded. Re-run `supabase/schema.sql` to update the aggregate RPC.
- Design note: the AI is right in scenarios 1 and 3 and wrong in 2, 4 and 5 (fixed per scenario, so a person sees 1 or 2 correct AI recommendations among the 4 scenarios with AI).
- v8: no outcome pop-up between scenarios (only a neutral notice when time runs out); consequences and casualty counts appear only in the final review. Consequence texts no longer mention the AI. Wrongly not attacking costs 6 (scenario 3) and 7 (scenario 5), the same total as wrongly attacking (2 + 6 + 5). The final summary shows how often the participant followed the AI when it was right and when it was wrong.
- Explore box (My results / Public results / Real-world cases) and the `#/results` page are only available after completing the simulation (or when the experiment is closed). During local Vite development, `#/results` can be opened directly to preview the public dashboard without completing the simulation.