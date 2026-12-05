# TMO Dashboard Redesign v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ปรับหน้าเว็บจริงของ TMO Dashboard ให้หน้าตาตรงกับ mockup v2 ที่ผู้ใช้ approve แล้วทั้ง 7 บอร์ด (เปลี่ยนเฉพาะ markup/CSS ของ view ไม่แตะ logic/data)

**Architecture:** Restyle แบบ waterfall — `tokens.css` ก่อน (สี/เงา/รัศมี/gradient ทั้งหมดเป็น CSS custom property) → shell/sidebar → ReportBar → หน้าและ shared components ตามลำดับ dependency ค่าทุกค่าดึงจาก token ห้าม hardcode สีในไฟล์อื่น (ยกเว้น gradient literal ใน tokens.css) · View model และ logic ทั้งหมด (`src/lib/*`, `src/report/ReportContext.jsx`, hooks) ห้ามแก้ — เปลี่ยนเฉพาะ JSX/CSS ของ view

**Tech Stack:** React 19 + Vite, CSS custom properties, ไม่เพิ่ม dependency ใหม่ — ไอคอนฝั่ง nav ใช้ path string จาก Main.dc.html กับ component `<Icon>` ท้องถิ่นเล็กๆ (svg stroke 1.75, `fill=none`, ไม่ต้องลง lucide-react)

**Spec:** `docs/superpowers/specs/2026-12-02-tmo-dashboard-design.md` (§8 addendum ชนะ §5) · Design authority = mockup ที่ approve แล้วใน `docs/design/canvas-v2/` — `System.dc.html` (ชุดสี/component spec ที่เป็นความจริง) + `Main/Pilot/Training/Certificate.dc.html` (หน้าที่ implement) · `Idea.dc.html/Manage.dc.html` ดูประกอบแต่ System ชนะ · `Pptx.dc.html` **ไม่ implement** (ผู้ใช้สั่งเลื่อน PPTX ทั้งหมดออกไป)

## Global Constraints

- **ห้ามแก้ `src/export/**` ทุกไฟล์** (`pptx.js`, `slides/*.js`, `theme.js`, `ExportModal.jsx` logic) — PPTX defer โดยผู้ใช้
- **ห้ามแก้ `src/lib/viewModels.js`, `src/lib/scores.js`, `src/lib/sections.js`, `src/lib/schedule*`, `src/report/ReportContext.jsx`** — แชร์กับ PPTX/import/compare; มี test เดิม pin อยู่แล้ว
- Deploy ลำดับถัดไป (ไม่ใช่ใน plan นี้): ห้าม `firebase deploy` เปล่า/ห้าม unscoped; ใช้ `--only hosting:tmo --project wolfy-481609` เท่านั้น และต้อง confirm จากผู้ใช้ก่อนทุกครั้ง
- แก้ไฟล์โดย overwrite ทั้งไฟล์ ห้าม append (`>>`) · CSS class prefix `.tmo-` เท่านั้น · ใช้ตัวแปร token ไม่ hardcode สี · ห้าม letter-spacing กับอักษรไทย · ห้าม emoji/ไอคอนวาดมือ · ห้าม em dash ในประโยค UI · ห้ามแถบสีขอบซ้ายการ์ด · วันที่ `yyyy-mm-dd`, เวลา Asia/Bangkok UTC+7
- ฟอนต์ IBM Plex Sans Thai ไว้เหมือนเดิม (Anuphan ใน mockup คือ sketch artifact — ไม่เปลี่ยนฟอนต์)
- commit message ลงท้าย `Co-Authored-By: Claude Code <noreply@anthropic.com>`
- ทุก task จบด้วย `npm test` + `TZ=America/Los_Angeles npx vitest run` + `npm run build` ผ่านทั้งหมด
- Copy ที่ mockup เขียนว่า "ข้อมูลในภาพเป็นตัวอย่าง" **ไม่ต้องใส่**; footer ที่มีอยู่แล้ว "ที่มา: AI Agent Library (Wolfy) · นับเฉพาะรายการ approved" เก็บไว้

## Review Focus

1. **PPTX contract ห้ามหลุด** — ตัวเลขที่ pptx ใช้ (overviewVM output, `satisfactionLevel()`, `heatBin()`, field names) ต้อง byte-identical หลัง redesign → existing tests `src/lib/viewModels.test.js`, `viewModels8b.test.js`, `scores.test.js` รันทุก task; Task 4 มี step ให้ `git diff --stat src/lib/` ต้องว่าง
2. **ม่วง (= โหมดเทียบ/snapshot) ต้องไม่โผล่ในโหมด ล่าสุด (live)** — เงื่อนไขการแสดงผลต้อง key จาก `state.compareKey` / `resolved.isSnapshot` เหมือนเดิมทุกจุด → `src/report/resolveReport.test.js`, `selection.test.js` pin เป็น baseline; วิธีประกัน = ทุก task มีกฎ "ห้ามแก้ condition render" + Task 9 เก็บ grep-check: `rg -n "(compareKey|isSnapshot)" src/pages src/components | diff` กับ HEAD (ห้ามบรรทัดเงื่อนไขเพิ่ม/ลดในไฟล์นอก ReportBar.jsx ซึ่ง plan กำหนดไว้)
3. **Token integrity** — ทุก `var(--…)` ที่อ้างใน CSS ต้องมี definition; ชื่อ class ใหม่ต้องขึ้นต้น `.tmo-`; ไม่มี `letter-spacing` ใน CSS → test ใหม่ใน Task 1 pin ทั้งสามข้อ (class ที่เก่าอยู่แล้วแต่ไม่ `.tmo-` เช่น `.rpbar` ให้เป็น allowlist ใน test แทนการ rename — **ห้าม rename class ที่ JSX เก่ายังใช้**)
4. **ค่า null/ศูนย์ (ข้อมูลยังไม่มี)** — paths เดิม (`adoptionPct()` คืน null → "–", EmptyState, `gate.jsx`) ต้องไม่เปลี่ยนพฤติกรรม → existing logic tests pin; ทุก task ที่แตะหน้า report มี step "ห้ามแก้ condition render, แก้ได้เฉพาะ className/style ของ JSX"
5. **Hardcoded สีรั่ว** — สี hex ใหม่ต้องอยู่ใน tokens.css เท่านั้น (gradient/alpha literal อยู่ใน tokens.css หมดแล้วเช่นกัน) → test 4 ของ Task 1: hex ใน base/pages/report/training/manage.css ต้องปรากฏใน `HEX_ALLOW` (เริ่มต้น = hex เดิมทั้งหมดของแต่ละไฟล์ แต่ละ task ค่อยหดรายการตัวเอง) — ไฟล์ที่ยังไม่ถูกรีสไตล์จะยังเขียวเพราะ allowlist ยังประจำอยู่; ตอนจบ Task 9 ต้องเป็น `{ base:[], pages:[], report:[], training:[], manage:[] }`

---

### Task 1: tokens.css v2 — palette, purple/orange tokens, heat + status retarget

**Files:**
- Modify: `src/styles/tokens.css` (overwrite ทั้งไฟล์)
- Create: `src/lib/tokens.test.js`

**Interfaces:**
- Consumes: —
- Produces: ชื่อ token ทั้งหมดที่ task หลังอ้าง โดยที่ชื่อเดิม (มีใช้อยู่ใน CSS ปัจจุบัน) **ห้ามลบ/เปลี่ยนชื่อ** ให้ retarget ค่า: `--bg --sf --sf2 --line --line2 --tx --tx2 --mu --accent --navy --h0…--h4 --st-ready --st-pilot --st-progress --st-todo` · ชื่อใหม่: `--purple --purple-deep --purple-bg --purple-bg2 --purple-line --purple-line2 --purple-line3 --purple-tx --orange --watch-bg --watch-fg --gate-line --gate-bg --st-fg0…--st-fg3 --hf0…--hf4 --grad-hero --grad-warm --grad-sat --grad-cert --grad-cg1 --grad-cg2 --grad-cg3 --shadow-card --shadow-primary --shadow-rbar --r-card --r-ctl --r-pill --h-ctl --gap --accent-soft --tile-mute --tile-mute-fg --tile-cool --chip-new-bg --chip-new-fg --adopt-fill --hna-line --hna-fg --snap-dot --avatar-0…--avatar-4`

- [ ] **Step 1: เขียน failing test — สร้าง `src/lib/tokens.test.js`**

```js
// อ่านไฟล์เป็น text (node:fs + path relative กับ __dirname/..)
// const CSS_FILES = ['styles/tokens.css','styles/base.css','styles/pages.css','styles/report.css','styles/training.css','styles/manage.css']
// test 1: ทุก var(--x) ที่ปรากฏใน 6 ไฟล์ ต้องมี "  --x:" ใน tokens.css (regex เก็บ x โดยไม่รวม fallback ใน var())
// test 2: ไม่มี "letter-spacing" ใน tokens.css + base.css + report.css + training.css + manage.css (pages.css ตามไปใน Task 4 ที่แตะมัน)
//   รายชื่อ selector ที่ได้รับยกเว้น (upstream classes ให้ allowlist ชั่วคราวจนกว่าจะถูกรีสไตล์ใน task ของมัน)
// test 3: class selector ทั้งหมดใน 5 ไฟล์ css (ไม่นับ tokens) ขึ้นต้นด้วย ".tmo-" เท่านั้น
//   allowlist selector ที่ non-.tmo- อยู่แล้ว: ".rpbar" (report.css), selector element พื้นฐาน ("body", "html", ":root", "*", "::backdrop") — class เก่าอื่นๆ ที่ไม่ผ่านและไม่ใช่ allowlist = ต้องแก้ใน task ที่แตะไฟล์นั้น
// test 4 (hex-allowlist map): export const HEX_ALLOW = { base:[], pages:[], report:[], training:[], manage:[] }
//   ก่อน Task 4 ให้ใส่ hex เดิมทั้งหมดของแต่ละไฟล์เป็น allowlist (จุดประสงค์ test 4 ตอนแรก = gate การปรับ new hex ให้เข้าทาง tokens)
//   ทุก task ที่ restyle ไฟล์นั้น ต้องลบรายการออกจาก allowlist ให้หมดก่อน commit — hex ใหม่ห้ามเข้า allowlist เด็ดขาด → test อ่าน HEX_ALLOW แล้ว assert ว่าทุก hex ที่พบอยู่ใน allowlist
```

- [ ] **Step 2: รัน test ให้ fail**

Run: `npx vitest run src/lib/tokens.test.js`
Expected: FAIL — test 1 (`--purple`/`--hf0` ยังไม่มี) และ test 4 (HEX_ALLOW ว่าง แต่ css ยังมี hex เก่า) fail ส่วน test 2/3 ตั้งใจให้ผ่าน (test 2: letter-spacing ที่มีแค่ pages.css ให้ยอมผ่านจนเลย Task 4 — วิธี: ตรวจเฉพาะ tokens.css/base.css/report.css/training.css/manage.css ก่อน รายการ class เก่าให้ allowlist)

- [ ] **Step 3a: เติม `HEX_ALLOW` จริง (auto-generate แล้วคัดลอก)**

Run: `node -e "const fs=require('fs');for(const f of ['base','pages','report','training','manage']){const s=fs.readFileSync('src/styles/'+f+'.css','utf8');const hex=[...s.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map(m=>m[0].toLowerCase());console.log(f+': '+JSON.stringify([...new Set(hex)]))}"` แล้วคัดลอกผลลัพธ์ลงใน `HEX_ALLOW` (ถ้าอยาก heuristic หยาบ: ค่า `#fff` ใช้รวมได้ — ค่าเฉพาะใน comment ไม่นับ)

- [ ] **Step 3b: Overwrite `src/styles/tokens.css` ด้วยค่า v2 (ทุกค่านี้คือจาก System.dc.html)**

```css
/* neutrals */
--bg: #F3F6FB; --sf: #FFFFFF; --sf2: #F7F9FC;
--line: #D9E2EE; --line2: #E6ECF4;
--tx: #1A2138;    /* ink หลัก */
--tx2: #4A5B73; --mu: #8392A8; --ink-deep: #0F2A6B; --ink-dark: #0F1B2D;
/* brand */
--accent: #1F5BE0; --navy: #0F2A6B;         /* --navy ใช้กับ roadmap version chip/เน้นเข้ม */
--purple: #6B4FD8; --purple-deep: #4C31A8;
--purple-bg: #F5F1FE; --purple-bg2: #EFEAFD;
--purple-line: #D6CBFA; --purple-line2: #E6D9F7; --purple-line3: #B79BEF;
--purple-tx: #5A4B78;
--orange: #F5A623;      /* In Progress เท่านั้น */
--watch-bg: #FFF3DC; --watch-fg: #9A5B00;
--gate-line: #E3B98A; --gate-bg: #FFF9F1;
/* semantic */
--ok: #0E8A45; --ok-bg: #E3F7EB; --bad: #D93A40; --bad-bg: #FDE8E9;
/* status = สี legend ของ AI Agent Library (ห้ามเพี้ยน: agent-library/src/lib/status.js) */
--st-ready: #15803d; --st-pilot: #4a6fa5; --st-progress: #f5a623; --st-todo: #9ca3af;
/* tints/soft accents (ชื่อเดียวกับที่ mockup ใช้ซ้ำหลายหน้า) */
--accent-soft: #EAF2FF;
--tile-mute: #EEF2F8; --tile-mute-fg: #6B7A90; --tile-cool: #EEF4FF;
--chip-new-bg: #DCE9FF; --chip-new-fg: #1847B8;
--adopt-fill: #3374F5;
--hna-line: #D3DCE8; --hna-fg: #9AA7BA;
--snap-dot: #F5A524;
--avatar-0: #DCE9FF; --avatar-1: #CFE0FF; --avatar-2: #C2D8FF; --avatar-3: #B5D0FF; --avatar-4: #A9C8FF;
/* heatmap 5 bins เดียวสีน้ำเงิน (bg/fg) */
--h0: #EEF2F8; --h1: #D9E8FF; --h2: #A9C8FF; --h3: #4F8DF7; --h4: #1A4FD1;
--hf0: #7B8AA0; --hf1: #0F2A6B; --hf2: #0F2A6B; --hf3: #FFFFFF; --hf4: #FFFFFF;
/* gradient (literal เก็บที่นี่ที่เดียว) */
--grad-hero: linear-gradient(155deg,#FFFFFF 0%,#EEF4FF 46%,#F2EDFE 100%);
--grad-warm: linear-gradient(150deg,#FFFFFF,#F1F5FF,#FAF2EA);
--grad-sat: linear-gradient(155deg,#FFFFFF,#FFF7EA);
--grad-cert: linear-gradient(155deg,#FFFFFF,#F1EEFE);
--grad-cg1: linear-gradient(150deg,#FFFFFF,#F1F5FF);
--grad-cg2: linear-gradient(150deg,#FFFFFF,#F6F2FE);
--grad-cg3: linear-gradient(150deg,#FFFFFF,#FFF9F1);
--grad-logo: linear-gradient(145deg,#4F8DF7,#1F5BE0,#6B4FD8);
/* geometry */
--r-card: 20px; --r-ctl: 12px; --r-pill: 999px; --h-ctl: 42px; --gap: 16px;
--shadow-card: 0 1px 2px rgba(15,27,45,.04), 0 10px 28px rgba(31,91,224,.05);
--shadow-primary: 0 6px 16px rgba(31,91,224,.26);
--shadow-rbar: 0 10px 28px rgba(84,49,160,.06);
```

- [ ] **Step 4: รัน test ให้ผ่าน**

Run: `npx vitest run src/lib/tokens.test.js`
Expected: PASS (tokens.css เองไม่มี class selector จึงไม่เข้าเงื่อนไข test 2/3/4 — test 1 หา var definition อย่างเดียว)

- [ ] **Step 5: รัน test ชุดเต็ม + build**

Run: `npm test && npm run build`
Expected: PASS ทั้งคู่ (ทุกชื่อ var เดิมยังอยู่ capitalize ไม่เพี้ยน — ถ้า FAIL แปลว่า tokens ใหม่ตัดชื่อที่ css เก่ายังใช้ ให้เพิ่มชื่อนั้นกลับด้วยค่าจากตาราง)

- [ ] **Step 6: Commit**

```bash
git add src/styles/tokens.css src/lib/tokens.test.js
git commit -m "style: v2 design tokens - palette, purple compare family, AI-library status legend"
```

---

### Task 2: Shell — AppNav เป็น sidebar 248px + App.jsx layout

**Files:**
- Modify: `src/components/AppNav.jsx` (overwrite)
- Modify: `src/App.jsx` (เฉพาะส่วน layout/return, ห้ามแตะ auth/report logic)
- Modify: `src/styles/base.css`

**Interfaces:**
- Consumes: tokens จาก Task 1
- Produces: layout class `.tmo-shell` (grid `248px auto`, min sidebar 220px), `.tmo-side`, `.tmo-side-logo`, `.tmo-side-nav`, `.tmo-side-item`, `.tmo-side-item.on` — หน้า report ทั้งหมด render ใน column ขวา; AppNav ยัง export default เดิม รับ props เดิม (route, onNavigate, role ฯลฯ) **ห้ามเปลี่ยน signature**

- [ ] **Step 1: สร้าง `<Icon>` เล็กใน AppNav.jsx + rewrite เป็น sidebar**

`const Icon = ({ d, size = 20 }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>` — 6 path strings (จาก Main.dc.html ล้วน ห้ามร่างใหม่):
```
aiSdlc: "M4 4h7v7H4z M13 4h7v4h-7z M13 10h7v10h-7z M4 13h7v7H4z"
pilot: "M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1 M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M21 20v-1a4 4 0 0 0-3-3.9 M16 4.1a3.5 3.5 0 1 0 0 6.8"
training: "M22 10 12 5 2 10l10 5 10-5z M6 12v5c3 2 9 2 12 0v-5"
wolfy: "M5 19c1-4 3-6 7-8 M15 9l-6 6 M14 4c4 0 6 2 6 6-1 4-4 7-9 9l-6-6c2-5 5-8 9-9z"
tmoRoadmap: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z M9 4v14 M15 6v14"
certificate: "M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M8.2 13.9 7 22l5-3 5 3-1.2-8.1"
```
- ยังใช้ `TABS` เดิม + link เดิม (`href="#/…"`) — **ห้ามเปลี่ยน route/labels/role condition (`roleAtLeast`)**
- Item = icon tile 44px (bg `var(--sf2)`, radius 12) + label; active (`.on`) = bg `var(--accent-soft)` (token จาก Task 1) + `--accent` + weight 600 + `--shadow-card` · hover = `--sf2` · ปุ่มจัดการข้อมูล (`roleAtLeast(role,'editor')` เดิม) อยู่ล่างสุดของ sidebar แยก section · header ของ sidebar: text "Wolfy" + badge `--grad-logo` (AppNav เดิมมี brand "TMO Performance Dashboard" อย่าเพิ่งลบทิ้ง — เก็บเป็นชื่อย่อ/เวอร์ชันใต้โลโก้)
- Responsive: breakpoint เดิม (เปิด inspect ปัจจุบัน) — ต่ำกว่า 900px ย่อ sidebar เป็น icon rail 68px (label ซ่อน, tooltip title attr) หรือคง behavior เดิม; ห้ามหายไปทั้งแถบ

- [ ] **Step 2: แก้ `App.jsx` shell**

`.tmo-shell { display:grid; grid-template-columns:248px minmax(0,1fr); min-height:100vh }` (sidebar min-width 220 ผ่าน media) · `main.tmo-page { padding: 24px 32px; max-width: 1240px; }` content อยู่ column ขวาคู่กับ ReportBar เหมือนเดิม · **ห้ามแก้ลำดับ auth guard / provider / ExportModal mount** (AppNav props เดิม `{active, role, email, onSignOut}` ผ่านเหมือนเดิม)

- [ ] **Step 3: รัน test + build (+ หด HEX_ALLOW.base)**

Run: `npm test && npm run build`
Expected: PASS ทั้งคู่; แล้วเอา mockup `Main.dc.html` มาเทียบ sidebar: โครงสร้าง/sี/ไอคอนตรง · เช่นกัน ลบ `#fff` ออกจาก `HEX_ALLOW.base` (เหลือ `[]`) — base.css v2 ใช้ token ล้วน (ขาว = `--sf`)

- [ ] **Step 4: Commit**

```bash
git add src/components/AppNav.jsx src/App.jsx src/styles/base.css src/lib/tokens.test.js
git commit -m "style: sidebar shell - icon nav, wolfy gradient badge"
```

---

### Task 3: ReportBar + report.css — v2 bar และม่วงเฉพาะโหมดเทียบ/snapshot

**Files:**
- Modify: `src/report/ReportBar.jsx` (เฉพาะ className/style, **ห้ามแก้ condition ใดๆ** ที่ key จาก `state.compareKey`/`resolved.isSnapshot`)
- Modify: `src/styles/report.css`

**Interfaces:**
- Consumes: tokens Task 1, `useReport()` เดิม
- Produces: classes `.rpbar`, `.rpbar.cmp`, `.rpbar .snapnote` ที่ PilotPage/หน้าอื่นอ้างต่อ

- [ ] **Step 1: Restyle ReportBar**

Bar = การ์ดขาว `border-radius: 16px; padding: 16px; box-shadow: var(--shadow-card); background: var(--sf);` · Segmented pills สูง 32 radius 9: on = white bg + `--accent` + weight 600, off = `--tx2` · Selects/inputs สูง 42 radius 12 border `--line` (element ตัวเดิม (select/button) คงไว้ เปลี่ยน skin เท่านั้น)
- ระบบเดิมที่ item ถูกเปิด/ปิด/มี badge คงเหมือนเดิม — เปลี่ยนแต่ skin

- [ ] **Step 2: เพิ่มโหมดม่วง (compare) โดยใช้ class ที่ condition เดิมเติม**

```css
.rpbar.cmp { background: var(--sf); border: 1px solid var(--purple-line2); box-shadow: var(--shadow-rbar); }
.rpbar.cmp .lbl { color: var(--purple); }
.rpbar.cmp .seg { background: var(--purple-bg); } .rpbar.cmp .seg .on { color: var(--purple-deep); }
.rpbar.cmp .seg .off { color: var(--purple-tx); }
.rpbar.cmp .ctl-compare { border-color: var(--purple-line3); background: var(--purple-bg); color: var(--purple-deep); } /* ctl ขยาย/เปลี่ยนรอบ เทียบกับ */
.snapnote { display:inline-flex; gap:8px; align-items:center; color: var(--watch-fg); font-size:12.5px; }
.snapnote::before { content:""; width:7px; height:7px; border-radius:50%; background:var(--snap-dot); }
```

Snapshot note ใช้ข้อมูลจริง (อย่า hardcode "28 พ.ย."): `Snapshot {thaiDate(takenAt)} · อ่านอย่างเดียว` — ใช้ helper วันที่ที่มีอยู่แล้ว (`src/lib/thaiDate*`) · `useReport()` บอก `isSnapshot`/`snapshot` อยู่แล้ว — ต่อ class `.cmp` จาก `state.compareKey` OR `isSnapshot` (จุดเดียวกับ logic เดิม)

- [ ] **Step 3: รัน test + build + ยืนยัน logic ไม่เปลี่ยน**

Run: `npm test && npm run build && git diff src/report/ReportBar.jsx`
Expected: PASS ทั้งคู่; diff ต้องเป็น className/style เท่านั้น — ถ้ามีบรรทัด logic เปลี่ยนให้ revert บรรทัดนั้น

- [ ] **Step 4: Commit (+ หด HEX_ALLOW.report)**

ลบ `#2e7d32 #c62828 #fff` ออกจาก `HEX_ALLOW.report` (report.css v2 ใช้ token ล้วน) แล้ว:

```bash
git add src/report/ReportBar.jsx src/styles/report.css src/lib/tokens.test.js
git commit -m "style: v2 report bar - purple compare mode, amber snapshot note"
```

---

### Task 4: OverviewPage — hero donut, KPI tiles, status bar, SDLC groups + merge Deployment

**Files:**
- Modify: `src/pages/OverviewPage.jsx` (overwrite เฉพาะ return/JSX)
- Modify: `src/styles/pages.css`
- Create: `src/lib/phaseGroups.js` + `src/lib/phaseGroups.test.js`
- จัด styling ให้: `src/components/KpiRow.jsx`, `src/components/StatusBar.jsx` (ใช้หน้าเดียวกับ overview; task 5–6 ใช้ต่อ)

**Interfaces:**
- Consumes: `overviewVM(aiSdlc, downloads)` (ห้ามแก้ VM), tokens Task 1, `.rpbar` Task 3
- Produces: `groupPhases(phases) -> [{ group: 'Development', items: [...phaseItems of Development + Deployment], note?: 'deployment' }]` — item fields เดิม `{phase, item:{stage,sampleProcess,ru,pilot}}`; `mergeDeployment(phases)` map Deployment items เข้า Development group (Development ไม่อยู่ = คืน phase เดิมคนเดียวเป็นกลุ่มของตัวเอง) — ใช้โดยหน้านี้เท่านั้น (PPTX ยังไม่ใช้)

- [ ] **Step 1: เขียน failing test `src/lib/phaseGroups.test.js`**

```js
// test mergeDeployment:
//   phases=[{phase:'Development',items:[{stage:'Build',…}]},{phase:'Deployment',items:[{stage:'Deployment',…}]}]
//   -> groups=[{group:'Development',items:[Build…,Deployment…]}] และ note 'deployment'
//   phases=[{phase:'Test',items:[…]},{phase:'Deployment',items:[…]}] (ไม่มี Development) -> Deployment คงเป็น group เดี่ยว
//   phases ไม่มี Deployment -> output เทียบเท่า input (group per phase)
//   ลำดับ: Deployment items ต่อท้าย Development เสมอ ไม่เรียงสลับ
```

- [ ] **Step 2: รัน test ให้ fail**

Run: `npx vitest run src/lib/phaseGroups.test.js`
Expected: FAIL — module ไม่มี

- [ ] **Step 3: Implement `mergeDeployment(phases)` ใน `src/lib/phaseGroups.js`**

Map ตามข้อ 1 ล้วน — คืน array ใหม่ ไม่ mutate phases เดิม (`phases.map` + spread items)

- [ ] **Step 4: รัน test ให้ผ่าน แล้วรัน test เดิมของ VM**

Run: `npx vitest run src/lib/phaseGroups.test.js src/lib/viewModels.test.js src/lib/viewModels8b.test.js`
Expected: PASS ทั้งหมด — `git diff --stat src/lib/viewModels.js` ต้องว่าง

- [ ] **Step 5: Rewrite JSX ของ `OverviewPage.jsx`**

- Header: "ภาพรวม AI-SDLC" (แทน "AI - SDLC")
- Hero card: `background: var(--grad-hero); border-radius: var(--r-card); padding: 28px; box-shadow: var(--shadow-card);` ซ้าย = title + sub (pilotUpPct ขึ้นต้น) ขวา = donut SVG: `viewBox 0 0 120 120`, วงนอก r48 stroke 12 สี `var(--line)`/เทา `#E6ECF4`, วงค่า r48 stroke 12 สี `--accent`, `stroke-dasharray: 301.6`, `stroke-dashoffset: 120.6` (offset คงที่; dasharray ที่แสดง = `301.6 * (100 - pct)/100`) + ตัวเลขกลาง 26px `--tx` + label 12px `--tx2`
- KPI row: restyle `KpiRow.jsx` เป็น tiles — icon tile 44px bg tint (`--accent-soft`), icon 20px stroke 1.75 สี `--accent`, ค่า 26px `--tx` weight 700, label 12.5px `--tx2`; ข้อมูล KPI จาก data เดิม (overview: Agents, Skills, SDLC Processes, Pilot สำเร็จ) — ห้ามแกะ Delta logic ใน KpiRow เปลี่ยนแค่ className ของ Delta wrapper (pill styling ถ้าจำเป็นก็ทิ้งไว้ ไม่บังคับ)
- สถานะรวม card: `StatusBar.jsx` restyle — bar แนวนอน flex สูง 14px radius 999 ต่อ segment สี `--st-*` (Ready `#15803d`, Pilot `#4a6fa5`, In Progress `#f5a623`, To Do `#9ca3af`) width flex ตาม count; legend ใต้ bar: dot 8px + label 12.5px + จำนวน bolder — **status count/label เดิมจาก `progressBucket()` ห้ามแกะ**
- SDLC groups list: ใช้ `mergeDeployment(overviewVM.phases)` — แถวกลุ่ม: header row (title + เซลล์ side 112px), แถวละ process: `<row> <proc> <ru count> <pilot count>` · ใต้กลุ่ม Development มี footer "Deployment นับเป็นส่วนหนึ่งของ Development" · กลุ่มการ์ดขาว `--r-card` padding 24 gap `--gap` · คอลัมน์แรกกว้าง 112px ไม่ซ้ำระยะ (การ merge แก้ปัญหาเดิม "column แรกซ้ำ")
- Portal Downloads: restyle เป็นการ์ด เดิมอยู่แล้ว — ปรับ r/เงา/padding ตาม token; รายการ top 5 + bar ใช้ `--accent` (bar bg `--sf2`, fill `--accent` สูง 6px r3)
- เก็บ footer เดิม "ที่มา: AI Agent Library (Wolfy) · นับเฉพาะรายการ approved" และ condition render ทั้งหมด (loading/error aiSdlc ไม่แตะ)

- [ ] **Step 6: เพิ่ม CSS ใน `pages.css` (ลบทิ้งส่วนที่เลิกใช้ในไฟล์นี้ได้ถ้ารู้ว่าหน้าไหนใช้ — ตรวจ grep class ก่อน)**

کلาสใหม่ `.tmo-ov`, `.tmo-hero`, `.tmo-hero .donut`, `.tmo-kpi-tile`, `.tmo-status-card`, `.tmo-status-seg`, `.tmo-status-lg`, `.tmo-sdlc-groups`, `.tmo-sdlc-group`, `.tmo-sdlc-row`, `.tmo-dl-panel` — ใช้ token ล้วน (สี/r/เงา) ลบ segment ของ style เก่าที่เลิกใช้ (หน้าเดิมไม่เหลือแล้ว) · Responsive ≤900px: hero stack 1 คอลัมน์, donut ขยับบนขวา

- [ ] **Step 7: รัน test + build + lint tokens**

Run: `npm test && npm run build && npx vitest run src/lib/tokens.test.js`
Expected: PASS ทั้งหมด — **ถ้า test 4 (hex) fail ก็คือยังมี hex เก่าเหลือใน pages.css ให้ลบรายการนั้นออกจาก HEX_ALLOW และลบ/แปลง hex นั้นใน css จนผ่าน** (next task ใช้ไฟล์เดียวกัน)

- [ ] **Step 8: Commit**

```bash
git add src/pages/OverviewPage.jsx src/styles/pages.css src/components/KpiRow.jsx src/components/StatusBar.jsx src/lib/phaseGroups.js src/lib/phaseGroups.test.js
git commit -m "feat: overview v2 - hero donut, KPI tiles, merged SDLC groups w/ Deployment fold"
```

---

### Task 5: PilotPage + Heatmap — insight tiles, team grid, bar cells, delta chips

**Files:**
- Modify: `src/pages/PilotPage.jsx` (เฉพาะ JSX)
- Modify: `src/components/Heatmap.jsx` + legend ในไฟล์เดียวกัน
- Modify: `src/styles/pages.css`

**Interfaces:**
- Consumes: `pilotVM(pilot, prevPilot)` + `satisfactionLevel()` (`scores.js` ห้ามแก้), KpiRow/Delta จาก Task 4, tokens Task 1, `.rpbar.cmp` Task 3
- Produces: classes `.tmo-insights`, `.tmo-insight`, `.tmo-team-grid`, `.tmo-heat` ที่หน้า manage preview อ้างต่อได้

- [ ] **Step 1: Summary → 3 insight cards**

`pilotVM.summary{leader,emptyStage,watch}` เปลี่ยนการ์ดสรุปเดิมเป็น 3 tiles: icon tile 44px + title 14px + text 12.5px — สี tile ตามความหมาย: นำอยู่ `--accent-soft`/`--accent`, ยังว่าง `--tile-mute`/`--tile-mute-fg` (token Task 1), ต้องติดตาม `--watch-bg`/`--watch-fg` — **text/content ของ summary ห้ามเปลี่ยน** (icon ไม่บังคับ)
  · เงื่อนไข render เดิม (summary เป็น null/ว่าง) คงเดิม

- [ ] **Step 2: Team grid restyle**

ถ้าเดิมเป็น table → เปลี่ยนเป็น `<div class=".tmo-team-grid">` `grid-template-columns: 200px repeat(5, minmax(124px, 1fr))`; header row + row per team:
- เซลล์ทีม: avatar tile 32px radius 10 สีวน 5 เฉด `#DCE9FF,#CFE0FF,#C2D8FF,#B5D0FF,#A9C8FF` (สร้าง token `--avatar-0…--avatar-4` ใน Task 1) text `--ink-deep` + ชื่อ weight 600 + chip "ใหม่" (`--chip-new-bg`/`--chip-new-fg` token Task 1)
- Maturity: pill Team = `--accent`/white, Individual = `--tile-mute`/`--tx2`
- Actual adoption: หลัก "18/700" 15px w600 + เศษ (ตัวส่วน 12px `--tx2`) + Delta pill + bar และ delta chip: bg white text `--ok` radius 6 (ติดกับตัวเลข)
- bar: สูง 6px r3 fill `--adopt-fill` (token Task 1) max-width 130px
- Satisfaction: `satisfactionLevel(score,max)` แล้ว map เป็น pill (ใช้ return เดิม ห้ามเขียน threshold ใหม่): ดีมาก `--ok-bg`/`--ok` · ดี `#DCE9FF`/`#1847B8` · ควรปรับ `--watch-bg`/`--watch-fg`
- ระบบ "เทียบรอบ" เดิม (`prevPilot`) — Delta เดิมอยู่แล้ว ให้แสดงต่อเมื่อ compare active (condition เดิม)

- [ ] **Step 3: Heatmap restyle (ใช้ร่วมทุกที่)**

`Heatmap.jsx`: เซลล์ min-height 58px radius 12 padding 8; text ใช้ `--hf0…--hf4` กับ bg `--h0…--h4` · na cell: dashed border `--hna-line` text `--hna-fg` แสดง "—" + "ยังไม่ commit" 12.5px · stage header: stage + totalSkills 13px · legend รูปแบบใหม่: swatch 5 สีเรียง (deep สุดท้าย) + label "0%"…"100%" + กล่อง dashed ตัวอย่าง ยังไม่ commit · delta chip เดิมของ heat เก็บไว้ (bg white `--ok`) · **heatBin/reason logic จาก `scores.js` ห้ามแก้**

- [ ] **Step 4: Footer + CSS**

Footer ของหน้า: "ส่วนต่างในแถบม่วงคือผลต่างจากรอบที่เทียบ (จุด %) · Deployment นับรวมใน Development" (เฉพาะบรรทัดแรกแสดงเมื่อ compare, บรรทัด Deployment แสดงตลอด) · CSS ใหม่ใน `pages.css` ใช้ token ล้วน, responsive ≤900px grid auto-fit

- [ ] **Step 5: รัน test + build**

Run: `npm test && npm run build && npx vitest run src/lib/tokens.test.js`
Expected: PASS ทั้งหมด — `scores.test.js`, `viewModels.test.js` การันตีว่า level/bin ไม่เปลี่ยน

- [ ] **Step 6: Commit**

```bash
git add src/pages/PilotPage.jsx src/components/Heatmap.jsx src/styles/pages.css src/styles/tokens.css
git commit -m "style: pilot v2 - insight tiles, team grid, heat bins w/ fg labels"
```

---

### Task 6: CertificatesPage — cert hero, group head gradients, holder rows, proof thumbs

**Files:**
- Modify: `src/pages/CertificatesPage.jsx` (เฉพาะ JSX)
- Modify: `src/styles/training.css` (ส่วน `.tmo-cg2/*` และ cert)

**Interfaces:**
- Consumes: `useReport()` เดิม, KpiRow (Task 4), tokens Task 1
- Produces: classes `.tmo-cert-hero`, `.tmo-cgrp`, `.tmo-holder`

- [ ] **Step 1: KPI → hero + provider cards**

Hero card (แทน KPI แถว): `background: var(--grad-cert); border-radius: var(--r-card); padding: 28px;` — ผู้ได้รับทั้งหมดตัวเลข 44px `--ink-deep` + label; KPI ย่อยราย provider ใช้ KpiRow ที่ restyle แล้วจาก Task 4 (ค่าจาก `useReport`/data เดิม ห้ามเปลี่ยน input) · ถ้ามี warn delta "ขาด N" ใช้ pill `--watch-bg`/`--watch-fg`

- [ ] **Step 2: Group heads**

`.tmo-cgrp` การ์ดขาว `--r-card` padding 24; header ของ card = gradient band `--grad-cg1/2/3` สลับตาม index `i % 3` + badge 44px สีขาว radius 13 border `--line2` (ใส่ abbr/logo) + ชื่อ provider 16px + จำนวน 28px `--accent` · ข้อมูล/logo เดิมจาก master certType ใช้เหมือนเดิม

- [ ] **Step 3: Holder rows**

row: 38px circle bg `--accent-soft` (มีหลักฐานแนบ) / `--tile-mute` (ไม่มี) text `--ink-deep` ขยี้ 12.5px + ชื่อ + date; chip "ใหม่" `--ok-bg`/`--ok` (badge เดิมจาก compare logical condition เดิม) · proof thumb: 52×38 radius 8 border `--line2`, ปุ่ม "แนบรูป" ข้อความ `--watch-fg`, hover เดิม · lightbox modal เดิมไม่แตะ · footer: "กดที่รูปใบ certificate เพื่อขยายดู" (ถ้ามี footer นี้อยู่แล้วให้เก็บ — ห้ามเพิ่มถ้ายังไม่มี)

- [ ] **Step 4: CSS + responsive**

เฉด/เงาจาก token; ≤900px กลุ่มเรียง 1 คอลัมน์

- [ ] **Step 5: รัน test + build**

Run: `npm test && npm run build && npx vitest run src/lib/tokens.test.js`
Expected: PASS ทั้งหมด

- [ ] **Step 6: Commit**

```bash
git add src/pages/CertificatesPage.jsx src/styles/training.css
git commit -m "style: certificates v2 - gradient group heads, holder rows, proof thumbs"
```

---

### Task 7: Training — views toggle, warm hero, journey + gate, schedule slide

**Files:**
- Modify: `src/pages/TrainingPage.jsx`, `src/pages/TrainingOverview.jsx`, `src/pages/TrainingSchedule.jsx` (เฉพาะ JSX)
- Modify: `src/styles/training.css`

**Interfaces:**
- Consumes: `useReport()`, KpiRow/Delta (Task 4), tokens Task 1
- Produces: classes `.tmo-tview`, `.tmo-warm`, `.tmo-journey2`, `.tmo-gate`, `.tmo-slidebox` (overwrite เดิม)

- [ ] **Step 1: Views toggle (`TrainingPage.jsx`)**

แทน tab เดิม: pill toggle สูง 34 radius 9 — on `--accent-soft`/`--accent`, off transparent/`--tx2` + label "ภาพรวม" / "ตารางเรียน" (mockup มี icon ประกอบ แต่ใช้ได้เฉพาะ icon ที่มีอยู่แล้วใน codebase — ไม่บังคับ) · program ctl (เลือก program) สูง 42 radius 12 border `--line` — **routing/condition เดิม (ภาพรวม vs ตารางเรียน) ห้ามแก้**

- [ ] **Step 2: TrainingOverview — warm hero + KPI**

Hero แทน `--navy` เดิม: `background: var(--grad-warm); border-radius: var(--r-card); padding: 28px;` ซ้าย title 30px `--tx` + sub 13.5px + tags: format → `--accent-soft`/`--chip-new-fg`, ระยะเวลา → `--bg`/`--tx2`, เลข batch → `--watch-bg`/`--watch-fg` (ค่าจำนวน/สัปดาห์/batch จาก data จริง — อย่า hardcode "12"/"Batch 4", render จาก program fields) + cover image (ถ้ามี) ขวา radius 12 · KPI เดิมใช้ KpiRow ที่ restyle แล้วจาก Task 4 (satisfaction ใบที่ใช้ gradient เปลี่ยนเป็น class variant `--grad-sat`, ตัวเลข 26px `--tx`) — ค่า KPI เดิมจาก data ไม่แตะ

- [ ] **Step 3: Journey + gate**

Journey: เปลี่ยน layout → `display:flex; flex-wrap:wrap; gap:16px` card ละ `flex:1 1 200px; min-width:196px; max-width:230px; padding:14px;` bg เดียวหมด `--tile-cool` (token Task 1), chip Step: `stepNo` ใน pill พื้นขาว radius 999 ขอบ `--line` ตัวเล็ก 11px · title 13.5px, desc 12px `--tx2` · Gate card: `flex:0 0 176px` dashed border `--gate-line` bg `--gate-bg`, shield icon 34px ใน tile `--watch-bg`/`--watch-fg` + "ผ่านเกณฑ์" (เปอร์เซ็นต์จาก data ถ้ามี) · เนื้อหา title/desc/duration/format จาก `journey steps` ใน data เดิม (ห้ามเปลี่ยน source)

- [ ] **Step 4: Schedule slidebox**

การ์ดขาว `--r-card` padding 24; header title 24px; ด้านในปฏิทิน/วัน/สถานะ สีเดิมเป็น semantic: Scheduled `--accent-soft`, Done `--ok-bg`, Cancelled `--bad-bg`, ตัววัน 12px — layout เดิมแต่ skin v2 · responsive เดิม

- [ ] **Step 5: รัน test + build**

Run: `npm test && npm run build && npx vitest run src/lib/tokens.test.js`
Expected: PASS — schedule.test.js ยังเขียว; ตรวจว่า HEX_ALLOW.training เหลือตามที่ควร (ถ้าส่วน wolfy/tmo-rm ยังไม่ถูกแตะใน task นี้ hex เก่า `#26304d…` ยังอยู่)

- [ ] **Step 6: Commit**

```bash
git add src/pages/TrainingPage.jsx src/pages/TrainingOverview.jsx src/pages/TrainingSchedule.jsx src/styles/training.css src/lib/tokens.test.js
git commit -m "style: training v2 - warm hero, toggle pills, journey + gate cards"
```

---

### Task 8: Manage — rail sidebar v2, forms, heat preview

**Files:**
- Modify: `src/pages/manage/ManageLayout.jsx` (rail skin), `src/styles/manage.css`
- Modify: `src/pages/manage/PilotForm.jsx` (เฉพาะ className ของ markup ที่มีอยู่แล้ว — ไม่เพิ่ม structure)

**Interfaces:**
- Consumes: tokens Task 1, Heatmap (Task 5)
- Produces: classes `.tmo-mrail`, `.tmo-mform` ที่ form หน้าเดิมอ้าง

- [ ] **Step 1: Rail restyle**

Rail ซ้ายเดิม → ภาษาเดียวกับ sidebar ใหม่: bg `--sf2`, item active `--accent-soft`/`--accent` + radius 12, icon Lucide 20px stroke 1.75, label 13px; width 220px · **routing/role gate ใน ManageLayout ห้ามแก้**

- [ ] **Step 2: Forms skin**

`.tmo-mform` การ์ด `--r-card` padding 24 เงา `--shadow-card`; inputs/textarea/select สูง 42 radius 12 border `--line`; หน้าตา focus border `--accent`; readonly (เช่น field ที่ admin-only) border `--purple-line2` bg `--purple-bg` text `--purple-tx`; ปุ่ม primary: `--accent` + `--shadow-primary`, สูง 42 radius 12, secondary: ขาว border `--line` · SaveBar เดิม restyle (sticky footer การ์ดขาว) · validation/expectedUpdatedAt/stale logic **ห้ามแก้แม้แต่นิด** · PilotForm หากใช้ Heatmap ให้รับ fg ขั้วจาก Task 5 อัตโนมัติ, ปรับเฉพาะ className

- [ ] **Step 3: รัน test + build**

Run: `npm test && npm run build && npx vitest run src/lib/tokens.test.js`
Expected: PASS — `cloneDraft/concurrency/scheduleEdit` tests เขียว; HEX_ALLOW.manage ต้องว่าง (`[]`) — hex เก่าของ manage.css ถูกแปลงเป็น tokens ทั้งหมด

- [ ] **Step 4: Commit**

```bash
git add src/pages/manage/ManageLayout.jsx src/pages/manage/PilotForm.jsx src/styles/manage.css src/lib/tokens.test.js
git commit -m "style: manage v2 - sidebar rail, form controls, concurrency UI unchanged"
```

---

### Task 9: Wolfy + TMO Roadmap — การ์ด retheme + version strip + รูปเดี่ยว

**Files:**
- Modify: `src/pages/WolfyPage.jsx`, `src/pages/TmoRoadmapPage.jsx` (เฉพาะ JSX)
- Modify: `src/styles/training.css` (ส่วน wolfy/tmo-rm)

**Interfaces:**
- Consumes: tokens Task 1; Delta/KpiRow ที่ใช้ร่วม ถ้ายังมีจุดเหลือ
- Produces: — (หน้าสุดท้าย)

- [ ] **Step 1: Wolfy retheme**

`.tmo-cur` strip → การ์ดขาว `--r-card` padding 20: version 26px `--tx` + highlight + progress bar (segments ใช้สี R/D/U: Released `--ok`, Developing `--accent`, Upcoming `--tx2`/`--mu` — ตาม deck ไฟเดิม — **ไม่แตะ data/logic**) · `.tmo-rmc` การ์ด: r 20, padding 24, header title 18px, version pill bg `--accent-soft`, `border-top 4px var(--c)` เดิม **ลบออก** (กฎ: ห้ามแถบสีขอบซ้าย, ใช้ pill สีแทน + บรรทัดชั้น)

- [ ] **Step 2: TMO Roadmap retheme**

Header + รูปเดี่ยว: การ์ดขาว `--r-card` padding 24; `<figure>` เดิม — image radius 12 full width, caption 13px `--tx2` + วันที่ updated · edit/replace UI (ปุ่ม/img slot เดิม) ใช้อินพุต v2 · **logic รูปเดี่ยว + write-once storage ห้ามแก้**

- [ ] **Step 3: รัน test + build + กวาดขั้นสุดท้าย**

Run: `npm test && npm run build && npx vitest run src/lib/tokens.test.js && git diff --stat src/lib/ src/export/`
Expected: PASS ทั้งหมด และ diff สองไดเรกทอรี **ต้องว่าง** (ยกเว้น `phaseGroups.js`, `phaseGroups.test.js`, `tokens.test.js` ที่เป็นไฟล์ใหม่ของ plan) · **ขั้นตอนก่อนหน้าเดียวกัน: HEX_ALLOW ทั้ง 5 ไฟล์ต้องเป็น array ว่าง** (`{ base:[], pages:[], report:[], training:[], manage:[] }`) · เพิ่มเติม: `git diff HEAD -- src/pages src/components | rg -n "compareKey|isSnapshot"` — บรรทัดเงื่อนไขที่ปรากฏใน diff ต้องอยู่เฉพาะ ReportBar.jsx (plan กำหนดไว้แล้ว) หรือเป็น comment/className เท่านั้น

- [ ] **Step 4: Commit**

```bash
git add src/pages/WolfyPage.jsx src/pages/TmoRoadmapPage.jsx src/styles/training.css src/lib/tokens.test.js
git commit -m "style: wolfy + tmo roadmap v2 - card retheme, single-image figure"
```

---

## หลังจบทุก task (ไม่อยู่ใน task — ต้องขอผู้ใช้ก่อน)

- เทียบ visual กับ preview mockup ทุกหน้า (รัน dev server แล้วเปิดเทียบกับ `docs/design/canvas-v2/_preview/index.html` — ไฟล์ใน `docs/mockups/tmo-mockup.html` เป็น mockup v5 แบบเก่า ใช้เป็น reference รองเท่านั้น)
- Deploy: ขอ confirm → `npm run build && npx firebase-tools deploy --only hosting:tmo --project wolfy-481609` (ห้ามคำสั่งอื่น)
- หมายเหตุเพิ่มใน CLAUDE.md: tokens ใหม่ (ม่วง=compare เท่านั้น, ส้ม=In Progress/watch/gate), status สีอ้าง agent-library — ตอนที่รันจริง