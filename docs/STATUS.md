# TMO Performance Dashboard · สถานะล่าสุด

อัปเดต: 2026-12-04 · Repo: https://github.com/ARS-AI-lib/tmo-dashboard · Production: https://wolfy-tmo.web.app

## 1. สรุป
- ระบบ **deploy ขึ้น production แล้ว** (Hosting, Firestore rules, Functions, Storage rules) แอดมินคนแรกคือ `tinnapat.p@arise.tech`
- งานพัฒนา Task 1–10 ตามแผน เสร็จและผ่านรีวิวครบ (345 tests) รีวิวทั้ง branch และแก้รอบสุดท้ายแล้ว
- **งานออกแบบใหม่ทั้งเว็บ (Redesign) อยู่ขั้น "รออนุมัติทิศทางจาก design canvas"** ยังไม่ได้แก้โค้ดในแอป

## 2. โครงสร้างบน GCP (project `wolfy-481609` ใช้ร่วมกับแอปอื่น)
| ส่วน | ค่า | สถานะ |
|---|---|---|
| Hosting site | `wolfy-tmo` (target `tmo`) | deploy แล้ว |
| Firestore DB | `tmo-dashboard` (asia-southeast1, เปิด delete protection) | สร้างแล้ว + deploy rules |
| Cloud Functions (codebase `tmo`) | `tmoAiSdlcSummary`, `tmoTakeSnapshot`, `tmoWeeklySnapshot` (ศุกร์ 18:00 Asia/Bangkok) | deploy แล้ว (functions จาก 121 เป็น 124 ไม่แตะของแอปอื่น) |
| Storage bucket | `wolfy-tmo-assets` + CORS (GET/HEAD) สำหรับ export PPTX | สร้างแล้ว + deploy rules (write-once) |
| Web App | `tmo-dashboard` (`1:526359843242:web:56685307c7da7904c65bd3`) | ลงทะเบียนแล้ว ค่า config อยู่ใน `.env.production` (ไม่อยู่ใน git) |
| Auth authorized domain | `wolfy-tmo.web.app` | เพิ่มแล้วโดยผู้ใช้ |
| แอดมินคนแรก | `users/tinnapat.p@arise.tech` role `admin` | seed แล้ว |

## 3. ฟีเจอร์ที่ทำเสร็จ (Task 1–10)
1. Scaffold + Auth gate (Google SSO, 2 domain, email_verified) · 2. Firestore/Storage rules + rules tests · 3. Logic งวดรายงาน/เทียบรอบ/คะแนน · 4. ตัวสร้างตารางเรียนอัตโนมัติ (แก้ราย batch ได้) · 5. Cloud Functions (สรุป AI-SDLC, snapshot มือ/อัตโนมัติ) · 6. เลือกรอบรายงาน, hooks, ระบบอัปโหลดรูป · 7. Excel template 13 sheet + Import มี preview · 8. หน้า dashboard 6 หน้า · 9. หลังบ้าน (ฟอร์มทุกหน้า, ผู้ใช้/สิทธิ์, snapshots, seed-admin, กันเขียนทับกัน) · 10. Export PPTX (แก้ไขได้ ฟอนต์ไม่เล็กกว่า 7pt)
- รอบสุดท้าย: storage write-once, คำแนะนำ import ไฟล์ Excel เดิมของทีม, stale guard ตอน import, hosting security headers, error boundary, CLAUDE.md

## 4. ยังไม่ได้ verify / ข้อจำกัดที่รู้
- ยังไม่ได้ทดสอบ login และอัปโหลดรูปบน production จริงโดยคนใช้งาน (ผู้ใช้ควรลองเป็นคนแรก)
- ยังไม่ได้เปิดไฟล์ PPTX ใน PowerPoint ดู font ไทยจริง (ตรวจด้วย QuickLook เท่านั้น)
- `npm run test:rules` ผ่าน 9/9 เฉพาะบน emulator พอร์ตส่วนตัว ยังไม่ได้รันผ่าน npm script บนเครื่องที่ว่าง
- ข้อมูลใน production ยังว่างทั้งหมด (ทีมต้องกรอกหรือ import)
- มี emulator และ dev server ค้างอยู่ในเครื่องผู้ใช้ ปิดด้วย `kill 89579 89558`
- GitHub token `ai-lib` (fine-grained) หมดอายุ **5 ม.ค. 2027** ต้อง regenerate และอัปเดตใน Keychain
- Repo ตั้งเป็น Public (ไม่มี secret ใน repo) ตัดสินใจเปลี่ยนเป็น Private ได้ที่ Settings
- Minor ที่เลื่อนไว้ ดู `.superpowers/sdd/.../progress.md` (git-ignored) สรุปหลัก: a11y ของ heatmap, ขอบเขตบนของ totalBatches, snapshot ไม่มี retention

## 5. Design Redesign v2 (deploy แล้ว 2026-12-05)

**สถานะ:** ทิศทาง v2 (canvas-v2, 7 บอร์ด; PPTX ยังไม่ปรับตาม design ใหม่ เลื่อนตามคำสั่งผู้ใช้) implement ครบ 9 task ตามแผน `docs/superpowers/plans/2026-12-04-tmo-redesign-v2.md` รีวิวแล้วแก้ 7 จุดสำคัญ (CSS class ชนกัน, รูป journey หาย, sign-out บนมือถือ, contrast, table semantics, letter-spacing ภาษาไทย) merge เข้า main แล้ว

**ที่ผู้ใช้ควรตัดสินใจ:** สีม่วง/ลาเวนเดอร์ที่ยังปรากฏในโหมดล่าสุด (`--grad-hero`, `--grad-cert`, ป้ายโลโก้, ช่อง readonly) ตามแผนเดิม · `--mu` ใกล้ `--tx2` มากขึ้นหลังปรับ contrast

### ประวัติแนวทางแรก (v1, อ้างอิงเท่านั้น)
**โจทย์:** ออกแบบใหม่ทั้งเว็บ ดูทันสมัย ไม่รก สีสื่อความหมายและเป็นมาตรฐานเดียวกันทั้งเว็บ โทนขาว ฟ้า เทา ใช้ graphics/icon ได้แต่ไม่ล้น ไม่ให้เหมือนงาน default ของ AI

**ทิศทางที่ผู้ใช้เลือก:** **B (Data Studio, แผงข้อมูลแบบ bento) เป็นแกนหลัก + A (Calm Clarity, ขาวสะอาด)**

**Design canvas (ฉบับ v1):** https://claude.ai/artifact/FThQFMAtEVgUBkZj1miQaH (private ต้อง login) มี 4 artboard: 1 ภาพรวม AI-SDLC · 2 ผลการ Pilot (โหมดเทียบรอบ) · 3 จัดการข้อมูล (Pilot Teams) · 4 Design language
ไฟล์ต้นฉบับเก็บไว้ที่ `docs/design/canvas-v1/` (`*.dc.html` + `canvas.json`)

**หลักการที่ตกลง/เสนอ (รอผู้ใช้ยืนยันจากการดู canvas):**
- Sidebar ซ้ายแทนแท็บบน (ไอคอน Lucide เส้น 1.75px) ส่วนหัวเหลือชื่อหน้า + เลือกรอบรายงาน + Export
- สถานะความคืบหน้าใช้ **ฟ้าไล่เฉดเดียว**: To Do `#D5DDE8` → In Progress `#A9C8FF` → Pilot `#4F8DF7` → Ready `#1A4FD1` (ทั้งเว็บและ PPTX)
- สีความหมายสงวน 3 อย่าง: เขียว `#0E8A45` ดีขึ้น/ผ่าน · แดง `#D93A40` แย่ลง/เสี่ยง · ส้ม/เหลือง `#9A5B00` ต้องติดตาม (มีคำหรือไอคอนกำกับเสมอ)
- พื้นขาว/เทา: bg `#F3F6FB`, surface `#FFFFFF`, เส้น `#E6ECF4`, ตัวรอง `#4A5B73`, จาง `#8392A8`, หมึก `#0F1B2D`, primary `#1F5BE0`
- ฟอนต์ Anuphan (ไทย) + Inter (ตัวเลข) แทน IBM Plex Sans Thai
- การ์ด bento มุม 20px เงานุ่มโทนฟ้า ช่องว่าง 16px · ปุ่ม/ช่องกรอกมุม 12px สูง 42px

**ขั้นต่อไป:** ผู้ใช้ตรวจ canvas → ปรับตามคอมเมนต์ → แล้วจึงวางแผน migrate โค้ดแอป (tokens, AppShell แบบ sidebar, ปรับทุกหน้า + manage + PPTX theme) หมายเหตุ: ต้องอัปเดตกฎ "ห้าม" ใน `CLAUDE.md` ให้ตรงกับ design ใหม่ (มี icon/graphics, เปลี่ยนฟอนต์ และ tokens) ตอน implement
