# Training PPTX slide flow (approved 2026-12-15)

## Intent
Make the Training section of the PPTX read as one continuous story instead of a flat, user-picked list of slides, and stop producing a slide for a course that has nothing new to show.

## Rules (user-approved)
1. Order: Agile coach overview (grid, max 3 cards/row, a partial last row is not stretched) → for each Agile coach program, in its existing order: an overview+journey slide **only if** the program has a cover image or at least one journey step → a schedule slide **only if** the program has a schedule rule. Then the same sequence for Tech coach.
2. A course with no cover image and no journey steps gets no dedicated overview slide (it is still represented, with its KPIs, in its coach's overview grid).
3. ExportModal: the per-program picker is removed. Two toggles replace the four old ids: "Training · Agile coach" and "Training · Tech coach"; each expands to its own ordered sequence automatically from the data above.

## Current state (recon)
- `src/export/pptx.js` SLIDE_IDS today: `training-overview` (Tech-only overview+journey, one per Tech program, always generated), `training-schedule` (Tech-only, per program with a schedule rule), `training-all` (one slide mixing both coaches), `training-agile` (Agile-only overview grid).
- None of the 6 real programs on production currently has a cover image, a journey step, or a schedule rule, so with rule 2 the Training section of a live export currently reduces to the two overview grids only — expected and fine.

## Non-goals
No change to the web app, to `trainingOverviewSlide`'s own layout, or to the grid card layout beyond what already ships (3/row, no stretch).

## Left to the builder
Exact function names and the SLIDE_IDS entries that replace the four old training ids (`training-agile` / `training-tech`, each a multi-slide group); keeping `countSlides`/`planSlides`/`collectImagePaths`/`slideAvailability` consistent with the new ids.
