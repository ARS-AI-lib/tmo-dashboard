# Legend standard, Top 3 medals, Certificate by, PPTX layout round (approved 2026-12-14)

## Intent
Make the dashboard and the PPTX calmer and more consistent: one legend standard for every segment bar (web and PPTX), clearer rank badges, a leaner AI-SDLC and Certificate page, and a tighter PPTX. Approved by the user in chat.

## Approach (my call, stated)
Two waves, each tested before moving on: (1) the shared legend standard on web and PPTX; (2) the remaining page edits. Subagent-assisted, test-first. Nothing is deployed until the user says so.

## Wave 1: legend standard
- `placeLegendRows` (src/lib/legendLayout.js, done and tested) is the only placement rule: dot at the segment start; below the bar; flipped (text left of the dot) if it would pass the bar end; above the bar if that collides; extra rows only when both are full. The old `placeLegend` and the PPTX nudge rule (MAX_NUDGE) are removed.
- PPTX (src/export/segmentBar.js): label 10 -> 8pt, value 12 -> 10.5pt, share 9.5 -> 8pt; legend floor in tests 8pt; callers (overview, Wolfy) reserve space for an above-bar row.
- Web (src/components/SegmentBar.jsx + pages.css): same rule with an above row; label `--fs-2xs`, numbers `--fs-xs`, share `--fs-2xs`.

## Wave 2: web
- AI-SDLC: remove the "กำลังพัฒนา" KPI card; compact the "สถานะรวม" card (smaller padding and fonts); Top 3 rank badges gold / silver / bronze; stage rows ordered Initiation, Discovery, Design, Build, Test, Deployment, Post Development (label kept as in the data).
- Medal tokens (new, recorded in docs/design/system-spec.json before tokens.css): gold bg FBE9A8 / fg 6B4E00, silver bg E4E9F0 / fg 364255, bronze bg F4D9C2 / fg 76400F; text on them passes AA.
- Pilot: " · " between the % and the ratio in heatmap cells.
- Certificate: heading "แยกตามผู้ให้บริการ" -> "Certificate by" with the cert logo(s) of each provider; remove the "N ประเภท certificate" caption and the small logo strip; holders two per row, proof image larger, card height up to +25%; holders sorted by date, oldest first.

## Wave 2: PPTX
- Counter cards: try two columns inside one card (label and value left, secondary and delta right); keep it only if it is smaller and reads better than the current layout.
- AI-SDLC: status bar 15% lower; stage rows in the order above.
- All programs: three columns per row.
- Certificate: images 5-10% larger; holders sorted by date, oldest first.

## Non-goals
No change to data, Firestore rules or functions. No renaming of the data stage "Post Development". No new colours other than the three medal pairs.

## Left to the builder
Exact paddings and sizes that make the above fit; deciding the counter-card 2-column result after comparing both layouts.
