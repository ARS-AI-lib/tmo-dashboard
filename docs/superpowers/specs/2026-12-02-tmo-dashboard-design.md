# TMO Performance Dashboard — Design

วันที่: 2026-12-02 · สถานะ: Draft (builder check แล้ว) รอ approve

## 1. Intent / Why
ทีม Transformation Office (TMO) ทำสไลด์ "TMO Team Performance Dashboard" ด้วยมือทุกรอบรายงาน ข้อมูลกระจายอยู่ใน Excel หลาย sheet และบางส่วนอยู่ใน AI Agent Library อยู่แล้ว
ต้องการเว็บที่:
- ทีม TMO **อัปเดตสถานะล่าสุด** ได้เองผ่าน webform หรือ import Excel template รวมถึงอัปโหลดรูปภาพ
- ผู้บริหารเปิดดูได้ และ **export เป็น .pptx** หน้าตาตาม deck ตัวอย่างไปนำเสนอได้
- ดูรายงานแบบ **รายสัปดาห์ เดือน ไตรมาส และปี** และ **เทียบผลระหว่างรอบ** ได้ โดยงานหลักยังเป็นการอัปเดตสถานะล่าสุด

ผู้ใช้: ภายในทีม TMO (กรอก) และผู้บริหาร (ดู) ไม่ได้เปิดทั้งองค์กร

## 2. Goals / Non-goals / Anti-goals
**Goals**
- 6 หน้าตาม deck: AI-SDLC Overview · Pilot by Team · Training & Community · Wolfy Roadmap · TMO Roadmap (รูป) · AI Certificate
- ข้อมูลทุกหน้า (ยกเว้นส่วนที่อ่านสดจาก AI Library) แก้ได้ผ่านฟอร์มและ import Excel ได้
- Snapshot รายสัปดาห์อัตโนมัติ + กดบันทึกเองได้ · เลือกรอบรายงาน · เทียบ 2 รอบ
- Export .pptx

**Non-goals (v1)**
- ไม่ sync กลับไป AI Agent Library (อ่านอย่างเดียว)
- ไม่มี workflow อนุมัติข้อมูล (editor แก้แล้วมีผลทันที)
- ไม่ทำ chat / AI analysis

**Anti-goals**
- ทีมต้องกรอกข้อมูลซ้ำทุกสัปดาห์ (ขัดกับ "เน้นอัปเดตสถานะล่าสุด")
- ตัวเลข AI-SDLC ไม่ตรงกับ AI Agent Library / Dashboard tab เดิม
- deploy แล้วไปแตะ function หรือ site ของ AI Library / Portfolio

## 3. Constraints
- GCP project `wolfy-481609` (แชร์กับ AI Library + Portfolio)
- **แยก Hosting site ใหม่** (ชื่อเสนอ `wolfy-tmo`) + **Firestore named DB ใหม่** `tmo-dashboard`
- Stack เดียวกับ agent-library: React + Vite, Firebase Auth Google SSO (domain `@arise.tech`, `@infinitaskt.com`, `email_verified`), Cloud Functions, deploy ด้วย `npx firebase-tools` จาก local
- Deploy functions ต้อง scope ชื่อเสมอ (`--only functions:tmo...`) · ใส่ prefix `tmo` ทุก function
- Firestore rules ของ `tmo-dashboard` deploy ผ่าน CLI ด้วย `firebase.json` `"firestore":[{"database":"tmo-dashboard",...}]` + `--only firestore:rules` (pattern เดียวกับ Portfolio ที่ทำอยู่แล้วกับ DB `portfolio`)
- รูปภาพเก็บใน **Cloud Storage bucket แยกใหม่** `wolfy-tmo-assets` พร้อม storage rules ของตัวเอง (deploy target เฉพาะ bucket นี้) — ไม่แตะ default bucket ที่ Portfolio อาจใช้ (repo Portfolio ไม่มี storage.rules → rules ปัจจุบันอยู่ใน Console ห้ามทับ)
- งานติดตั้งครั้งแรก (สร้าง site / DB / bucket / เปิด Cloud Scheduler API) ทำด้วย CLI โดย tinnapat.p@arise.tech ซึ่งมีสิทธิ์ deploy อยู่แล้ว — ถ้าติดสิทธิ์ติดต่อ K.Ko
- สื่อสาร UI เป็นภาษาไทย/อังกฤษผสมตาม deck

## 4. Approaches (เลือกแล้ว: A)
- **A. Current state + Snapshot (เลือก)** — แก้ข้อมูลชุดเดียว (`current`) · Scheduled Function ถ่าย snapshot ทุกสัปดาห์ + ปุ่ม "บันทึกรอบ" · รายงานเดือน/ไตรมาส/ปี = snapshot ล่าสุดในรอบนั้น · เทียบ = diff 2 snapshot
- B. กรอกแยกตามงวด — ภาระกรอกหนัก ขัด anti-goal
- C. Audit log + replay — ซับซ้อนเกินจำเป็น

## 5. Design ที่ตัดสินแล้ว

### 5.1 Roles
- `viewer` (ผู้บริหาร) — ดู / เลือกรอบ / เทียบ / export pptx
- `editor` (ทีม TMO) — + แก้ฟอร์ม / import / อัปโหลดรูป / บันทึก snapshot
- `admin` — + จัดการ user, แก้ label / ลบ snapshot (**ไม่แก้ข้อมูลใน snapshot**)
- เก็บที่ `users/{email}` ใน DB `tmo-dashboard` · ไม่มี record = ไม่มีสิทธิ์ (ขึ้นหน้า "ไม่มีสิทธิ์") *(builder call: admin คนแรก seed ด้วยสคริปต์)*

- ทุก callable `tmo*` function ตรวจ auth (domain + email_verified) และ role จาก `tmo-dashboard/users/{email}` เอง

### 5.2 Data model (Firestore `tmo-dashboard`)
```
current/                        ← สถานะล่าสุด (แก้ผ่านฟอร์ม/import)
  pilotTeams/{teamId}           name, order, maturityBefore, maturityAfter,
                                actualAdoption {used,total}, packageAdoption %,
                                satisfaction {score,max (4|5)},
                                stages[{stage, committed, using, totalSkills, evidence, notes, owner}]
  sdlcStages (config)           ลำดับ stage: Initiation, Discovery, Design (HLD, requirement),
                                Development, Test, Deployment, Contribution — แก้ได้
  programs/{programId}          name, subtitle, dateText, order,
                                sessions[{date, attendees, respondents, score}]
                                scoreMax (4|5 ต่อ program, default 4)
  wolfyRoadmap                  currentVersion, highlight,
                                features[{release, name, description, status: Released|Developing|Upcoming, quarter?}]
  tmoRoadmap                    images[{storagePath, caption, order}]
  certificates/{id}             certName, provider (Google Cloud|AWS|อื่นๆ), holder, date?
  downloads                     total, top[{name, count}]   ← กรอกเอง (AI Library ยังไม่เก็บ)
snapshots/{snapshotId}          takenAt, takenBy ('system'|email), label, kind ('auto'|'manual'),
                                data: { ...ทุกส่วนของ current + aiSdlc (ตัวเลขที่คำนวณจาก AI Library ณ ขณะนั้น) }
users/{email}                   role
```
- `current` เก็บเป็น document/collection ปกติ · snapshot เป็น document เดียว (ข้อมูลรวมคาดว่า < 1 MB; ถ้าเกินแยก subcollection — builder call)
- Pilot team เพิ่ม/ลบ/เปลี่ยนชื่อ/จัดลำดับได้ · AI Adoption % คำนวณ = using/committed (ไม่เก็บ, กัน `#DIV/0!` แสดง "–")

### 5.3 AI-SDLC Overview (หน้า 1)
- นิยามตัวเลข **ยึดตาม Dashboard tab เดิม** (`agent-library/src/components/DashboardTab.jsx` + `useApprovedAgents`): approved เท่านั้น, นับ Agent/Skill ด้วย `getType()`, status ด้วย `progressBucket()`; process count ตาม `agentProcessIds()` (agent ที่ map หลาย process นับทุก process เหมือน coverage map เดิม) — builder อ่าน DashboardTab แล้วใช้กฎเดียวกันรวมถึงการจัดการ paired sub-skill
- อ่านจาก DB `ai-agent-lib` (read-only) — ต้องใช้ logic เดิมของ agent-library: `getType()` (Agent/Skill), `progressBucket()` (Ready/Pilot/In Progress/To Do), `agentProcessIds()` join `sdlcProcesses` (stage)
- **ทางที่ทำ:** คำนวณใน Cloud Function `tmoAiSdlcSummary` (Admin SDK อ่าน `ai-agent-lib`) แล้วคืน summary → ใช้ทั้งหน้าเว็บและตอน snapshot · คัดลอก logic จาก `agent-library/src/lib/{tier,status,agentUtils}.js` มาใช้ร่วม (ห้ามเขียนใหม่เอง) — เหตุผล: client ของ TMO ไม่ต้องได้สิทธิ์อ่าน DB ของ AI Library และตัวเลขตรงกับ Dashboard tab เดิม
- การ์ด process ตัวอย่างต่อ stage: แสดง process ที่มี Ready+Pilot สูงสุดของแต่ละ stage *(builder call)*
- Portal Downloads Top 5 มาจาก `current/downloads` (กรอกมือ)

### 5.4 Snapshot & Report period
- นิยามงวด: ปฏิทินปกติ (ปี = ม.ค.–ธ.ค., ไตรมาส Q1=ม.ค.–มี.ค.), สัปดาห์ = จันทร์–อาทิตย์ (เวลา Asia/Bangkok) *(my call)*
- Scheduled function `tmoWeeklySnapshot` ทุกศุกร์ 18:00 Asia/Bangkok
- ปุ่ม "บันทึกรอบ" (editor) ใส่ label ได้ เช่น "รายงาน พ.ย. 2026"
- Report selector: `ล่าสุด (live)` | สัปดาห์ | เดือน | ไตรมาส | ปี → เลือกงวด → ใช้ snapshot ล่าสุดภายในงวด (ไม่มี = แจ้งว่าไม่มีข้อมูลรอบนี้)
- Compare: เลือก "เทียบกับ" อีกรอบ → ตัวเลขแสดง ▲/▼ ส่วนต่าง (KPI, adoption %, ผู้เข้าร่วม, จำนวน cert) · รายการเพิ่ม/ลบ (ทีม, program, cert) แสดงเป็น badge "ใหม่"
- Snapshot แก้ไม่ได้จาก UI ปกติ (admin ลบได้)

### 5.5 Data entry
- **Webform** ต่อหน้า (inline edit แบบตาราง + modal) — editor เท่านั้น
- **Excel import:** มี template ให้ดาวน์โหลด (ทำใหม่จากไฟล์ตัวอย่าง ปรับให้ machine-readable):
  - `PilotTeams` (1 แถว/ทีม: maturity, adoption, satisfaction)
  - `TeamStages` (long format: Team, Stage, Committed, Using, Evidence, Notes, Owner — ตาม sheet `SDLC2`)
  - `Training` (long format: Program, Date, Attendees, Respondents, Score, ScoreMax)
  - `WolfyFeatures` (Release, Feature, Description, Status, Quarter)
  - `Certificates` (Certificate, Provider, Holder, Date)
  - `Downloads` (Name, Count)
- Matching ตอน import ใช้**ชื่อ** (ทีม / program / feature / cert+holder) case-insensitive trim — rename ให้ทำผ่านฟอร์ม (import ที่ชื่อเปลี่ยน = ลบ+เพิ่ม และ preview แสดงชัด) *(my call)*
- Import = parse ฝั่ง client (SheetJS) → **preview diff** (เพิ่ม/แก้/ลบ) → ยืนยัน → เขียนทับ section นั้น · แต่ละ sheet เลือก import แยกได้ · validate คอลัมน์/ชนิดข้อมูลก่อน
- **รูปภาพ:** TMO Roadmap รองรับหลายรูป (เรียง/caption/ลบ) · จำกัด png/jpg/webp ≤ 10 MB

### 5.6 PPTX export
- Font: IBM Plex Sans Thai (เหมือน AI Library) ระบุใน pptx — เครื่องที่ไม่มี font จะ fallback (pptxgenjs embed font ไม่ได้) *(my call)*
- Client-side ด้วย `pptxgenjs` สร้าง **native editable slides** (text/shape/table — ไม่ใช่ screenshot) ตาม layout ของ deck ตัวอย่าง 16:9
- Export ตามรอบที่เลือกอยู่ (live หรือ snapshot) · เลือกหน้าที่จะรวมได้ · ถ้าอยู่ในโหมดเทียบ ใส่ ▲▼ ด้วย
- TMO Roadmap = ใส่รูปเต็มสไลด์ (1 รูป/สไลด์)

### 5.7 หน้าเว็บ
- Nav: แท็บ 6 หน้า + Report selector + Compare + Export · ปุ่ม Edit/Import เห็นเฉพาะ editor
- สไตล์อิง deck ตัวอย่าง (สี/การ์ด) — ไม่ต้องตรง pixel

### 5.8 Repo / Deploy
- Repo ใหม่ `Claude/TMO` (git) · `.firebaserc` target `tmo` → site `wolfy-tmo`
- `firebase.json` มีแค่ hosting target `tmo` + functions (codebase แยก `tmo` เพื่อกัน deploy ลบ function ของแอปอื่น — builder ตรวจว่า multi-codebase ทำงานกับ project นี้)
- Deploy ทุกครั้งขอ confirm ก่อน · ใช้ preview channel ก่อน promote

## 6. ทิ้งไว้ให้ builder
- โครงสร้าง component / routing / state management
- รายละเอียด UI ของฟอร์มและ validation message
- ชื่อ field ในโค้ด (ยึด data model ข้างบน)
- วิธีทดสอบ (unit test logic: snapshot period selection, diff, import parser, adoption %)

## 7. คำถามที่ยังเปิด
- ไม่มี — ตัดสินแล้ว: **สเกลคะแนน** แต่ละ program/ทีมกำหนดเอง (4 หรือ 5) แสดงตามสเกลตัวเอง; ค่าเฉลี่ยรวมบน KPI แปลงเป็น /4 ก่อนเฉลี่ย (score/max×4) · validate score ≤ max

## 8. Addendum 2026-12-02 (หลังรีวิว mockup) — ยังไม่ implement

อ้างอิง mockup: `docs/mockups/tmo-mockup.html` (v5)

### 8.1 หน้า Training ขยาย
- Program มี: cover image, headline, targetLearners · journey steps (stepNo, phase, title, description, duration, format, image) · ตารางเรียน
- หน้า Training แยก 2 มุมมอง: **ภาพรวม** (hero + KPI + journey) และ **ตารางเรียน** (ปฏิทิน 16:9 = 1 สไลด์; program > 6 เดือน export เป็น 2 สไลด์)
- รูปภาพ (cover, journey) อัปโหลดผ่านเว็บเท่านั้น

### 8.2 ตารางเรียน: สร้างอัตโนมัติ + แก้รายตัวได้ (ตัดสินแล้ว)
- Rule ต่อ program: startDate, endDate, weekdays (เช่น Mon,Tue,Wed), batchesPerDay, totalBatches, seatsPerBatch
- Holidays/NoClass ต่อ program (หรือ `*` = ทุก program) — ระบบข้ามวันเหล่านี้
- ระบบสร้าง batch B1..Bn ตามลำดับวันที่ จนครบ totalBatches หรือถึง endDate
- Override รายตัวด้วยรหัส batch: ย้ายวัน / เปลี่ยนที่นั่ง / status (Scheduled, Done, Cancelled) — override คงอยู่แม้ regenerate
- ถ้าแก้ rule แล้ว batch ที่มี override ชนวันหยุดใหม่ → แจ้งเตือนใน preview

### 8.3 Excel template (สร้างทีเดียวตอน implement — รวม template หน้าผลการ Pilot)
Sheet ทั้งหมด (header ตายตัว, มี README sheet, dropdown validation, คำอธิบายใน comment หัวคอลัมน์, ใส่ข้อมูลตัวอย่างจริงจาก `Data_for_TMO_Performance_Report.xlsx` และ deck):
- `PilotTeams` [Team, MaturityBefore, MaturityAfter, AdoptionUsed, AdoptionTotal, PackageAdoptionPct, Satisfaction, SatisfactionMax]
- `TeamStages` [Team, Stage, TotalSkills, Committed, Using, Evidence, Notes, Owner] (long format; Using ≤ Committed)
- `TrainingPrograms` [Program, Subtitle, DateText, ScoreMax, Headline, TargetLearners]
- `TrainingSessions` [Program, Date, Attendees, Respondents, Score]
- `JourneySteps` [Program, StepNo, Phase, Title, Description, Duration, Format]
- `ScheduleRules` [Program, StartDate, EndDate, Weekdays, BatchesPerDay, TotalBatches, SeatsPerBatch]
- `ScheduleHolidays` [Program, Date, Type(Holiday|NoClass), Label]
- `ScheduleOverrides` [Program, Batch, Date, Seats, Status, Note]
- `WolfyInfo` [Key, Value] (CurrentVersion, Highlight) · `WolfyFeatures` [Release, Feature, Description, Status, Quarter]
- `Certificates` [Certificate, Provider, Holder, Date] · `Downloads` [Name, Count]
- วันที่ ค.ศ. yyyy-mm-dd · % รับ "58" หรือ "58%" · คะแนนรับ "3.8" หรือ "3.8/4"

### 8.4 AI Certificate (ตัดสินแล้ว)
- ประเภท certificate เป็น master: name, provider, **logo image** · เพิ่มประเภทใหม่จากฟอร์มได้
- ผู้ได้รับ: holder, certType, date, credentialUrl (optional), **photo** (วงกลม), **certificate image** (ดูขนาดเต็มบนเว็บ) — รูปทั้งหมดเป็นภาพ png/jpg/webp ≤ 10 MB
- หน้า dashboard: KPI (รวม, ราย provider, มีหลักฐานแนบ x/y) + จัดกลุ่มตามประเภท · ผู้ได้รับใหม่ในรอบที่เทียบมีป้าย "ใหม่"
- PPTX แสดงรูปผู้ได้รับ + โลโก้ (ไม่ใส่ใบ cert)
- Excel `Certificates` เพิ่มคอลัมน์ CredentialUrl (รูปอัปโหลดผ่านเว็บเท่านั้น)

### 8.5 TMO Roadmap = รูปเดียว (แก้ 2026-12-02)
- `current/tmoRoadmap` = `{ image: {storagePath, caption, updatedAt} | null }` (แทน `images[]` ใน §5.2/§5.5)
- อัปโหลดใหม่ = แทนที่รูปเดิม (ไฟล์เก่าลบได้เฉพาะเมื่อไม่มี snapshot อ้างอยู่) · ไม่มีการเรียงลำดับ
- PPTX = 1 สไลด์รูปเต็ม

### 8.6 Visual direction (จาก mockup v2–v5)
- Tokens: bg `#F4F6FB`, ink `#1A2138`, ink2 `#5B6680`, muted `#66718C`, line `#DDE3F0`, accent `#3B6FE0`, navy `#1A2138` (team chips, hero) · font IBM Plex Sans Thai
- สีมีหน้าที่เดียว: accent = เน้น/adoption · ฟ้า 4 ระดับ = heatmap เท่านั้น · เขียว/ฟ้า/เทา = Released/Developing/Upcoming และ Ready/Pilot/To Do (ตาม AI Library) · satisfaction = ป้ายคำ ดีมาก(≥90%)/ดี(≥80%)/ควรปรับ
- ห้าม: letter-spacing กับภาษาไทย, emoji/ไอคอนวาดเอง, แถบสีซ้ายการ์ด, การ์ดซ้ำ 3 ใบ, em-dash ในประโยค, ภาพตกแต่ง
- **plan ต้องอัปเดตตาม addendum นี้ก่อนเริ่ม implement**
