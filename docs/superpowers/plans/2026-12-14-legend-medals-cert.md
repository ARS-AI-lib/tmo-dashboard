# Legend standard, medals, Certificate by, PPTX layout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** One legend standard on web and PPTX, gold/silver/bronze Top 3 badges, a leaner AI-SDLC and Certificate page, and the PPTX layout edits the user approved.

**Architecture:** Shared pure placement (`placeLegendRows` in `src/lib/legendLayout.js`, already written and tested) consumed by `src/components/SegmentBar.jsx` and `src/export/segmentBar.js`. Page edits are local to the page files and view-models. Two lanes: web (src/components, src/pages, src/lib, src/styles, docs/design) and PPTX (src/export).

**Tech Stack:** React + Vite, vitest, pptxgenjs, Google Sans embedded.

**Spec:** `docs/superpowers/specs/2026-12-14-legend-medals-cert-design.md`

## Global Constraints
- CSS only through tokens; new tokens go to `docs/design/system-spec.json` first, then `src/styles/tokens.css`; `designConformance.test.js` and `tokens.test.js` must pass; no hex in other CSS; prefix `.tmo-`; no letter-spacing on Thai; no em dash sentences; no left colour bar on cards.
- Count and share are always written `N · P%`.
- Content text floor in PPTX stays 10.5pt except legends (8pt label, 10.5pt value, 8pt share), secondary captions 9pt, footer 7pt.
- Do not touch Firestore, functions, rules; do not deploy.
- Medal tokens: gold bg FBE9A8 / fg 6B4E00, silver bg E4E9F0 / fg 364255, bronze bg F4D9C2 / fg 76400F.
- Stage order everywhere: Initiation, Discovery, Design, Build, Test, Deployment, Post Development.

## Review Focus
- Legend with 1 segment, with a zero-value segment, with 6+ crowded segments: dots stay at segment starts, nothing leaves the bar.
- Certificate page with 1 holder, 3 holders (odd row), a holder without date, a provider with 3 cert types (logo strip).
- Stage list when a stage is missing from the data or an unknown stage name appears (kept, after the known ones).
- Snapshots without `downloads`/`readyAgents` fields still render.
- Holders with identical dates keep a stable order.

---

### Task 1 (web): medal tokens + Top 3 badges
**Files:** Modify `docs/design/system-spec.json`, `src/styles/tokens.css`, `src/styles/pages.css` (`.tmo-dl-rk*`), `src/pages/OverviewPage.jsx`. Test: `src/lib/designConformance.test.js`, `src/lib/tokens.test.js` (extend contrast pairs).
**Interfaces:** Produces tokens `--medal-gold-bg/-fg`, `--medal-silver-bg/-fg`, `--medal-bronze-bg/-fg`; classes `.tmo-dl-rk1/2/3`.
- [ ] Add the six tokens (with reason) to system-spec.json and tokens.css; add the three pairs to the contrast table in tokens.test.js (4.5:1); run the two tests, expect PASS.
- [ ] Badge 1-3 use the pairs by rank in OverviewPage + pages.css; commit.

### Task 2 (web): SegmentBar legend standard
**Files:** Modify `src/components/SegmentBar.jsx`, `src/styles/pages.css`, `src/lib/legendLayout.js` (remove `placeLegend` after Task 3 is done), tests `src/lib/legendLayout.test.js`.
**Interfaces:** Consumes `placeLegendRows(starts, width, widths, {dot,pad}) -> [{x,row,flip}]` with row in `below|above|below2|above2`.
- [ ] SegmentBar renders an above container (before the bar) and a below container using `row`; dots always at segment start; label `--fs-2xs`, number `--fs-xs`, share `--fs-2xs`.
- [ ] Run `npx vitest run src/lib src/pages` and the build; commit.

### Task 3 (web): AI-SDLC page
**Files:** Modify `src/pages/OverviewPage.jsx`, `src/lib/viewModels.js` (`overviewVM` stage ordering), `src/lib/sdlcBars.js`, `src/styles/pages.css`. Test: `src/lib/viewModels.test.js`, `src/lib/sdlcBars.test.js`.
**Interfaces:** Produces `STAGE_ORDER = ['Initiation','Discovery','Design','Build','Test','Deployment','Post Development']` exported from `viewModels.js` (also used by the PPTX lane via import).
- [ ] Test: stages given in data order come out in `STAGE_ORDER`; unknown stage names keep data order after the known ones.
- [ ] Remove the "กำลังพัฒนา" KPI item; compact `.tmo-status-card` (padding, heading size).
- [ ] Run tests; commit.

### Task 4 (web): Pilot heatmap separator + Certificate page
**Files:** Modify `src/pages/PilotPage.jsx` (Heatmap cell), `src/pages/CertificatesPage.jsx`, `src/lib/viewModels8b.js` (`certVM`: holders sorted by `date` ascending, stable), `src/styles/training.css`. Test: `src/lib/viewModels8b.test.js`.
- [ ] Test: `certVM` holders ascending by date, empty date last, equal dates keep input order.
- [ ] Heatmap cell shows `P% · ratio`; summary heading "Certificate by" with the provider's cert logo(s); remove the "N ประเภท certificate" caption and the small logo strip; holders grid 2 columns; proof image larger and card height +25%.
- [ ] Run tests and build; commit.

### Task 5 (PPTX): legend standard
**Files:** Modify `src/export/segmentBar.js`, `src/export/slides/overview.js`, `src/export/slides/wolfy.js`, tests `src/export/segmentBar.test.js`, `src/export/pptx.test.js`.
**Interfaces:** Consumes `placeLegendRows`. `layoutSegmentBar(segments, width) -> { items:[{...,row,flip,left}], aboveLines, belowLines, zero }`; `drawSegmentBar(slide, pptx, {x,y,w,h,segments})` where `y` is the top of the whole block (above row, bar, below row) and it returns the bottom y.
- [ ] Replace the nudge rule by `placeLegendRows`; delete `MAX_NUDGE`/`shift`/`compact`; legend sizes 8 / 10.5 / 8pt; tests: dots at segment starts, above-bar placement when colliding, real numbers 177/84/84/36.
- [ ] Callers reserve the above row height; run `npm test`; commit.

### Task 6 (PPTX): layout edits
**Files:** Modify `src/export/theme.js` (statsRow), `src/export/slides/overview.js`, `training.js`, `certificates.js`, tests `src/export/pptx.test.js`.
- [ ] Counter cards: two columns inside one card (label + value left, secondary + delta right); compare heights with the old layout in the render; keep only if smaller.
- [ ] Overview: no extra card; status bar 15% lower; stage rows in `STAGE_ORDER`.
- [ ] All programs: three columns per row; Certificates: images +5-10%, holders by date ascending.
- [ ] Run `npm test`, `npm run build`, `TZ=America/Los_Angeles npx vitest run src/export`; re-render all slides; commit.

### Task 7: finish
- [ ] Remove `placeLegend` from `legendLayout.js` and its imports; run everything; report; ask for deploy.
