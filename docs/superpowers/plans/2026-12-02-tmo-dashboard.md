# TMO Performance Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เว็บ Dashboard ของ TMO 6 หน้า (AI-SDLC, ผลการ Pilot, Training, Wolfy Roadmap, TMO Roadmap, AI Certificate) ที่ทีมแก้สถานะล่าสุดผ่านฟอร์ม/Excel/อัปโหลดรูป, ถ่าย snapshot รายสัปดาห์, ดูรายงานตามงวด + เทียบ 2 รอบ, export .pptx

**Architecture:** React+Vite SPA บน Hosting site `wolfy-tmo` · Firestore named DB `tmo-dashboard` เก็บ `current/{section}` (1 doc ต่อ section) + `snapshots/{id}` · Cloud Functions codebase `tmo` (asia-southeast1) คำนวณ AI-SDLC summary จาก DB `ai-agent-lib` และถ่าย snapshot · รูปเก็บ bucket `wolfy-tmo-assets`

**Tech Stack:** React 19, Vite, firebase 12, vitest, SheetJS (`xlsx` จาก `https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`), pptxgenjs, nanoid, firebase-functions v5 (Node 22, ESM), firebase-admin 12, @firebase/rules-unit-testing

**Spec:** `docs/superpowers/specs/2026-12-02-tmo-dashboard-design.md` (§1–7 + **Addendum §8 มีผลเหนือ §5 เมื่อขัดกัน**) · **Visual reference:** `docs/mockups/tmo-mockup.html` (v6 — ใช้ layout/สี/copy ตามนี้)

## Global Constraints
- GCP project `wolfy-481609` · DB `tmo-dashboard` · Hosting target `tmo` → site `wolfy-tmo` · bucket `wolfy-tmo-assets` · region `asia-southeast1`
- Auth: Google SSO, domain `arise.tech`, `infinitaskt.com` เท่านั้น + `emailVerified === true` — บังคับที่ client, rules, functions
- Roles: `viewer` < `editor` < `admin` จาก `users/{email lowercase}` · ไม่มี doc = ไม่มีสิทธิ์
- ทุก function ขึ้นต้น `tmo` · `firebase.json` functions `"codebase": "tmo"` · **ห้าม deploy unscoped** — ใช้ `--only functions:tmo` / `hosting:tmo` / `firestore:rules` / `storage:assets` เท่านั้น · ทุก deploy ขอ confirm ผู้ใช้ก่อน
- งวด: ปีปฏิทิน, Q1 = ม.ค.–มี.ค., สัปดาห์ จันทร์–อาทิตย์, timezone `Asia/Bangkok` (UTC+7 คงที่)
- Snapshot อัตโนมัติ: ศุกร์ 18:00 Asia/Bangkok · data ใน snapshot แก้ไม่ได้ (admin แก้ label/ลบได้)
- คะแนน: max ∈ {4,5} · validate 0 ≤ score ≤ max · ค่าเฉลี่ยรวม = mean(score/max×4) · ป้าย satisfaction: ≥ 90% ของ max = "ดีมาก" (เขียว), ≥ 80% = "ดี" (ฟ้า), < 80% = "ควรปรับ" (ส้ม)
- Adoption % = using/committed · committed = 0 → แสดง "—"
- AI-SDLC: `approvalStatus=='approved' && archived!==true`, `normalizeProgress()`, `phaseForProgress()`, `getType()` — คัดลอกจาก agent-library ห้ามเขียน logic ใหม่
- รูป: png/jpg/webp ≤ 10 MB · รูปอัปโหลดผ่านเว็บเท่านั้น (Excel ไม่รับรูป) · ห้ามลบไฟล์ใน Storage ที่ snapshot ใดยังอ้าง `storagePath`
- Visual (spec §8.6): tokens `--bg #F4F6FB --sf #FFFFFF --sf2 #EEF1F8 --line #DDE3F0 --line2 #E8ECF5 --tx #1A2138 --tx2 #5B6680 --mu #66718C --accent #3B6FE0 --navy #1A2138` · heatmap `--h0 #EEF1F8 --h1 #D6E2FB --h2 #9DB9F2 --h3 #5B86E6 --h4 #2550B8` · status Ready/Released `#1F8A5B`, Pilot/Developing `#3B6FE0`, In Progress `#E0A82F`, To Do/Upcoming `#B4BCCE` · font `IBM Plex Sans Thai` · CSS prefix `.tmo-`
- ห้าม: letter-spacing กับข้อความไทย, emoji/ไอคอน SVG วาดเอง, แถบสีซ้ายการ์ด, em-dash ในประโยค UI, ภาพตกแต่ง
- ห้าม append ไฟล์ด้วย `>>`

## Plan decision (deviation from spec §5.2)
เก็บ **1 document ต่อ section** (`current/pilot`, `current/training`, …) ที่มี array ข้างใน แทน collection ต่อรายการ — ข้อมูลหลักสิบรายการ, import เขียนทับ section แบบ atomic, snapshot = copy docs ตรงๆ · ทุก item มี `id` (nanoid) คงที่

## Shared types
```js
// current/pilot
{ stages: string[],   // ['Initiation','Discovery','Design (HLD, requirement)','Development','Test','Deployment','Contribution']
  teams: [{ id, name, order, maturityBefore, maturityAfter,            // 'Individual uses'|'Team uses'
            actualAdoption:{used,total}|null, packageAdoptionPct, satisfaction:{score,max},
            stages:[{ stage, totalSkills, committed, using, evidence, notes, owner }] }] }
// current/training
{ programs: [{ id, name, subtitle, dateText, order, scoreMax, headline, targetLearners,
               cover: Image|null,
               sessions:[{ id, date, attendees, respondents, score }],
               journey:[{ id, stepNo, phase, title, description, duration, format, image: Image|null }],
               schedule: { rule:{ startDate, endDate, weekdays:number[] /*1=Mon*/, batchesPerDay, totalBatches, seatsPerBatch }|null,
                           holidays:[{ date, type:'Holiday'|'NoClass', label }],
                           overrides:{ [batchCode]: { date?, seats?, status?:'Scheduled'|'Done'|'Cancelled', note? } } } }],
  globalHolidays:[{ date, type, label }] }
// current/wolfy
{ currentVersion, highlight, features:[{ id, release, name, description, status:'Released'|'Developing'|'Upcoming', quarter }] }
// current/tmoRoadmap
{ image: (Image & { caption })|null }
// current/certificates
{ types:[{ id, name, provider, logo: Image|null }],
  holders:[{ id, typeId, holder, date, credentialUrl, photo: Image|null, proof: Image|null }] }
// current/downloads
{ items:[{ name, count }] }          // total + Top 5 คำนวณ
// Image
{ storagePath, uploadedAt, uploadedBy }
// snapshots/{id}
{ takenAt, takenBy:'system'|email, label, kind:'auto'|'manual',
  data:{ pilot, training, wolfy, tmoRoadmap, certificates, downloads, aiSdlc } }
// aiSdlc
{ agents, skills, processes, total, status:{ru,pilot,ip,td},
  stages:[{ phase:'DISCOVERY'|'DEVELOPMENT'|'POST DEV', stage, sampleProcess, ru, pilot }] }
```
Storage paths: `training/{programId}/cover.{ext}`, `training/{programId}/journey/{stepId}.{ext}`, `roadmap/{nanoid}.{ext}`, `certs/types/{typeId}.{ext}`, `certs/holders/{holderId}/{photo|proof}-{nanoid}.{ext}`

## Review Focus
1. **Import Excel ที่หัวคอลัมน์ผิด/แถวว่าง/ตัวเลขเป็น string ("58%", "3.8/4")** → error ระบุ sheet+แถว, ไม่เขียนลง DB (Task 7)
2. **เลือกงวดที่ไม่มี snapshot** → "ไม่มีข้อมูลรอบนี้" ไม่ fallback ไป live เงียบๆ (Task 3)
3. **Snapshot ข้ามเที่ยงคืน UTC vs Bangkok** → 2026-11-29T20:00Z ตกสัปดาห์ที่เริ่ม 30 พ.ย. (Task 3)
4. **Override ของ batch ที่ชนวันหยุดใหม่หลังแก้ rule** → batch ยังอยู่ตามวัน override แต่ถูก flag `conflict` และแสดงเตือน (Task 4)
5. **แทนที่รูป (TMO Roadmap/cover/cert) ขณะ snapshot เก่ายังอ้างไฟล์เดิม** → ไม่ลบไฟล์ใน Storage, รายงานรอบเก่ายังเห็นรูปเดิม (Task 8)

---

### Task 1: Scaffold, theme tokens, auth gate

**Files:** Create `package.json`, `vite.config.js`, `index.html`, `.gitignore`, `.env.example`, `.firebaserc`, `firebase.json`, `src/main.jsx`, `src/App.jsx`, `src/lib/firebase.js`, `src/lib/auth.js`, `src/hooks/useAuthRole.js`, `src/styles/tokens.css`, `src/styles/base.css`, `src/components/AppNav.jsx` · Test `src/lib/auth.test.js`

**Interfaces — Produces:** `db`, `storage` (`gs://wolfy-tmo-assets`), `functions` (asia-southeast1) · `isAllowedUser(user): boolean` · `roleAtLeast(role, min): boolean` · `useAuthRole(): {user, role, loading}` · `<AppNav active={tabKey}/>` (wordmark "TMO | Performance Dashboard", 6 แท็บ + "จัดการข้อมูล" เฉพาะ editor+)

- [ ] **Step 1:** `npm create vite@latest . -- --template react` · deps `firebase pptxgenjs nanoid <sheetjs tgz>` · dev `vitest @firebase/rules-unit-testing` · script `"test": "vitest run"`
- [ ] **Step 2: test** `auth.test.js`:
```js
expect(isAllowedUser({email:'a@arise.tech', emailVerified:true})).toBe(true)
expect(isAllowedUser({email:'a@INFINITASKT.com', emailVerified:true})).toBe(true)
expect(isAllowedUser({email:'a@krungthai.com', emailVerified:true})).toBe(false)
expect(isAllowedUser({email:'a@arise.tech', emailVerified:false})).toBe(false)
expect(roleAtLeast('editor','viewer')).toBe(true); expect(roleAtLeast(null,'viewer')).toBe(false)
```
- [ ] **Step 3:** `npm test` → FAIL
- [ ] **Step 4:** implement — `firebase.js` ตาม pattern `../agent-library/src/lib/firebase.js` (DB id `tmo-dashboard`, emulator flag `VITE_USE_EMULATOR`) · `useAuthRole` onAuthStateChanged → signOut ถ้าไม่ผ่าน → onSnapshot `users/{email}` · App 3 สถานะ: Login / NoAccess ("ไม่มีสิทธิ์ ติดต่อทีม TMO") / Shell · `tokens.css` = ค่าใน Global Constraints · `AppNav` ตาม mockup
- [ ] **Step 5:** `.firebaserc` targets `hosting.tmo=["wolfy-tmo"]`, `storage.assets=["wolfy-tmo-assets"]` · `firebase.json`:
```json
{ "hosting":[{"target":"tmo","public":"dist","ignore":["firebase.json","**/.*","**/node_modules/**"],"rewrites":[{"source":"**","destination":"/index.html"}]}],
  "firestore":[{"database":"tmo-dashboard","rules":"firestore.rules"}],
  "storage":[{"target":"assets","rules":"storage.rules"}],
  "functions":[{"source":"functions","codebase":"tmo","runtime":"nodejs22"}],
  "emulators":{"auth":{"port":9099},"firestore":{"port":8080},"functions":{"port":5001},"storage":{"port":9199}} }
```
- [ ] **Step 6:** `npm test && npm run build` → PASS
- [ ] **Step 7:** commit `feat: scaffold TMO app with tokens and auth gate`

### Task 2: Firestore + Storage rules

**Files:** Create `firestore.rules`, `storage.rules`, `tests/rules.test.js`, `vitest.rules.config.js` · Modify `package.json` (`test:rules` = `firebase-tools emulators:exec --only firestore,storage "vitest run -c vitest.rules.config.js"` พร้อม JAVA_HOME แบบ agent-library)

**Interfaces — Produces:** `current/*` read viewer+, write editor+ · `snapshots/*` read viewer+, update admin เฉพาะ `label`, delete admin, create ผ่าน function เท่านั้น (client create = deny) · `users/*` read ตัวเองหรือ admin, write admin · storage ทุก path: read/write ผู้ใช้ domain+verified, write ต้อง `contentType` `image/(png|jpeg|webp)` และ `size < 10*1024*1024` (storage rules อ่าน named DB ไม่ได้ → role ตรวจที่ client; บันทึกเป็น accepted risk)

- [ ] **Step 1: tests:** `denies signed-in user without users doc` · `viewer reads current but cannot write` · `editor writes current/pilot` · `client cannot create snapshot` · `admin updates only snapshot label` · `rejects krungthai.com and unverified email` · `storage rejects 11MB image and application/pdf`
- [ ] **Step 2:** `npm run test:rules` → FAIL · **Step 3:** เขียน rules · **Step 4:** PASS ทั้ง 7
- [ ] **Step 5:** commit `feat: firestore and storage rules`

### Task 3: Pure domain logic — periods, compare, scores

**Files:** Create `src/lib/periods.js`, `src/lib/compare.js`, `src/lib/scores.js` + tests

**Interfaces — Produces:**
- `periodRange(kind:'week'|'month'|'quarter'|'year', anchor:Date): {start, end, label}` (label `W48 2026` / `พ.ย. 2026` / `Q4 2026` / `2026`)
- `listPeriods(kind, snapshots): {key,label,start,end}[]` (เฉพาะงวดที่มี snapshot, ใหม่→เก่า) · `pickSnapshot(snapshots, {start,end}): snapshot|null`
- `adoptionPct(using, committed): number|null` · `parseScore(v, defaultMax=4): {score,max}` · `avgNormalized(items): number|null` (สเกล 4, 2 ตำแหน่ง) · `satisfactionLevel({score,max}): 'good'|'ok'|'warn'`
- `diffNumber(cur, prev): {delta, dir}|null` · `diffList(cur, prev, key='id'): {added:Set, removed:Item[]}`
- `heatBin(pct:number|null): 'na'|'b0'|'b1'|'b2'|'b3'|'b4'` (null→na, 0→b0, <34→b1, <67→b2, <100→b3, 100→b4)

- [ ] **Step 1: tests:**
```js
periodRange('quarter', new Date('2026-12-02')).label // 'Q4 2026'
periodRange('week', new Date('2026-11-29T20:00:00Z')).start // == 2026-11-30T00:00+07:00
expect(pickSnapshot([{takenAt:new Date('2026-10-05')}], periodRange('month', new Date('2026-11-15')))).toBe(null)
expect(adoptionPct(0,0)).toBe(null); expect(adoptionPct(7,12)).toBeCloseTo(58.33,1)
expect(parseScore('3.8/4.0')).toEqual({score:3.8,max:4}); expect(parseScore(4.83)).toEqual({score:4.83,max:5})
expect(avgNormalized([{score:4.83,max:5},{score:3.8,max:4}])).toBe(3.83)
expect(satisfactionLevel({score:3.6,max:4})).toBe('good'); expect(satisfactionLevel({score:3.5,max:4})).toBe('ok'); expect(satisfactionLevel({score:3.1,max:4})).toBe('warn')
expect(heatBin(null)).toBe('na'); expect(heatBin(0)).toBe('b0'); expect(heatBin(33)).toBe('b1'); expect(heatBin(100)).toBe('b4')
diffList([{id:'a'},{id:'c'}],[{id:'a'},{id:'b'}]) // added {'c'}, removed [{id:'b'}]
```
- [ ] **Step 2–4:** FAIL → implement → PASS · **Step 5:** commit `feat: period, compare and score helpers`

### Task 4: Training schedule generator

**Files:** Create `src/lib/schedule.js` + `src/lib/schedule.test.js`

**Interfaces — Produces:** `generateSchedule(schedule, globalHolidays): { batches:[{code:'B1', date:'yyyy-mm-dd', seats, status, overridden:boolean, conflict:boolean, note}], skipped:[{date,type,label}], byMonth:{[yyyy-mm]:number} }` — เดินวันจาก `startDate` ถึง `endDate`, ข้ามวันที่ไม่อยู่ใน `weekdays` และวันใน holidays (program + global), สร้าง `batchesPerDay` batch ต่อวัน จนครบ `totalBatches` · จากนั้น apply overrides ตาม `code` (override ที่ date ตกวันหยุด → `conflict:true`)

- [ ] **Step 1: tests:** rule `{startDate:'2026-11-30', endDate:'2027-03-08', weekdays:[1,2,3], batchesPerDay:1, totalBatches:38, seatsPerBatch:12}` + holidays 2026-12-07, 2026-12-10, 2026-12-31 → `batches.length===38`, `batches[0]` = `{code:'B1', date:'2026-11-30'}`, ไม่มี batch วันที่ 2026-12-07 · `stops at endDate when totalBatches not reached` · `override moves B5 and keeps code` · `override onto holiday sets conflict` · `Cancelled batch still counted but status Cancelled` · `null rule returns empty batches`
- [ ] **Step 2–4:** FAIL → implement (วันที่เป็น string `yyyy-mm-dd` ตลอด ไม่ใช้ Date ข้าม timezone) → PASS
- [ ] **Step 5:** commit `feat: training schedule generator`

### Task 5: Cloud Functions — AI-SDLC summary + snapshots

**Files:** Create `functions/package.json` (`"type":"module"`, node 22), `functions/index.js`, `functions/shared/{tier,status,agentUtils}.js` (คัดลอกจาก `../agent-library/src/lib/` เฉพาะที่ใช้ + header ระบุ source/วันที่), `functions/lib/{aiSdlc,snapshot,guard}.js`, `functions/scripts/seed-emulator.js` · Test `functions/lib/*.test.js` (vitest root include `functions/lib/**`)

**Interfaces — Produces:**
- `summarizeAiSdlc(agents, processes:{id,name,stage}[]): aiSdlc` (pure) — อ่าน `../agent-library/src/components/DashboardTab.jsx` ~บรรทัด 74–100 และ coverage map ก่อน เพื่อใช้กฎนับเดียวกัน · stage card = process ที่ ru+pilot สูงสุดใน stage · phase mapping: Initiation/Discovery → DISCOVERY, Design/Build/Test → DEVELOPMENT, Deployment/Post Dev → POST DEV
- `buildSnapshot(currentDocs, aiSdlc, meta): snapshot` (pure, ไม่ mutate)
- callable `tmoAiSdlcSummary()` (viewer+) · callable `tmoTakeSnapshot({label})` → `{id}` (editor+, kind 'manual') · scheduled `tmoWeeklySnapshot` `onSchedule({schedule:'0 18 * * 5', timeZone:'Asia/Bangkok'})` label `Auto W<nn> <yyyy>`
- `requireRole(request, min)` — auth + domain + email_verified + role จาก `getFirestore(app,'tmo-dashboard')` → `HttpsError('permission-denied')`

- [ ] **Step 1: tests:** fixture 6 agents (approved/pending/archived, devProgress `"90%"` และ `100`, aiAgent/skillMd ผสม) → นับ agents/skills/status ถูก, ไม่นับ pending/archived, `"90%"` = `90` · `buildSnapshot` มี 7 key และไม่ mutate
- [ ] **Step 2–4:** FAIL → implement → PASS · `node --check functions/index.js`
- [ ] **Step 5:** emulator: seed users (admin/editor/viewer) + current docs จากข้อมูลตัวอย่าง → `tmoTakeSnapshot` viewer = `permission-denied`, editor = `{id}`
- [ ] **Step 6:** commit `feat: tmo functions for ai-sdlc summary and snapshots`

### Task 6: Data hooks + report context + image upload helper

**Files:** Create `src/hooks/{useCurrent,useSnapshots,useAiSdlc}.js`, `src/report/{ReportContext.jsx,ReportBar.jsx,resolveReport.js}`, `src/lib/images.js`, `src/components/ImageSlot.jsx` · Test `src/report/resolveReport.test.js`, `src/lib/images.test.js`

**Interfaces — Consumes:** Task 3, Task 5 callables · **Produces:**
- `useCurrent(): {data, loading}` · `saveSection(section, value): Promise` (+ `updatedAt`, `updatedBy`)
- `useSnapshots(): snapshot[]` · `useAiSdlc(): {data, loading, error}`
- `resolveReport({mode, periodKey, compareKey}, current, aiSdlc, snapshots): {view|null, prev|null, title, isSnapshot}` · `useReport()`
- `validateImage(file): string|null` (error ข้อความไทย) · `uploadImage(path, file): Promise<Image>` · `safeDeleteImage(storagePath, snapshots): Promise<boolean>` (ไม่ลบถ้า snapshot ใดอ้าง path — ค้นทั้ง `data` แบบ deep)
- `<ImageSlot image path onChange editable aspect/>` — แสดงรูปหรือช่องว่างพร้อมข้อความกำกับ, ปุ่ม "อัปโหลด"/"แทนที่รูป" เฉพาะ editable
- [ ] **Step 1: tests:** resolveReport (live / งวดไม่มี snapshot → view null / compare → prev) · `validateImage` ปฏิเสธ pdf และ 11 MB · `safeDeleteImage` คืน false เมื่อ snapshot อ้าง path (mock storage)
- [ ] **Step 2–4:** FAIL → implement → PASS
- [ ] **Step 5:** `ReportBar` ตาม mockup (seg ล่าสุด/สัปดาห์/เดือน/ไตรมาส/ปี + งวด + เทียบกับ + บันทึกรอบ + Export) · โหมด snapshot แสดง "Snapshot <วันเวลา> · อ่านอย่างเดียว"
- [ ] **Step 6:** commit `feat: report selection, data hooks, image helpers`

### Task 7: Excel template + import (13 sheets)

**Files:** Create `src/import/{sheets.js,template.js,parse.js,ImportPage.jsx}` · Test `src/import/parse.test.js`

**Interfaces — Consumes:** shared types, Task 3 `parseScore/diffList`, Task 6 `saveSection` · **Produces:**
- `SHEETS` — ตามลำดับและ header ใน spec §8.3 (README, PilotTeams, TeamStages, TrainingPrograms, TrainingSessions, JourneySteps, ScheduleRules, ScheduleHolidays, ScheduleOverrides, WolfyInfo, WolfyFeatures, Certificates [Certificate, Provider, Holder, Date, CredentialUrl], Downloads) พร้อม dropdown lists (Maturity, Stage, ScoreMax 4|5, Holiday type, Override status, Wolfy status, Provider) และคำอธิบายหัวคอลัมน์
- `downloadTemplate(current?)` — สร้างจาก current ถ้ามี (ไม่งั้นใช้ข้อมูลตัวอย่างจาก `Data_for_TMO_Performance_Report.xlsx` + deck) · หัวคอลัมน์ navy ตัวขาว, font IBM Plex Sans Thai, freeze row 1, README ภาษาไทย 6 ข้อ (ตาม spec §8.3)
- `parseWorkbook(buf, current): {sections:{[name]:{next, added, changed, removed}}, errors:[{sheet,row,message}], warnings:[{sheet,row,message}]}` — match ด้วยชื่อ (trim, lowercase); TeamStages/TrainingSessions/JourneySteps/Schedule* ผูกกับ parent ด้วยชื่อทีม/program; ScheduleHolidays `Program='*'` → globalHolidays; warning เมื่อชื่อ removed กับ added คล้ายกัน (Levenshtein ≤ 2)
- [ ] **Step 1: tests:** `rejects bad header` · `skips blank rows` · `parses '3.8/4.0' and '58%'` · `score above max is error` · `using above committed is error` · `keeps id on case-insensitive match` · `TeamStages for unknown team is error` · `missing sheet leaves section untouched` · `weekdays 'Mon,Tue,Wed' → [1,2,3]` · `holiday with Program * goes global` · `similar-name remove+add yields warning` · `template round-trip: downloadTemplate(sample) then parseWorkbook gives no changes`
- [ ] **Step 2–4:** FAIL → implement → PASS
- [ ] **Step 5:** `ImportPage` ตาม mockup screen "Import Excel": ไฟล์ → errors (section ที่มี error ถูก disable) → preview ต่อ section (+ / ~ / −) + warnings → checkbox → ยืนยัน → `saveSection`
- [ ] **Step 6:** commit `feat: excel template and import with preview`

### Task 8: Dashboard pages

**Files:** Create `src/pages/{OverviewPage,PilotPage,TrainingPage,TrainingSchedule,WolfyPage,TmoRoadmapPage,CertificatesPage}.jsx`, `src/components/{KpiRow,Delta,Heatmap,StatusBar}.jsx`, `src/lib/viewModels.js`, `src/styles/pages.css` · Modify `src/App.jsx` · Test `src/lib/viewModels.test.js`

**Interfaces — Consumes:** Task 3, 4, 6 · **Produces (viewModels, ใช้ซ้ำใน Task 10):** `overviewVM(aiSdlc, downloads)` · `pilotVM(pilot, prevPilot?)` → `{teams, metrics[], heat:[{stage,totalSkills,cells:[{pct,used,committed,bin,delta}]}], totals, summary:{leader, emptyStage, watch}}` · `trainingVM(program, globalHolidays)` → `{kpis, journey, schedule:generateSchedule(...), months[]}` · `wolfyVM(wolfy)` → `{byStatus:{Released:[{release,features}],...}, progress}` · `certVM(certs, prevCerts?)` → `{total, byProvider, withProof, groups:[{type, holders:[{...,isNew}]}]}`
- [ ] **Step 1: tests:** `pilotVM` totals = ผลรวม using/committed ทุก stage, cell committed 0 → bin 'na', summary.emptyStage = stage ที่ทุกทีม committed 0 · `trainingVM.months` นับ batch ต่อเดือนตรงกับ schedule · `certVM.withProof` นับ holder ที่มี proof · `certVM` isNew เมื่อไม่มีใน prev · `wolfyVM.progress` = {Released:6, Developing:2, Upcoming:2} กับข้อมูลตัวอย่าง
- [ ] **Step 2–4:** FAIL → implement → PASS
- [ ] **Step 5:** หน้าเว็บตาม mockup v6 แต่ละ screen: AI-SDLC (KPI แถวเดียว ช่อง "Pilot ขึ้นไป" พื้น accent, stack bar สถานะ, phase × process cards, Portal Downloads แก้บนการ์ด) · Pilot (summary row 3 คอลัมน์, team chips navy, maturity pills, satisfaction ป้ายคำ, heatmap + legend + tooltip + แถวรวม) · Training ภาพรวม (hero navy + ImageSlot cover, KPI, journey 4 คอลัมน์ ImageSlot ต่อ step) และ ตารางเรียน (กรอบ 16:9, ปฏิทิน 3+2 + ช่องสรุป, legend) · Wolfy (แถบเวอร์ชัน/ความคืบหน้า, 3 คอลัมน์ขอบบนสีสถานะ) · TMO Roadmap (รูปเดียว + caption; ว่าง → ข้อความ "ยังไม่มีรูป roadmap") · Certificate (KPI, กลุ่มตามประเภท + โลโก้, holder พร้อมรูป/ใบ cert, "+ แนบ")
- [ ] **Step 6:** compare mode: `<Delta>` ทุกตัวเลขหลัก, รายการใหม่ป้าย "ใหม่" · โหมด snapshot ซ่อนปุ่มแก้ทั้งหมด · empty states ทุกหน้า
- [ ] **Step 7:** `npm run dev` + emulator + seed → เปิดครบ 6 หน้า viewer/editor ที่ 1300px และ 390px, console ไม่มี error, เทียบสายตากับ mockup
- [ ] **Step 8:** commit `feat: dashboard pages`

### Task 9: Data management (back office)

**Files:** Create `src/pages/manage/{ManageLayout,PilotForm,TrainingForm,ScheduleForm,WolfyForm,RoadmapForm,CertForm,DownloadsForm,UsersAdmin,SnapshotsAdmin}.jsx` · `scripts/seed-admin.js`

**Interfaces — Consumes:** Task 6 `saveSection`, `ImageSlot`, `safeDeleteImage` · Task 4 `generateSchedule` (preview) · Task 7 `downloadTemplate`, `ImportPage`
- [ ] **Step 1:** `ManageLayout` เมนูซ้ายตาม mockup (ข้อมูล / นำเข้า / Admin) · ไม่มี eyebrow/เส้นฟ้า
- [ ] **Step 2:** ฟอร์ม: Pilot (แท็บทีม, เพิ่ม/ลบ/rename/เรียง, ตาราง stage, inline error "Using มากกว่า Committed") · Training (program, sessions, scoreMax, cover, journey + รูป) · Schedule (rule + holidays + ตาราง batch ที่ generate พร้อมแก้รายตัว → เขียน overrides, conflict แสดงเตือน) · Wolfy · Roadmap (แทนที่/ลบรูป + caption) · Cert (ประเภท + โลโก้, เพิ่มผู้ได้รับ + รูป + ใบ cert + credential URL) · Downloads
- [ ] **Step 3:** Admin: users (เพิ่ม email+role, validate domain, เปลี่ยน role, ลบ) · snapshots (แก้ label, ลบพร้อม confirm, ปุ่ม "บันทึกรอบ")
- [ ] **Step 4:** `scripts/seed-admin.js <email>` — firebase-admin ADC เขียน `users/{email}={role:'admin'}` ลง DB `tmo-dashboard`
- [ ] **Step 5:** ทดสอบกับ emulator: แก้ทุกฟอร์ม → dashboard อัปเดต real-time · แทนที่รูปหลังมี snapshot → ไฟล์เก่ายังอยู่ · viewer ไม่เห็นเมนูจัดการข้อมูล · `npm run test:rules` ยัง PASS
- [ ] **Step 6:** commit `feat: data management and admin`

### Task 10: PPTX export

**Files:** Create `src/export/{pptx.js,slides/*.js,ExportModal.jsx}` · Test `src/export/pptx.test.js`

**Interfaces — Consumes:** Task 8 viewModels, Task 6 `useReport` · **Produces:** `buildDeck({view, prev, title, slides:string[], images:{[storagePath]:dataUrl}}): PptxGenJS` · `exportDeck(opts)` → `TMO-Dashboard-<label>.pptx`
- [ ] **Step 1: tests:** ทุกหน้าเลือก = overview, pilot, training-overview, training-schedule (×1 หรือ ×2 ถ้า > 6 เดือน), wolfy, roadmap (0 ถ้าไม่มีรูป), cert · `slides:['pilot']` ได้ 1 · prev null ไม่ throw · schedule 7 เดือนได้ 2 slides
- [ ] **Step 2–4:** FAIL → implement (16:9, `IBM Plex Sans Thai`, native text/shape/table ตาม tokens; heatmap เป็น table cell fill; รูปโหลด `getDownloadURL` → fetch → dataURL; cert ใส่รูปผู้ได้รับ + โลโก้ ไม่ใส่ใบ cert) → PASS
- [ ] **Step 5:** export จริง เปิดใน PowerPoint ตรวจทุก slide อ่านได้ แก้ text ได้ ตรงกับหน้าเว็บ
- [ ] **Step 6:** commit `feat: pptx export`

### Task 11: Provision infra + deploy (confirm กับผู้ใช้ทุกขั้น)

- [ ] **Step 1:** ขอ confirm แล้วสร้าง: `npx firebase-tools hosting:sites:create wolfy-tmo --project wolfy-481609` · `gcloud firestore databases create --database=tmo-dashboard --location=asia-southeast1 --project=wolfy-481609` · `gcloud storage buckets create gs://wolfy-tmo-assets --location=asia-southeast1 --project=wolfy-481609` + link กับ Firebase (Console ถ้า CLI ไม่รองรับ) · เปิด `cloudscheduler.googleapis.com` · ติดสิทธิ์ → แจ้งผู้ใช้ประสาน K.Ko
- [ ] **Step 2:** เพิ่ม `wolfy-tmo.web.app` ใน Auth authorized domains · ตั้ง CORS bucket ให้ origin นี้ (สำหรับ fetch รูปตอน export)
- [ ] **Step 3:** `npx firebase-tools functions:list --project wolfy-481609` บันทึกรายชื่อก่อน deploy
- [ ] **Step 4:** `--only firestore:rules` (ตรวจ output ว่าเป็น DB `tmo-dashboard`) และ `--only storage:assets`
- [ ] **Step 5:** `--only functions:tmo` → `functions:list` ซ้ำ ยืนยัน function เดิมครบ + `tmo*` 3 ตัว
- [ ] **Step 6:** `node scripts/seed-admin.js tinnapat.p@arise.tech` · ดาวน์โหลด template → import ข้อมูลตัวอย่าง · อัปโหลดรูปตัวอย่าง
- [ ] **Step 7:** `npm run build` → `hosting:channel:deploy preview --only tmo` → ผู้ใช้ตรวจ → `deploy --only hosting:tmo`
- [ ] **Step 8:** smoke: login, 6 หน้า, บันทึกรอบ, เทียบ, export pptx · เขียน `CLAUDE.md` ของ repo (กฎ deploy scoped, tokens, ห้ามทำ) · commit `chore: deploy config and repo guide`
