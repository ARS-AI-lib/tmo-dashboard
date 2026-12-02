# TMO Performance Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** เว็บ Dashboard ของ TMO (6 หน้าตาม deck) ที่ทีมแก้สถานะล่าสุดผ่านฟอร์ม/Excel/อัปโหลดรูป, ถ่าย snapshot รายสัปดาห์, ดูรายงานตามงวด + เทียบ 2 รอบ, export .pptx

**Architecture:** React+Vite SPA บน Hosting site ใหม่ `wolfy-tmo` · Firestore named DB `tmo-dashboard` เก็บ `current/{section}` (สถานะล่าสุด) + `snapshots/{id}` · Cloud Functions codebase `tmo` (region asia-southeast1) คำนวณ AI-SDLC summary จาก DB `ai-agent-lib` และถ่าย snapshot · รูปเก็บ bucket `wolfy-tmo-assets`

**Tech Stack:** React 19, Vite, firebase 12, vitest, SheetJS (`xlsx` จาก cdn.sheetjs.com 0.20.3), pptxgenjs, firebase-functions v5 (Node 22, ESM), @firebase/rules-unit-testing

**Spec:** `docs/superpowers/specs/2026-12-02-tmo-dashboard-design.md`

## Global Constraints
- GCP project `wolfy-481609` · Firestore DB `tmo-dashboard` · Hosting target `tmo` → site `wolfy-tmo` · bucket `wolfy-tmo-assets` · region `asia-southeast1`
- Auth: Google SSO, domains `arise.tech`, `infinitaskt.com` เท่านั้น + `emailVerified === true` — บังคับที่ client, rules, functions
- Roles: `viewer` < `editor` < `admin` จาก `users/{email}` (email lowercase) — ไม่มี doc = ไม่มีสิทธิ์
- ทุก function ชื่อขึ้นต้น `tmo` · `firebase.json` functions ใช้ `"codebase": "tmo"` · **ห้าม deploy แบบ unscoped** — ใช้ `--only functions:tmo` / `hosting:tmo` / `firestore:rules` / `storage` เท่านั้น
- ทุก deploy ขอ confirm ผู้ใช้ก่อน (production เสมอ)
- งวด: ปีปฏิทิน, Q1=ม.ค.–มี.ค., สัปดาห์ จันทร์–อาทิตย์, timezone `Asia/Bangkok`
- Snapshot อัตโนมัติ: ทุกศุกร์ 18:00 Asia/Bangkok · snapshot ห้ามแก้ data (admin แก้ label/ลบได้)
- คะแนน: max ∈ {4,5} ต่อ program/ทีม · validate 0 ≤ score ≤ max · ค่าเฉลี่ยรวม = mean(score/max×4)
- Adoption % = using/committed; committed=0 → แสดง "–" (ไม่ใช่ NaN/#DIV/0!)
- AI-SDLC นิยามตาม agent-library Dashboard tab: `approvalStatus=='approved' && archived!==true`, progress ผ่าน `normalizeProgress()`, bucket ผ่าน `phaseForProgress()`, type ผ่าน `getType()` — คัดลอกไฟล์ ห้ามเขียน logic ใหม่
- รูป: png/jpg/webp ≤ 10 MB
- UI copy ไทย/อังกฤษผสมตาม deck · font `IBM Plex Sans Thai`
- ห้าม append ไฟล์ด้วย `>>` · CSS prefix `.tmo-`

## Plan decision (deviation from spec §5.2)
Spec เขียน `pilotTeams/{teamId}`, `programs/{id}`, `certificates/{id}` เป็น collection — แผนนี้เก็บ **1 document ต่อ section** (`current/pilot`, `current/training`, ...) ที่มี array ข้างใน เพราะข้อมูลเล็ก (หลักสิบรายการ), import เขียนทับทั้ง section แบบ atomic ได้ด้วย write เดียว, และ snapshot = copy doc ทั้งหมดตรงๆ · ทุก item มี `id` (nanoid) คงที่เพื่อรองรับ rename ผ่านฟอร์ม

## Shared types (อ้างอิงทุก task)
```js
// current/pilot
{ stages: string[],   // default ['Initiation','Discovery','Design (HLD, requirement)','Development','Test','Deployment','Contribution']
  teams: [{ id, name, order, maturityBefore, maturityAfter,
            actualAdoption:{used,total}, packageAdoptionPct, satisfaction:{score,max},
            stages:[{ stage, totalSkills, committed, using, evidence, notes, owner }] }] }
// current/training
{ programs: [{ id, name, subtitle, dateText, order, scoreMax, sessions:[{date, attendees, respondents, score}] }] }
// current/wolfy
{ currentVersion, highlight, features:[{ id, release, name, description, status:'Released'|'Developing'|'Upcoming', quarter }] }
// current/tmoRoadmap
{ images:[{ id, storagePath, caption, order }] }
// current/certificates
{ items:[{ id, certName, provider, holder, date }] }
// current/downloads
{ total, top:[{ name, count }] }
// snapshots/{id}
{ takenAt: Timestamp, takenBy: 'system'|email, label, kind:'auto'|'manual',
  data:{ pilot, training, wolfy, tmoRoadmap, certificates, downloads, aiSdlc } }
// aiSdlc (from tmoAiSdlcSummary)
{ agents, skills, processes, total, status:{ru,pilot,ip,td},
  stages:[{ stage, sampleProcess, ru, pilot }] }   // stage = sdlcProcesses.stage
```

## Review Focus
1. **Import ไฟล์ Excel ที่หัวคอลัมน์ผิด/มีแถวว่าง/ตัวเลขเป็น string ("90%", "3.8/4.0")** → ต้องแจ้ง error ระบุ sheet+แถว ไม่เขียนอะไรลง DB (Task 6 test `rejects bad header`, `parses '3.8/4.0'`, `skips blank rows`)
2. **เลือกงวดที่ไม่มี snapshot** (เช่นเดือนก่อนเริ่มใช้ระบบ) → แสดง "ไม่มีข้อมูลรอบนี้" ไม่ crash / ไม่ fallback ไป live เงียบๆ (Task 3 test `returns null when no snapshot in period`)
3. **Snapshot ตอนเที่ยงคืนวันอาทิตย์ (UTC vs Bangkok)** → snapshot 2026-11-29 20:00 UTC = จันทร์ 30 พ.ย. 03:00 ไทย ต้องตกสัปดาห์ใหม่ (Task 3 test `uses Asia/Bangkok week boundary`)
4. **เทียบรอบที่ทีม/program ถูกเพิ่มหรือลบ** → แสดง badge "ใหม่"/"ถูกลบ" ไม่ใช่ ▲ จาก 0 (Task 3 test `marks added and removed items`)
5. **User ที่ login ได้ (domain ถูก) แต่ไม่มี users doc** → เห็นหน้า "ไม่มีสิทธิ์" และ rules ปฏิเสธ read (Task 2 rules test `denies signed-in user without users doc`)

---

### Task 1: Scaffold repo + auth gate

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `.gitignore`, `.env.example`, `.firebaserc`, `firebase.json`, `src/main.jsx`, `src/App.jsx`, `src/lib/firebase.js`, `src/lib/auth.js`, `src/hooks/useAuthRole.js`, `src/styles/theme.css`
- Test: `src/lib/auth.test.js`

**Interfaces:**
- Produces: `db` (DB `tmo-dashboard`), `aiLibDb` ไม่มี (client ไม่อ่าน ai-agent-lib), `storage` (bucket `gs://wolfy-tmo-assets`), `functions` (asia-southeast1) จาก `src/lib/firebase.js` · `isAllowedUser(user): boolean`, `roleAtLeast(role, min): boolean` จาก `src/lib/auth.js` · `useAuthRole(): {user, role:null|'viewer'|'editor'|'admin', loading}`

- [ ] **Step 1:** `npm create vite@latest . -- --template react` แล้วเพิ่ม deps: `firebase pptxgenjs nanoid https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` · dev: `vitest @firebase/rules-unit-testing` · script `"test": "vitest run"`
- [ ] **Step 2: เขียน test** `src/lib/auth.test.js`
```js
expect(isAllowedUser({email:'a@arise.tech', emailVerified:true})).toBe(true)
expect(isAllowedUser({email:'a@INFINITASKT.com', emailVerified:true})).toBe(true)
expect(isAllowedUser({email:'a@krungthai.com', emailVerified:true})).toBe(false)
expect(isAllowedUser({email:'a@arise.tech', emailVerified:false})).toBe(false)
expect(roleAtLeast('editor','viewer')).toBe(true)
expect(roleAtLeast('viewer','editor')).toBe(false)
expect(roleAtLeast(null,'viewer')).toBe(false)
```
- [ ] **Step 3:** `npm test` → FAIL (module not found)
- [ ] **Step 4:** implement `auth.js`, `firebase.js` (pattern เดียวกับ `../agent-library/src/lib/firebase.js` แต่ DB id `tmo-dashboard`, emulator flag `VITE_USE_EMULATOR`), `useAuthRole` (onAuthStateChanged → signOut ถ้า !isAllowedUser → onSnapshot `users/{email.toLowerCase()}`), `App.jsx` มี 3 state: LoginScreen (ปุ่ม Google) / NoAccess ("ไม่มีสิทธิ์ ติดต่อทีม TMO") / Shell (ว่างไว้ก่อน)
- [ ] **Step 5:** `.firebaserc` target `hosting.tmo = ["wolfy-tmo"]`, `storage.assets = ["wolfy-tmo-assets"]` · `firebase.json`:
```json
{ "hosting":[{"target":"tmo","public":"dist","ignore":["firebase.json","**/.*","**/node_modules/**"],"rewrites":[{"source":"**","destination":"/index.html"}]}],
  "firestore":[{"database":"tmo-dashboard","rules":"firestore.rules"}],
  "storage":[{"target":"assets","rules":"storage.rules"}],
  "functions":[{"source":"functions","codebase":"tmo","runtime":"nodejs22"}],
  "emulators":{"auth":{"port":9099},"firestore":{"port":8080},"functions":{"port":5001},"storage":{"port":9199}} }
```
- [ ] **Step 6:** `npm test && npm run build` → PASS / build สำเร็จ
- [ ] **Step 7:** commit `feat: scaffold TMO app with auth gate`

### Task 2: Firestore + Storage security rules

**Files:**
- Create: `firestore.rules`, `storage.rules`, `tests/rules.test.js`, `vitest.rules.config.js`
- Modify: `package.json` (script `test:rules` = `firebase-tools emulators:exec --only firestore,storage "vitest run -c vitest.rules.config.js"` พร้อม JAVA_HOME แบบเดียวกับ agent-library)

**Interfaces:**
- Produces: rules ที่ทุก task ถัดไปพึ่ง — `current/*` read=viewer+, write=editor+ · `snapshots/*` read=viewer+, create=editor+ (ต้อง `kind=='manual'` และ `takenBy==auth.email`), update=admin เฉพาะ field `label`, delete=admin · `users/*` read ตัวเอง หรือ admin, write=admin · storage `tmoRoadmap/**` read=signed-in allowed, write=signed-in allowed + contentType `image/(png|jpeg|webp)` + size < 10MB (role ตรวจซ้ำ client-side; storage rules อ่าน Firestore named DB ข้ามไม่ได้ — `firestore.get` ใช้ได้กับ default DB เท่านั้น จึงจำกัดที่ domain+verified)

- [ ] **Step 1: เขียน tests** (rules-unit-testing, projectId `wolfy-481609`, database `tmo-dashboard`):
`denies signed-in user without users doc` · `viewer reads current but cannot write` · `editor writes current/pilot` · `editor creates manual snapshot with own email` · `editor cannot update snapshot data` · `admin updates only snapshot label` · `rejects krungthai.com and unverified email` · `storage rejects 11MB image and text/plain`
- [ ] **Step 2:** `npm run test:rules` → FAIL
- [ ] **Step 3:** เขียน rules (helper `isAllowed()`, `role()`, `atLeast(r)`)
- [ ] **Step 4:** `npm run test:rules` → PASS ทั้ง 8
- [ ] **Step 5:** commit `feat: firestore and storage rules for tmo-dashboard`

### Task 3: Pure domain logic (periods, compare, scores)

**Files:**
- Create: `src/lib/periods.js`, `src/lib/compare.js`, `src/lib/scores.js`
- Test: `src/lib/periods.test.js`, `src/lib/compare.test.js`, `src/lib/scores.test.js`

**Interfaces:**
- Produces:
  - `periodRange(kind:'week'|'month'|'quarter'|'year', anchor:Date): {start:Date, end:Date, label:string}` (Bangkok; label เช่น `W48 2026`, `พ.ย. 2026`, `Q4 2026`, `2026`)
  - `listPeriods(kind, snapshots:{takenAt:Date}[]): {key,label,start,end}[]` — เฉพาะงวดที่มี snapshot, ใหม่→เก่า
  - `pickSnapshot(snapshots, {start,end}): snapshot|null` — takenAt ล่าสุดในช่วง
  - `adoptionPct(using, committed): number|null`
  - `parseScore(v: string|number, defaultMax=4): {score, max}` (`'3.8/4.0'`→{3.8,4}, `4.83`→{4.83,5} ถ้า >4 และไม่ระบุ max)
  - `avgNormalized(items:{score,max}[]): number|null` (ผลลัพธ์บนสเกล 4, ปัด 2 ตำแหน่ง)
  - `diffNumber(cur, prev): {delta, dir:'up'|'down'|'same'}|null`
  - `diffList(curItems, prevItems, key='id'): {added:Set, removed:Item[]}`

- [ ] **Step 1: tests** รวม:
```js
periodRange('quarter', new Date('2026-12-02')) // start 2026-10-01T00:00+07:00, end < 2027-01-01T00:00+07:00, label 'Q4 2026'
// uses Asia/Bangkok week boundary
periodRange('week', new Date('2026-11-29T20:00:00Z')).start // == 2026-11-30T00:00+07:00
// returns null when no snapshot in period
expect(pickSnapshot([{takenAt:new Date('2026-10-05')}], periodRange('month', new Date('2026-11-15')))).toBe(null)
expect(adoptionPct(0,0)).toBe(null); expect(adoptionPct(7,12)).toBeCloseTo(58.33,1)
expect(parseScore('3.8/4.0')).toEqual({score:3.8,max:4})
expect(avgNormalized([{score:4.83,max:5},{score:3.8,max:4}])).toBe(3.83)
// marks added and removed items
diffList([{id:'a'},{id:'c'}],[{id:'a'},{id:'b'}]) // added has 'c', removed [{id:'b'}]
```
- [ ] **Step 2:** `npx vitest run src/lib` → FAIL
- [ ] **Step 3:** implement (Bangkok = UTC+7 คงที่ ไม่มี DST — คำนวณด้วย offset ไม่ต้องใช้ lib)
- [ ] **Step 4:** PASS
- [ ] **Step 5:** commit `feat: period, compare and score helpers`

### Task 4: Cloud Functions — AI-SDLC summary + snapshots

**Files:**
- Create: `functions/package.json` (`"type":"module"`, node 22, firebase-admin ^12, firebase-functions ^5), `functions/index.js`, `functions/shared/{tier,status,agentUtils}.js` (คัดลอกจาก `../agent-library/src/lib/` — เฉพาะ function ที่ใช้ + header comment ระบุ source และวันที่คัดลอก), `functions/lib/aiSdlc.js`, `functions/lib/snapshot.js`, `functions/lib/guard.js`
- Test: `functions/lib/aiSdlc.test.js`, `functions/lib/snapshot.test.js` (vitest จาก root; config include `functions/lib/**`)

**Interfaces:**
- Consumes: shared types · rules Task 2
- Produces:
  - `summarizeAiSdlc(agents:object[], processes:{id,name,stage}[]): aiSdlc` (pure) — filter approved+!archived; `processes` = จำนวน process ที่มี agent ≥1; stage card = process ที่ ru+pilot สูงสุดของ stage
  - `buildSnapshot(currentDocs:{[section]:obj}, aiSdlc, meta:{takenBy,label,kind}): snapshot` (pure)
  - callable `tmoAiSdlcSummary()` → aiSdlc (viewer+)
  - callable `tmoTakeSnapshot({label})` → `{id}` (editor+, kind 'manual')
  - scheduled `tmoWeeklySnapshot` — `onSchedule({schedule:'0 18 * * 5', timeZone:'Asia/Bangkok'})`, kind 'auto', label `Auto W<nn> <yyyy>`
  - `requireRole(request, min)` ใน guard.js: auth + domain + email_verified + `users/{email}` role (DB `tmo-dashboard` ผ่าน `getFirestore(app,'tmo-dashboard')`) → HttpsError `permission-denied`

> Snapshot ที่ client กดสร้างผ่าน `tmoTakeSnapshot` (ต้องรวม aiSdlc ที่ client ไม่ได้อ่าน) — rule `create` ของ client ใน Task 2 ยังคงไว้เป็น fallback แต่ UI ใช้ callable

- [ ] **Step 1: tests:** fixture 6 agents (approved/pending/archived, devProgress `"90%"` และ `100`, aiAgent/skillMd ผสม, sdlcProcessMapping สองตัว) → assert `agents`, `skills`, `status.ru`, ไม่นับ pending/archived, `"90%"` ตก bucket เดียวกับ `90` · `buildSnapshot` คืน `data` ครบ 7 key และไม่ mutate input
- [ ] **Step 2:** `npx vitest run functions` → FAIL
- [ ] **Step 3:** implement · ก่อนเขียน `summarizeAiSdlc` อ่าน `../agent-library/src/components/DashboardTab.jsx` บรรทัด ~74–100 และ coverage map เพื่อใช้กฎนับ process เดียวกัน
- [ ] **Step 4:** PASS · `node --check functions/index.js`
- [ ] **Step 5:** ทดสอบกับ emulator: `firebase-tools emulators:start --only auth,firestore,functions` + seed ด้วย `functions/scripts/seed-emulator.js` (users admin/viewer + current docs ตัวอย่างจากไฟล์ Excel) → เรียก `tmoTakeSnapshot` ด้วย viewer ได้ `permission-denied`, ด้วย editor ได้ `{id}`
- [ ] **Step 6:** commit `feat: tmo functions for ai-sdlc summary and snapshots`

### Task 5: Data hooks + report context

**Files:**
- Create: `src/hooks/useCurrent.js`, `src/hooks/useSnapshots.js`, `src/hooks/useAiSdlc.js`, `src/report/ReportContext.jsx`, `src/report/ReportBar.jsx`
- Test: `src/report/resolveReport.test.js` + `src/report/resolveReport.js`

**Interfaces:**
- Consumes: Task 3 `periodRange/listPeriods/pickSnapshot` · Task 4 callables
- Produces:
  - `useCurrent(): {data:{pilot,training,wolfy,tmoRoadmap,certificates,downloads}, loading}` (onSnapshot `current/*`)
  - `saveSection(section:string, value:object): Promise` (setDoc + `updatedAt`, `updatedBy`)
  - `useSnapshots(): snapshot[]` (เรียง takenAt desc)
  - `useAiSdlc(): {data, loading, error}` (เรียก callable ครั้งเดียว/โหลดหน้า)
  - `resolveReport({mode:'live'|kind, periodKey, compareKey}, current, aiSdlc, snapshots): {view:data|null, prev:data|null, title}`
  - `useReport()` → ผลของ resolveReport + setters (state ใน ReportContext)
- [ ] **Step 1: tests** `resolveReport`: live → view = current+aiSdlc, prev null · month ไม่มี snapshot → view null · compare → prev = snapshot ที่เลือก
- [ ] **Step 2–4:** FAIL → implement → PASS
- [ ] **Step 5:** `ReportBar` = dropdown โหมด (ล่าสุด/สัปดาห์/เดือน/ไตรมาส/ปี) + งวด + "เทียบกับ" + ปุ่ม "บันทึกรอบ" (editor, prompt label) + ปุ่ม Export (wire ใน Task 9)
- [ ] **Step 6:** commit `feat: report selection and data hooks`

### Task 6: Excel template + import

**Files:**
- Create: `src/import/template.js`, `src/import/parse.js`, `src/import/ImportModal.jsx`
- Test: `src/import/parse.test.js` (fixture xlsx สร้างใน test ด้วย SheetJS `utils.aoa_to_sheet`)

**Interfaces:**
- Consumes: shared types, Task 3 `parseScore`, Task 3 `diffList`, Task 5 `saveSection`
- Produces:
  - `SHEETS` — header ตายตัว:
    `PilotTeams[Team, MaturityBefore, MaturityAfter, AdoptionUsed, AdoptionTotal, PackageAdoptionPct, Satisfaction, SatisfactionMax]`
    `TeamStages[Team, Stage, TotalSkills, Committed, Using, Evidence, Notes, Owner]`
    `Training[Program, Subtitle, DateText, Date, Attendees, Respondents, Score, ScoreMax]`
    `WolfyFeatures[Release, Feature, Description, Status, Quarter]`
    `Certificates[Certificate, Provider, Holder, Date]`
    `Downloads[Name, Count]`
  - `downloadTemplate(current?)` — สร้าง .xlsx จาก current (ถ้ามี) หรือว่าง
  - `parseWorkbook(arrayBuffer, current): {sections:{[section]:{next, added:string[], changed:string[], removed:string[]}}, errors:{sheet,row,message}[]}` — match ด้วยชื่อ (trim, lowercase); item ที่ match ได้คง `id` เดิม; sheet ที่ไม่มีในไฟล์ = ไม่แตะ section นั้น
- [ ] **Step 1: tests:** `rejects bad header` (errors มี sheet+row 1, sections ว่าง) · `skips blank rows` · `parses '3.8/4.0'` · `score above max is error` · `keeps id when name matches case-insensitively` · `percent string '58%' → 58` · `TeamStages for unknown team is error` · `missing sheet leaves section untouched`
- [ ] **Step 2–4:** FAIL → implement → PASS
- [ ] **Step 5:** `ImportModal` (editor): เลือกไฟล์ → แสดง errors (ถ้ามี ปิดปุ่มยืนยัน) → preview ต่อ section (+เพิ่ม/~แก้/−ลบ) พร้อม checkbox เลือก section → ยืนยัน → `saveSection` ทีละ section
- [ ] **Step 6:** ทดสอบ manual กับ template ที่ดาวน์โหลด กรอกข้อมูลจาก `Data_for_TMO_Performance_Report.xlsx` แล้ว import กลับ
- [ ] **Step 7:** commit `feat: excel template and import with preview`

### Task 7: Pages + edit forms

**Files:**
- Create: `src/pages/OverviewPage.jsx`, `PilotTeamsPage.jsx`, `TrainingPage.jsx`, `WolfyRoadmapPage.jsx`, `TmoRoadmapPage.jsx`, `CertificatesPage.jsx`, `src/components/{KpiCard,Delta,EditModal,ImageUploader}.jsx`, `src/styles/pages.css`
- Modify: `src/App.jsx` (Shell: tabs 6 หน้า + ReportBar)
- Test: `src/lib/viewModels.test.js` + `src/lib/viewModels.js`

**Interfaces:**
- Consumes: Task 5 `useReport`, `saveSection` · Task 3 helpers
- Produces: `viewModels.js` — `pilotTable(pilot)`, `trainingSummary(training)` → `{programs, sessions, attendees, avgScore4}`, `certSummary(certs)` → `{total, byCert:[{certName, provider, holders[]}]}`, `downloadsTop5(downloads)` · ใช้ทั้งหน้าเว็บและ PPTX (Task 9)
- [ ] **Step 1: tests** viewModels: `trainingSummary` นับ sessions/attendees รวม, avg ผ่าน `avgNormalized` · `pilotTable` adoption null เมื่อ committed 0 · `certSummary` group ตาม certName
- [ ] **Step 2–4:** FAIL → implement → PASS
- [ ] **Step 5:** หน้าเว็บ layout ตาม deck (slide 1,2,3,4,5,7) · ทุกตัวเลขผ่าน `<Delta cur prev/>` เมื่อมี compare · รายการใหม่ badge "ใหม่", ที่ถูกลบแสดงจางพร้อม "ถูกลบ" · ปุ่มแก้ไข (editor + โหมด live เท่านั้น — ในโหมด snapshot ซ่อน) · ฟอร์ม: Pilot (เพิ่ม/ลบ/rename/เรียงทีม, ตาราง stage), Training (program + sessions, scoreMax 4|5), Wolfy (version + features), Certificates, Downloads (ในหน้า Overview)
- [ ] **Step 6:** `ImageUploader`: validate type/size ก่อน upload → `uploadBytes` ไป `tmoRoadmap/{nanoid}.{ext}` → append ใน `current/tmoRoadmap.images` · ลบรูป = ลบ entry + `deleteObject` · เรียงลำดับด้วยปุ่ม ↑↓ · **snapshot เก็บแค่ storagePath — ห้ามลบไฟล์ที่ snapshot ยังอ้างอยู่**: ก่อน deleteObject ตรวจ `snapshots` ว่าไม่มีตัวไหนอ้าง path นั้น ถ้ามีให้ลบแค่ entry
- [ ] **Step 7:** `npm run dev` กับ emulator + seed → คลิกครบทุกหน้า viewer/editor, ตรวจ console ไม่มี error
- [ ] **Step 8:** commit `feat: dashboard pages and edit forms`

### Task 8: Admin — users + snapshots

**Files:**
- Create: `src/pages/AdminPage.jsx`, `scripts/seed-admin.js`
- Modify: `src/App.jsx` (tab Admin เฉพาะ admin)

**Interfaces:**
- Consumes: Task 2 rules, Task 5 `useSnapshots`
- [ ] **Step 1:** AdminPage: ตาราง users (เพิ่ม email + role, เปลี่ยน role, ลบ — validate domain ก่อนบันทึก) · ตาราง snapshots (แก้ label, ลบพร้อม confirm)
- [ ] **Step 2:** `scripts/seed-admin.js <email>` — firebase-admin ADC เขียน `users/{email}={role:'admin'}` ลง DB `tmo-dashboard`
- [ ] **Step 3:** ทดสอบกับ emulator: admin เพิ่ม viewer → login viewer เห็นแต่ไม่เห็นปุ่มแก้ · `npm run test:rules` ยัง PASS
- [ ] **Step 4:** commit `feat: admin user and snapshot management`

### Task 9: PPTX export

**Files:**
- Create: `src/export/pptx.js`, `src/export/ExportModal.jsx`
- Test: `src/export/pptx.test.js`

**Interfaces:**
- Consumes: Task 7 viewModels, Task 5 `useReport`
- Produces: `buildDeck({view, prev, title, slides:string[], imageUrls:{[storagePath]:dataUrl}}): PptxGenJS` · `exportDeck(...)` → `writeFile({fileName:'TMO-Dashboard-<label>.pptx'})`
- [ ] **Step 1: test:** `buildDeck` กับ fixture → `pptx.slides.length` เท่ากับจำนวน slide ที่เลือก + TMO Roadmap 1 slide/รูป · `slides:['overview']` ได้ 1 slide · ไม่ throw เมื่อ prev null
- [ ] **Step 2–4:** FAIL → implement (16:9, font `IBM Plex Sans Thai`, native text/shape/table, ▲▼ เมื่อมี prev; รูปโหลดผ่าน `getDownloadURL` → fetch → dataURL ก่อน build) → PASS
- [ ] **Step 5:** export จริงจาก dev, เปิดใน PowerPoint/Keynote ตรวจทุก slide อ่านได้และแก้ text ได้
- [ ] **Step 6:** commit `feat: pptx export`

### Task 10: Provision infra + deploy (ต้องได้ confirm จากผู้ใช้ทุกขั้น)

- [ ] **Step 1:** ขอ confirm แล้วสร้าง: `npx firebase-tools hosting:sites:create wolfy-tmo --project wolfy-481609` · `gcloud firestore databases create --database=tmo-dashboard --location=asia-southeast1 --project=wolfy-481609` · `gcloud storage buckets create gs://wolfy-tmo-assets --location=asia-southeast1 --project=wolfy-481609` + `firebase-tools` link bucket (Console → Storage → Add bucket ถ้า CLI ไม่รองรับ) · เปิด `cloudscheduler.googleapis.com` · ติดขัดสิทธิ์ → แจ้งผู้ใช้ให้ประสาน K.Ko
- [ ] **Step 2:** เพิ่ม `https://wolfy-tmo.web.app` ใน Firebase Auth authorized domains (Console) · ตั้ง CORS ของ bucket ให้ origin นี้ (สำหรับ fetch รูปตอน export)
- [ ] **Step 3:** `npx firebase-tools functions:list --project wolfy-481609` บันทึกรายชื่อก่อน deploy
- [ ] **Step 4:** deploy rules: `--only firestore:rules` (ตรวจ output ว่าเป็น DB `tmo-dashboard` เท่านั้น) และ `--only storage:assets`
- [ ] **Step 5:** `--only functions:tmo` → `functions:list` อีกครั้ง ยืนยัน function เดิมทั้งหมดยังอยู่ + มี `tmo*` 3 ตัว
- [ ] **Step 6:** `node scripts/seed-admin.js tinnapat.p@arise.tech` · import ข้อมูลตัวอย่างผ่าน UI
- [ ] **Step 7:** `npm run build` → `hosting:channel:deploy preview --only tmo` → ตรวจ → `deploy --only hosting:tmo`
- [ ] **Step 8:** smoke: login, ทุกหน้าแสดงผล, กดบันทึกรอบ, เทียบ, export pptx · commit `chore: deploy config` · เขียน `CLAUDE.md` ของ repo สรุปกฎ deploy scoped
