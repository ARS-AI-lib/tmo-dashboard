# Tech coach = external learning-plan page (approved 2026-12-15)

## Intent
The AI for Business learning-plan page (https://ai-business-learning-plan-2026.lyricalhyssop3.chatgpt.site/) is now the source of truth for Tech coach. The dashboard shows it instead of its own Tech coach data and stops managing class schedules itself.

## Decisions (user-approved)
- Remove schedule management: no "ตารางเรียน" item in Manage, no schedule sheets in the Excel templates (old files with those sheets still import, as legacy sheets), no "ตารางเรียน" toggle on the web, no schedule slides built from our data in the PPTX. Stored schedule data is not deleted.
- Web, Training > Tech coach: shows the external page in an iframe, content only: the page's own header (`.masthead`, 71px, 62px when the frame is narrower than 700px; not sticky) is cropped off by offsetting the iframe inside an overflow-hidden wrapper. The external page allows framing (no X-Frame-Options / frame-ancestors).
- PPTX, Tech coach: screenshots of the external page taken automatically at export time, content only (header hidden): one set for `#overview`, one for `#schedule`. A section taller than one slide is split into several slides. If the capture fails, the export continues without those slides and the modal shows a warning.
- Capture runs server-side: new callable `tmoCaptureTechCoach` (functions codebase `tmo`, puppeteer-core + @sparticuz/chromium, 2GiB, 120s, any signed-in viewer), viewport 1280px wide, waits for network idle, hides `.masthead`, returns PNG chunks (base64) per section plus `capturedAt`.

## My calls
- The Tech coach PPTX sequence becomes: overview screenshot slide(s) then schedule screenshot slide(s); the Tech grid slide is dropped (it would show only AI for Business). Agile coach is unchanged except it no longer gets schedule slides.
- The URL is a constant shared by web and function (`TECH_COACH_URL`), not an editable setting.
- Footer of screenshot slides: 'ภาพจากแผนอบรม AI for Business ณ <time> น.'

## Risks
- The external page is outside our control; layout or availability changes break the frame/capture (fallback = warning, export still works).
- Export gets slower (cold start of the capture function ~10-20s).
