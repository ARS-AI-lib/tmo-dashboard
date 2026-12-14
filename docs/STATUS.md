# TMO Performance Dashboard · สถานะล่าสุด

อัปเดต: 2026-12-14 (ค่ำ) · Repo: https://github.com/ARS-AI-lib/tmo-dashboard · Production: https://wolfy-tmo.web.app

## 1. สรุป
- ระบบ **deploy ขึ้น production แล้ว** (Hosting, Firestore rules, Functions, Storage rules) แอดมินคนแรกคือ `tinnapat.p@arise.tech`
- งานพัฒนา Task 1–10 ตามแผนเดิมเสร็จและผ่านรีวิวครบ · ตามด้วย **Redesign v2** (ดีไซน์ใหม่ทั้งเว็บ) และหลายรอบของการปรับ data-viz/responsive/Excel/compact-density ตามฟีดแบ็กผู้ใช้ — **ทั้งหมด deploy ขึ้น production แล้ว**
- ข้อมูลตัวอย่างบน production: **ล้างเฉพาะรายการที่ไม่มีใครแก้ (4 รายการ: AI for Business program, 3 Wolfy features) แล้ว** ด้วย item-level cleanup (2026-12-14) · flag `sample` ถูกเอาออก เพื่อไม่ให้ `--clear` ในอนาคตลบงานของทีมโดยไม่ตั้งใจ

## 2. โครงสร้างบน GCP (project `wolfy-481609` ใช้ร่วมกับแอปอื่น)
| ส่วน | ค่า | สถานะ |
|---|---|---|
| Hosting site | `wolfy-tmo` (target `tmo`) | deploy แล้ว |
| Firestore DB | `tmo-dashboard` (asia-southeast1, เปิด delete protection) | สร้างแล้ว + deploy rules |
| Cloud Functions (codebase `tmo`) | `tmoAiSdlcSummary`, `tmoTakeSnapshot`, `tmoWeeklySnapshot` (ศุกร์ 18:00 Asia/Bangkok) | deploy แล้ว (ไม่แตะ functions ของแอปอื่น) |
| Storage bucket | `wolfy-tmo-assets` + CORS (GET/HEAD) สำหรับ export PPTX | สร้างแล้ว + deploy rules (write-once) |
| Web App | `tmo-dashboard` (`1:526359843242:web:56685307c7da7904c65bd3`) | ลงทะเบียนแล้ว ค่า config อยู่ใน `.env.production` (ไม่อยู่ใน git) |
| Auth authorized domain | `wolfy-tmo.web.app` | เพิ่มแล้วโดยผู้ใช้ |
| แอดมินคนแรก | `users/tinnapat.p@arise.tech` role `admin` | seed แล้ว |

## 3. ฟีเจอร์หลัก (Task 1–10 เดิม)
1. Scaffold + Auth gate (Google SSO, 2 domain, email_verified) · 2. Firestore/Storage rules + rules tests · 3. Logic งวดรายงาน/เทียบรอบ/คะแนน · 4. ตัวสร้างตารางเรียนอัตโนมัติ (แก้ราย batch ได้) · 5. Cloud Functions (สรุป AI-SDLC, snapshot มือ/อัตโนมัติ) · 6. เลือกรอบรายงาน, hooks, ระบบอัปโหลดรูป · 7. Excel template + Import มี preview · 8. หน้า dashboard 6 หน้า · 9. หลังบ้าน (ฟอร์มทุกหน้า, ผู้ใช้/สิทธิ์, snapshots, seed-admin, กันเขียนทับกัน) · 10. Export PPTX (แก้ไขได้ ฟอนต์ไม่เล็กกว่า 7pt) — **PPTX ยังเป็นดีไซน์เก่า ยังไม่ปรับตาม v2**

## 4. Redesign v2 (deploy แล้ว, ปรับต่อเนื่องหลายรอบ)
- **Design language v1→v2:** เปลี่ยนจาก mockup v1 (ขาว/ฟ้า/เทา ล้วน) เป็น v2 ที่มีม่วง (โหมดเทียบ/snapshot เท่านั้น), ส้ม (In Progress/ต้องติดตาม), เขียว/แดง (ส่วนต่าง/สถานะ) ยึดตามแฟ้ม `docs/design/canvas-v2/` — **System.dc.html คือ source of truth** (ดูได้ที่ `docs/design/canvas-v2/_preview/System.html`), สกัดเป็น `docs/design/system-spec.json`, บังคับด้วย `src/lib/designConformance.test.js` ให้ `src/styles/tokens.css` เท่ากับสเปกเป๊ะ (สี/radius/shadow/ความสูง control) — **สิ่งเดียวที่ปรับจาก System ได้คือขนาดตัวอักษร** (มีชุด `--fs-*` ของตัวเอง) ฟอนต์ยังเป็น IBM Plex Sans Thai (ข้อยกเว้นที่อนุมัติแล้ว จาก System ที่ระบุ Anuphan+Inter)
- Sidebar ซ้าย (ยุบเป็นแถบบนที่ ≤900px พร้อมปุ่มออกจากระบบที่เข้าถึงได้เสมอ) แทนแท็บบน
- Data-viz: legend ทุกแถบหลายสี (สถานะรวม, Wolfy roadmap, SDLC stage) จุดสีตรงกับจุดเริ่มสีในแถบเป๊ะ (วัดจริง ≤0.13px); ตัวเลขติดกับ % ใช้ `NumPair` คั่นด้วย `·`; SDLC stage card แสดงสัดส่วน Ready:Pilot ของแต่ละแถวเอง (ไม่ใช่สเกลเทียบกับแถวอื่น ไม่มีรางสีเทาที่ไม่มีความหมาย) เต็มความกว้างคอลัมน์; Portal Downloads จัดกลุ่มตาม Area (Top 3 รวม + Top 5 Area)
- Responsive: ตรวจผ่านครบ 18 หน้า × 6 ความกว้าง (1536→390px); type scale เดียวทั้งเว็บผ่าน token (`--fs-*`, อินพุตสูง 38-40px); ฟอร์มจัดการข้อมูลจัดแถวใหม่ตามความกว้างจอ (จอใหญ่แถวเดียว, มือถือเป็นการ์ดต่อรายการ, ปุ่มไอคอน ≥36px พร้อม aria-label)
- ไม่มีปุ่มแก้ไขบนหน้า dashboard แล้ว (แก้ข้อมูลผ่านเมนู "จัดการข้อมูล" เท่านั้น)
- Contrast: ยึดสี System เป๊ะ (ไม่เข้มขึ้นเอง) แต่คู่สีที่อ่านยากแก้ด้วยวิธีอื่นแทนการเปลี่ยนสี เช่น ใช้สีหมึกแทนสีจางเป็นตัวหนังสือ, ตัวเลข heatmap เป็นตัวหนา 20px (เข้าเกณฑ์ large text 3:1) — ดูรายละเอียดคู่สีทั้งหมดใน `.superpowers/sdd/design-conformance-report.md` (git-ignored)

## 5. Excel template v2 (ตามฟีดแบ็กผู้ใช้จากไฟล์ `Data_for_TMO_Performance_Report_update.xlsx`)
- **`Pilot_Teams`** และ **`SDLC_Pilot`** เป็นตาราง matrix หน้าตาเหมือนหน้าเว็บ Pilot (แถว=ตัวชี้วัด/stage, คอลัมน์=ทีม) แทน sheet แนวยาวเดิม (`PilotTeams`/`TeamStages` ยังรับ import ได้เพื่อ backward-compat)
- **Total skills เป็นค่าเดียวต่อ stage** ใช้ร่วมกันทุกทีม (ทั้งใน Excel และฟอร์มเว็บ)
- **Using > Committed เป็นคำเตือน ไม่ใช่ error แล้ว** (เคยบล็อกการบันทึก) — adoption % แสดงไม่เกิน 100%
- รับ alias: "Team Uses"/"Individual AI Used"/"Up coming" ฯลฯ, ชื่อ feature แบบ "ชื่อ\n- คำอธิบาย" แยกเป็น 2 ช่องให้อัตโนมัติ
- **แยก Template ต่อหน้า:** ทุกหน้าจัดการข้อมูล (Pilot Teams, Training, ตารางเรียน, Wolfy, Certificate, Downloads) มีปุ่ม **Download Template** (เฉพาะ sheet ของหน้านั้น) + **Import Excel** (scoped เฉพาะหน้านั้น sheet อื่นถูกข้าม) หน้า Import รวมเดิมยังอยู่ (`#/manage/import`) ใช้ไฟล์แบบไหนก็ได้ และบอกชัดว่า "จะอัปเดต/ไม่แตะ" ส่วนไหน
- **กันข้อมูลใหม่ถูกทับ:** template ที่ดาวน์โหลดมีตราเวลา+ผู้แก้ล่าสุดของแต่ละ section ฝังไว้ (ใน sheet README) ถ้า import แล้วพบว่าเว็บถูกแก้หลังดาวน์โหลด จะเตือนและ**ไม่ติ๊กให้อัตโนมัติ** ไฟล์ที่ไม่ได้มาจากระบบ (ไม่มีตราเวลา) ทำงานแบบเดิม

## 5.1 Compact feedback batch (deploy แล้ว 2026-12-14)
- **Density compact บันทึกไป `system-spec.json` → `overrides`** โดยตั้งค่า `--h-ctl: 38` (ปุ่ม/ช่องกรอก), `--pad-card: 18` (การ์ด), `--pad-row: 9` (แถวภายในการ์ด), `--gap: 12` (ระยะระหว่าง item), `--gap-sec: 16` (ระยะ section) และ type scale ลดหนึ่งขั้น · `src/lib/designConformance.test.js` บังคับให้ `tokens.css` ตรงกับ spec + overrides
- **AI-SDLC row:** สัติ KPI compact, Agents/Skills/Coverage ชัด row แสดง Ready + Total (ต้อง redeploy `functions:tmo` เพื่อให้ได้ `readyAgents/readySkills/totalProcesses`)
- **Pilot page:** หัวหน้า "ผลการ Pilot by AI Package" + บรรทัด Agents/Skills ใช้ Pilot (ค่าร่วมทีม) · ตัวชี้วัด "Adoption package" · ฟอร์มมีการ์ด "ตั้งค่าร่วมทุกทีม"
- **Training page:** บรรทัด "ผู้เรียนเป้าหมาย" (Target Learners) + ความคืบหน้า · ตารางเรียนเน้นเดือนปัจจุบัน (Asia/Bangkok) max 3 column
- **Certificate page:** ข้อความรูปแบบ/ขนาดไฟล์ใต้ปุ่มอัปโหลด, error แสดงใต้รูป, โลโก้ประเภทแสดงในสรุป
- **Satisfaction numbers:** ใช้ `satTone()` helper ทั่ว dashboard (ดีมาก `--st-ready` / ดี `--accent` / ควรปรับ `--watch-fg` / ไม่มี `--tx2`)

## 5.2 งานรอบบ่าย-ค่ำ 2026-12-14 (deploy แล้วทั้งหมด)
- **PPTX เขียนใหม่ตามดีไซน์ v2** (`src/export`): ปก + Contents + 8 ส่วนเนื้อหา (AI-SDLC, Pilot รวมตัวชี้วัด+heatmap หน้าเดียว, Training ภาพรวม/ตารางเรียน/ทุก program 3 คอลัมน์, Wolfy, TMO Roadmap, Certificate) · โลโก้ Arise + Infinitas มุมขวาบน (ปกใหญ่กว่า) · ไม่มีโลโก้แอป · footer 7pt · การ์ดตัวเลข 2 คอลัมน์ในกล่องเดียว
- **Font Google Sans ฝังในไฟล์** (`embedFonts.js`, subset Latin+ไทย ~120KB ต่อตัว, SIL OFL, EOT ใน `ppt/fonts/*.fntdata`; ถ้าฝังไม่สำเร็จจะส่งไฟล์ปกติพร้อมคำเตือน) · เคยทำ PowerPoint ขอ Repair เพราะ attribute `saveSubsetFonts` ซ้ำที่ราก presentation.xml — แก้แล้วและมีเทสต์ตรวจ well-formed · ยังไม่เคยเปิดไฟล์ใน PowerPoint จริงโดยเครื่องนี้ ต้องให้ผู้ใช้ยืนยัน
- **Portal downloads มาจาก AI Library อัตโนมัติ** (`agentStats.endpointClicks` ของรายการ approved ไม่ archived, Area = approveArea ตัวแรก) ผ่าน `tmoAiSdlcSummary`/snapshot (`aiSdlc.downloads`); เว็บและ PPTX ใช้ `pickDownloads()` (fallback `current/downloads` สำหรับ snapshot เก่า) · เอา **Portal Downloads ออกจากส่วนจัดการ** (เมนู ฟอร์ม sheet Excel) แล้ว
- **ข้อมูล AI-SDLC สด + ตราเวลา:** ฟังก์ชันคืน `asOf`; เว็บรีเฟรชทุก 5 นาที/เมื่อกลับมาที่แท็บ และแสดง "ข้อมูล ณ"; PPTX ดึงข้อมูลใหม่ตอน Export (โหมดล่าสุด) และใส่เวลาใน footer สไลด์ AI-SDLC
- **Pilot:** บรรทัด "Agents และ Skills ที่ถูกนำไปใช้ Pilot" = ผลรวม `actualAdoption.total` ของแต่ละทีม · เอาช่อง Agents/Skills ร่วม และ sheet `Pilot_Common` ออก
- **มาตรฐาน legend เดียว** (`placeLegendRows`, `src/lib/legendLayout.js`): จุดสีตรงจุดเริ่ม segment เสมอ ข้อความทางขวาทุก item (ล้นปลาย bar ได้ตาม overhang) ชนกันให้ขึ้นเหนือ bar กลับด้านเป็นทางเลือกสุดท้าย · ใช้ทั้งเว็บ (`SegmentBar.jsx`) และ PPTX (`segmentBar.js`)
- **เว็บ:** badge Top 3 ทอง/เงิน/ทองแดง (token `--medal-*` เพิ่มใน system-spec overrides), เรียง stage Initiation→…→Post Development (`STAGE_ORDER`), เอาการ์ด "กำลังพัฒนา" ออก, Certificate by + โลโก้ผู้ให้บริการ + รายชื่อแถวละ 2 กล่อง เรียงวันที่เก่าก่อน, ป้ายความพึงพอใจอยู่มุมบนขวาของการ์ด, การ์ดผู้เรียนเป้าหมาย = เรียนแล้ว/เป้าหมาย + %, เนื้อหาเต็มความกว้างจอ (เอาเพดาน 1240/1160px ออก), " · " คั่นตัวเลขกับสัดส่วนทั่วไป
- เอกสาร: spec/plan ที่ `docs/superpowers/specs|plans/2026-12-14-legend-medals-cert*`, mockup ที่ `docs/mockups/pptx-v2-mockup.html` (+ `.src.html` ตัดรูปฝัง)

## 6. Infrastructure & data fixes (2026-12-14)
- **Storage bucket linked to Firebase:** เปิด `firebasestorage.googleapis.com` API + รัน `addFirebase` ให้กับ bucket `wolfy-tmo-assets` (แก้ 412 Precondition Failed → ให้ upload PPTX export ทำได้)
- **Sample data cleanup:** ลบ 4 รายการตัวอย่างที่ไม่มีใครแก้ (item-level cleanup): `training/sample-prog-ai4b` (AI for Business), `wolfy/sample-f{1,3,4}` (Epic & User Story, AI Chat Assistant, Confluence & JIRA Integration) · เก็บไว้ 41 รายการ (pilot ทั้ง 5 ทีม + training 5 program ที่มีคนแก้ + wolfy 7 feature ที่มีคนแก้ + certificates 2 type + 4 holder) · ลบ flag `sample` จากทั้ง 4 section เพื่อป้องกันการลบอีก batch ครั้งหน้า

## 7. ยังไม่ได้ verify / ข้อจำกัดที่รู้
- ปุ่ม Download Template / Import Excel บนฟอร์มแต่ละหน้า, หน้าต่าง import แบบ scoped และคำเตือนข้อมูลเก่า **ยังไม่ได้เปิดดูบน browser จริง** (รอบล่าสุดไม่มี dev server รัน) ตรวจจากเทสอย่างเดียว — ทดลองก่อนใช้งานจริง
- ตราเวลาเก็บเป็นแถวใน sheet README เท่านั้น ถ้ามีคนลบแถวนั้นในไฟล์ จะ import แบบไม่มีคำเตือนข้อมูลเก่า (เหมือนไฟล์เก่า)
- PPTX เป็นดีไซน์ v2 แล้ว (ดู 5.2) แต่ยังไม่ได้ตรวจใน PowerPoint จริงจากเครื่องที่เขียนโค้ด: ตำแหน่ง legend ที่ขึ้นเหนือ bar, ความกว้างข้อความ Google Sans และการใช้ font ที่ฝัง ต้องยืนยันจากเครื่องผู้ใช้ · การ์ด 'ผู้เรียนเป้าหมาย' ใน PPTX ยังเป็นแบบเดิม (เว็บเปลี่ยนเป็น N/N แล้ว)
- ยังไม่ได้ทดสอบ `npm run test:rules` ผ่าน npm script บนเครื่องที่ว่าง (เคยผ่านเฉพาะ emulator พอร์ตส่วนตัว)
- Package adoption ของ Pilot ยังมีแค่ % (ไม่มีเลขสัดส่วนใช้แล้ว/ทั้งหมด เพราะข้อมูลยังไม่มีฟิลด์นี้)
- Repo เป็น Public, token GitHub `ai-lib` (fine-grained) **หมดอายุ 5 ม.ค. 2027** ต้อง regenerate + อัปเดต Keychain ก่อนวันนั้น
- มี dev server/emulator ค้างจากหลาย session ก่อนหน้า (พอร์ต 5173/5190-5198) ปิดด้วย `lsof -nP -iTCP:<port> -sTCP:LISTEN` แล้ว `kill <PID>`
- รายงานละเอียดของแต่ละรอบงาน (การตัดสินใจ, สิ่งที่ยังไม่ verify, ตัวเลข contrast ฯลฯ) อยู่ใน `.superpowers/sdd/*.md` (git-ignored, อยู่ในเครื่องนี้เท่านั้น): `redesign-v2-fix-report.md`, `sample-and-downloads-report.md`, `dataviz-polish-report.md`, `legend-sdlc-downloads-report.md`, `responsive-type-manage-report.md`, `layout-sdlc-ratio-report.md`, `design-conformance-report.md`, `excel-template-v2-report.md`, `per-section-template-report.md`

## 8. ไฟล์อ้างอิงดีไซน์
- Canvas v1 (แนวทางแรก เลิกใช้แล้ว): `docs/design/canvas-v1/`
- **Canvas v2 (ใช้งานจริง):** `docs/design/canvas-v2/*.dc.html` + `_preview/*.html` — `System.dc.html` = ของจริงที่ต้องตรงเป๊ะ (ยกเว้นขนาดตัวอักษร), `Main/Pilot/Training/Certificate/Manage.dc.html` = หน้าอ้างอิง, `Pptx.dc.html` = ยังไม่ implement
- แผนเดิม: `docs/superpowers/plans/2026-12-02-tmo-dashboard.md` · แผน redesign v2: `docs/superpowers/plans/2026-12-04-tmo-redesign-v2.md`
