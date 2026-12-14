# CLAUDE.md — TMO Performance Dashboard

> Repo guide for Claude Code sessions. Sibling of the AI Agent Library (`../agent-library`); shares the GCP project but NOT its data.
> Spec: `docs/superpowers/specs/2026-12-02-tmo-dashboard-design.md` (§8 addendum wins over §5) · Plan: `docs/superpowers/plans/2026-12-02-tmo-dashboard.md` · Mockup: `docs/mockups/tmo-mockup.html`

## 1. แอปนี้คืออะไร
เว็บ React + Vite + Firebase สำหรับรายงานผล TMO (AI-SDLC Overview, Pilot Teams, Training, Wolfy Roadmap, TMO Roadmap, AI Certificate) พร้อม Manage (editor+), Import/Export Excel, Export PPTX และ snapshot รายสัปดาห์ ภาษา UI = ไทย
- Login: Google SSO, เฉพาะ `@arise.tech` / `@infinitaskt.com` + `email_verified` (ไม่รับ `@krungthai.com`) — บังคับทั้ง client, rules, functions

## 2. Stack & layout
- Hosting target `tmo` (site `wolfy-tmo`) · Firestore named DB **`tmo-dashboard`** (ไม่ใช่ `(default)`, ไม่ใช่ `ai-agent-lib`) · Storage target `assets` (bucket `wolfy-tmo-assets`) · Functions codebase `tmo` (asia-southeast1) · GCP project **`wolfy-481609` (แชร์กับแอปอื่น)**
- `src/lib` pure logic + firebase init (`sections.js`, `concurrency.js`, `images.js`, `viewModels*.js`, `scores.js`, `schedule*.js`) · `src/hooks` (`useCurrent`, `useSectionForm`, `useSnapshots`, `useAuthRole`, `useAiSdlc`)
- `src/pages` หน้า report; `src/pages/manage` ฟอร์มแก้ข้อมูล + Users/Snapshots admin · `src/report` เลือก current/snapshot ที่จะดู · `src/import` Excel -> section (`parse.js`, `template.js`, `sheets.js`, `importRun.js`, `ImportPage.jsx`) · `src/export` PPTX (pptxgenjs, lazy) + Excel export
- `functions/lib` logic ของ functions (`aiSdlc`, `snapshot`, `guard`), `functions/index.js` = `tmoAiSdlcSummary`, `tmoTakeSnapshot`, `tmoWeeklySnapshot` · `scripts/` (`seed-admin.js`, `export-sample.mjs`) · `tests/rules.test.js` rules tests

## 3. Data model (Firestore `tmo-dashboard`)
- `current/{pilot|training|wolfy|tmoRoadmap|certificates|downloads}` 1 doc ต่อ section (+ `updatedAt`, `updatedBy`)
- `snapshots/{id}` สำเนา read-only ของทุก section ณ เวลานั้น — **client ห้ามสร้าง/แก้ snapshot** (rules ปฏิเสธ); สร้างผ่าน function `tmoTakeSnapshot` / schedule `tmoWeeklySnapshot` (ศุกร์ 18:00 Asia/Bangkok) เท่านั้น
- `users/{email}` -> `{role}`
- Roles: `viewer` < `editor` < `admin`. editor แก้ข้อมูล/อัปโหลดรูป/Import; admin จัดการ users + snapshots. Storage rules ตรวจ role ไม่ได้ (accepted risk) จึงบังคับ editor ฝั่ง client; objects เป็น write-once (create/read/delete เท่านั้น ไม่มี update)

## 4. Deploy — โปรเจกต์แชร์! (กฎเหล็ก)
- **ห้ามรัน `firebase deploy` เปล่าๆ เด็ดขาด** และห้าม `--only functions` / `--only hosting` / `--only firestore` / `--only storage` แบบไม่ระบุ target; unscoped deploy อาจลบ functions/rules/sites ของแอปอื่นใน `wolfy-481609`
- คำสั่งที่ใช้ได้ (ทุกคำสั่งต้องมี `--project wolfy-481609`):
  - `npm run build && npx firebase-tools deploy --only hosting:tmo --project wolfy-481609`
  - `npx firebase-tools deploy --only firestore:tmo-dashboard --project wolfy-481609`
  - `npx firebase-tools deploy --only storage:assets --project wolfy-481609`
  - `npx firebase-tools deploy --only functions:tmo --project wolfy-481609`
- รัน `npx firebase-tools functions:list --project wolfy-481609` ก่อนและหลังทุกครั้งที่แตะ functions; ถ้า CLI ถามลบ function ใด ตอบ **N** เสมอ
- ลอง preview ก่อน: `npx firebase-tools hosting:channel:deploy <name> --only tmo --project wolfy-481609`
- Production deploy ต้องให้ผู้ใช้ยืนยันก่อนทุกครั้ง · `firebase.json` มี test (`src/lib/firebaseConfig.test.js`) กันไม่ให้ unscope; hosting ส่ง security headers แล้ว (CSP ยังไม่ใส่ ต้องทดสอบ Auth popup/Google Fonts ก่อน)

## 5. First-run (ครั้งแรกบนโปรเจกต์จริง)
1. สร้าง Firestore DB `tmo-dashboard`, bucket `wolfy-tmo-assets`, Hosting site `wolfy-tmo` + apply target (`tmo`, `assets`)
2. Auth > Authorized domains เพิ่ม `wolfy-tmo.web.app`
3. ตั้ง CORS ของ bucket ให้ origin นี้ (ให้ export PPTX ดึงรูปได้)
4. เปิด Cloud Scheduler API (สำหรับ `tmoWeeklySnapshot`)
5. deploy ตามข้อ 4 แล้วสร้าง admin คนแรก: `node scripts/seed-admin.js <email> --yes` (`--db` รับเฉพาะ `tmo-dashboard`)

## 6. Testing
- `npm test` (vitest, ทุก logic/format ต้องไม่ขึ้นกับ timezone — ลอง `TZ=America/Los_Angeles npx vitest run`)
- `npm run test:rules` ต้องมี Firebase emulator + JDK ที่ `~/.local/jdk-21*` (Firestore :8080, Storage :9199); ถ้ามี emulator รันอยู่แล้วให้ตั้ง `FIRESTORE_EMULATOR_HOST` และ `FIREBASE_STORAGE_EMULATOR_HOST` แล้วรัน `npx vitest run -c vitest.rules.config.js`
- `npm run build` ต้องผ่านก่อน commit · dev: `VITE_USE_EMULATOR=1 npm run dev` (Auth emulator มี DevLogin)

## 7. Design language v2 & tokens (กฎเหล็กของหน้าตา)
- **Source of truth = `docs/design/canvas-v2/System.dc.html`** (เปิดดูได้ที่ `docs/design/canvas-v2/_preview/System.html`) สกัดเป็นข้อมูลที่ `docs/design/system-spec.json` · `src/styles/tokens.css` เก็บค่าเดียวของแอป และ **`src/lib/designConformance.test.js` บังคับให้ทุก token เท่ากับ spec** (สี, radius, shadow, ความสูง control, gradient) ถ้าจะเปลี่ยนดีไซน์: แก้ System.dc.html -> system-spec.json -> tokens.css ตามลำดับ
- **ความหนาแน่น compact (ผู้ใช้อนุมัติ 2026-12-14):** `--h-ctl` 38, `--gap` 12, `--gap-sec` 16, `--pad-card` 18, `--pad-row` 9 และ type scale เล็กลงหนึ่งขั้น บันทึกใน `system-spec.json` → `overrides.tokens` (ต้องระบุค่า System ที่แทนและเหตุผล) conformance test เทียบกับ spec+overrides; สี/radius/shadow ยังเป็นของ System · ใช้ `var(--pad-card)`/`var(--pad-row)` แทน padding 24/14 ตายตัว
- **นอกจาก overrides ข้างบน สิ่งเดียวที่ปรับจาก System ได้ = ขนาดตัวอักษร** ผ่าน scale `--fs-2xs..--fs-2xl/--fs-h1/--fs-num/--fs-display` (ห้ามใช้ font-size ตัวเลข), line-height `--lh-*`, weight `--fw-*`. ฟอนต์ **IBM Plex Sans Thai** (System ระบุ Anuphan + Inter; ใช้ Plex ทั้งชุด = ข้อยกเว้นที่อนุมัติแล้ว)
- **รูปทรง (ทุกที่ต้องผ่าน token ไม่มี literal):** การ์ด `--r-card` 20 + ขอบ `--line2` + `--shadow-card` + padding `--pad-card` 18 · tile/ชิปสถานะ/ไอคอน 44px `--r-tile` 14 · ปุ่ม/ช่องกรอก/แทร็ก segmented `--r-ctl` 12 สูง `--h-ctl` 38 (padding 0 20/0 14) · swatch/heat cell/avatar `--r-sm` 10 · item segmented `--r-seg` 9 สูง `--h-seg` 32 · ป้าย/chip/bar `--r-pill` · legend swatch `--r-xs` 4 · ขอบปุ่มรอง = `--line2`, ขอบ input = `--line`, เส้นแบ่ง = `--line2`, แถบตารางหัว `--sf2`, **ห้ามแถบสีที่ขอบซ้าย**
- **สี:** ใช้ var เท่านั้น ห้าม hex/rgb ใน CSS นอก tokens.css (`tokens.test.js` + conformance บังคับ); สถานะ = `--st-*` (ชุดเดียวกับ AI Agent Library), ความหนาแน่น = heat `--h0..--h4`/`--hf0..--hf4`, ม่วง = โหมดรอบที่บันทึก/เทียบรอบเท่านั้น (ห้ามเป็นสีกราฟ), ส้ม = In Progress/ต้องติดตามเท่านั้น, เขียว/แดง = ส่วนต่างและสถานะเท่านั้น
- **Contrast (ค่าสี System คงเดิม ห้ามเข้มขึ้น):** `--mu` (#8392A8) ไม่ผ่าน AA ทุกพื้น จึง **ห้ามเป็นสีข้อความ** (ใช้ `--tx2`; `--mu` เหลือเฉพาะตัวคั่น/ลูกศร ตาม allowlist ใน test) · ข้อความบนพื้น `--ok-bg`/`--bad-bg`/`--h3` ที่คู่สี System ไม่ผ่านใช้ `--tx`; ข้อความ "ดีขึ้น" บนพื้นขาวใช้ `--st-ready`, ข้อความ error บนพื้นขาวใช้ `--bad` · ค่าในช่อง heat = ตัวหนา 20px (large text) เพื่อให้คู่ `--hf0/--h0` และ `--hf3/--h3` ผ่าน 3:1 · ตาราง contrast อยู่ใน `tokens.test.js` (4.5:1 ปกติ, 3:1 เฉพาะ large)
- **ตัวเลขความพึงพอใจ** ทุกหน้าใช้ `satTone(level)` (`lib/satLabel.js`) -> `.tmo-sat-num` ตัวหนา: ดีมาก `--st-ready` / ดี `--accent` / ควรปรับ `--watch-fg` / ไม่มีข้อมูล `--tx2`; ห้ามเป็นสีหมึก `--tx` ส่วน `/ 4` คง muted
- CSS class ใช้ prefix `.tmo-` เท่านั้น · token ใหม่ต้องมีใน system-spec.json ก่อน (ห้ามมี token ซ้ำ/ใกล้เคียงกัน) · ไอคอน Lucide เส้น 1.75 อยู่ในพื้น tile สีอ่อน
- **ห้าม:** letter-spacing กับตัวอักษรไทย · emoji หรือไอคอนวาดมือ · ประโยคที่ใช้ em dash · แถบสีที่ขอบซ้ายของการ์ด · ภาพประกอบตกแต่ง

## 8. Conventions
- `await saveSection(...)` ใน try/catch เสมอ แล้วโชว์ error ภาษาไทย; ฟอร์มส่ง `expectedUpdatedAt` (optimistic concurrency, error code `stale`); Import ก็ส่ง `expectedUpdatedAt` ที่จับตอน parse
- `uploadImage` คืน `storagePath` ที่ unique — เก็บค่านี้; **ห้ามลบไฟล์ที่ snapshot ใดๆ ยังอ้างอิง** (อัปโหลดใหม่ -> save -> ค่อยลบของเก่า)
- วันที่เป็น string `yyyy-mm-dd`; เวลา/สัปดาห์ใช้ Asia/Bangkok คงที่ UTC+7 (ไม่ใช้ timezone ของเครื่อง)
- ห้ามแตะ DB/function ของ AI Agent Library (`ai-agent-lib`) นอกจากอ่านใน `tmoAiSdlcSummary`
- แก้ไฟล์โดย overwrite ทั้งไฟล์ ไม่ append (`>>`)
