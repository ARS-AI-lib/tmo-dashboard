// Sheet definitions for the Excel template (spec 8.3). Headers are fixed and case-sensitive.
export const DEFAULT_STAGES = ['Initiation', 'Discovery', 'Design (HLD, requirement)', 'Development', 'Test', 'Deployment', 'Contribution']
export const MATURITY = ['Individual uses', 'Team uses']
export const WOLFY_STATUS = ['Released', 'Developing', 'Upcoming']
export const HOLIDAY_TYPES = ['Holiday', 'NoClass']
export const OVERRIDE_STATUS = ['Scheduled', 'Done', 'Cancelled']
export const PROVIDERS = ['AWS', 'Google Cloud', 'Microsoft', 'Databricks', 'Anthropic', 'OpenAI']
export const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const c = (key, note, width = 18, list) => ({ key, header: key, note, width, ...(list ? { list } : {}) })
// optional column: a file without this header still imports (older templates)
const opt = (col) => ({ ...col, optional: true })

// Pilot_Teams: rows = metrics (label in column A), columns = teams. `key` = the field name used in messages.
// `match` lets the user's original Metric sheet labels (e.g. 'AI Maturity Level (Before)') map too.
export const PILOT_METRIC_ROWS = [
  { key: 'MaturityBefore', label: 'AI Maturity (ก่อน)', note: 'Individual uses หรือ Team uses (รับ Individual AI Used / Team Uses ด้วย)', list: MATURITY, match: (l) => /maturity/.test(l) && /(before|ก่อน)/.test(l) },
  { key: 'MaturityAfter', label: 'AI Maturity (หลัง)', note: 'Individual uses หรือ Team uses', list: MATURITY, match: (l) => /maturity/.test(l) && /(after|หลัง)/.test(l) },
  { key: 'AdoptionUsed', label: 'Actual adoption ใช้แล้ว', note: 'จำนวน skill ที่ใช้งานจริง (ตัวเลข) เว้นว่างถ้ายังไม่มีข้อมูล', match: (l) => /adoption/.test(l) && /(ใช้แล้ว|used)/.test(l) },
  { key: 'AdoptionTotal', label: 'Actual adoption ทั้งหมด', note: 'จำนวน skill ทั้งหมด ต้องไม่น้อยกว่า ใช้แล้ว และกรอกคู่กัน', match: (l) => /adoption/.test(l) && /(ทั้งหมด|total)/.test(l) },
  // renamed 2026-12-14 (was 'AI Package adoption %'); the old label still matches via /package/
  { key: 'PackageAdoptionPct', label: 'Adoption package %', note: 'Adoption package เป็นเปอร์เซ็นต์ รับ 58 หรือ 58%', match: (l) => /package/.test(l) },
  { key: 'Satisfaction', label: 'Satisfaction', note: 'คะแนน เช่น 3.8 หรือ 3.8/4', match: (l) => /satisfaction/.test(l) && !/(เต็ม|max)/.test(l) },
  { key: 'SatisfactionMax', label: 'Satisfaction เต็ม', note: 'คะแนนเต็ม 4 หรือ 5 (เว้นว่าง = 4 หรือใช้ค่าหลัง / ในช่อง Satisfaction)', list: ['4', '5'], match: (l) => /satisfaction/.test(l) && /(เต็ม|max)/.test(l) },
]
// accepted spellings on import (compared case/space-insensitively)
export const VALUE_ALIASES = {
  individualaiused: 'Individual uses', individualuse: 'Individual uses', individualaiuse: 'Individual uses',
  teamuse: 'Team uses', upcoming: 'Upcoming',
}

export const SHEETS = [
  { name: 'README', section: null, columns: [] },
  // matrix sheets: same shape as the web Pilot page (parsed by readPilotTeamsMatrix / readStageMatrix)
  { name: 'Pilot_Teams', section: 'pilot', matrix: 'teams' },
  { name: 'SDLC_Pilot', section: 'pilot', matrix: 'stages', aliases: ['Template_SDLC_Pilot'] },
  // ค่าร่วมทุกทีม (แถวหัวด้านบน + ข้อมูล 1 แถว) แสดงใต้หัวหน้า Pilot: "Agents X · Skills Y ที่ถูกนำไปใช้ Pilot"
  {
    name: 'Pilot_Common', section: 'pilot', columns: [
      c('PilotAgents', 'ค่าร่วมทุกทีม: จำนวน Agent ที่ถูกนำไปใช้ Pilot (จำนวนเต็ม ไม่ติดลบ เว้นว่างได้) กรอกแถวเดียว', 16),
      c('PilotSkills', 'ค่าร่วมทุกทีม: จำนวน Skill ที่ถูกนำไปใช้ Pilot (จำนวนเต็ม ไม่ติดลบ เว้นว่างได้)', 16),
    ],
  },
  {
    name: 'TrainingPrograms', section: 'training', columns: [
      c('Program', 'ชื่อหลักสูตร (ใช้จับคู่กับข้อมูลเดิมและคงรูป cover ไว้)', 26),
      c('Subtitle', 'คำบรรยายสั้น', 28),
      c('DateText', 'ข้อความช่วงเวลา เช่น Nov 2026 - Mar 2027', 22),
      c('ScoreMax', 'คะแนนเต็มของ feedback: 4 หรือ 5', 12, ['4', '5']),
      c('Headline', 'หัวข้อใหญ่ของหลักสูตร', 36),
      c('TargetLearners', 'จำนวนผู้เรียนเป้าหมาย (จำนวนเต็ม)', 28),
    ],
  },
  {
    name: 'TrainingSessions', section: 'training', columns: [
      c('Program', 'ชื่อหลักสูตร ต้องมีใน TrainingPrograms', 26),
      c('Date', 'วันที่จัด yyyy-mm-dd (ค.ศ.)', 14),
      c('Attendees', 'จำนวนผู้เข้าเรียน', 12),
      c('Respondents', 'จำนวนผู้ทำแบบสำรวจ', 12),
      c('Score', 'คะแนน feedback เช่น 4.8 หรือ 4.8/5 ต้องไม่เกิน ScoreMax', 12),
    ],
  },
  {
    name: 'JourneySteps', section: 'training', columns: [
      c('Program', 'ชื่อหลักสูตร ต้องมีใน TrainingPrograms', 26),
      c('StepNo', 'ลำดับขั้น (ตัวเลข)', 10),
      c('Phase', 'ช่วง เช่น Learn / Apply', 14),
      c('Title', 'ชื่อขั้น', 28),
      c('Description', 'รายละเอียด', 40),
      c('Duration', 'ระยะเวลา เช่น 2 วัน', 14),
      c('Format', 'รูปแบบ เช่น Workshop', 16),
    ],
  },
  {
    name: 'ScheduleRules', section: 'training', columns: [
      c('Program', 'ชื่อหลักสูตร ต้องมีใน TrainingPrograms (1 แถวต่อหลักสูตร)', 26),
      c('StartDate', 'วันเริ่ม yyyy-mm-dd', 14),
      c('EndDate', 'วันสิ้นสุด yyyy-mm-dd', 14),
      c('Weekdays', 'วันที่เปิดสอน คั่นด้วยจุลภาค เช่น Mon,Tue,Wed', 18),
      c('BatchesPerDay', 'จำนวนรุ่นต่อวัน', 14),
      c('TotalBatches', 'จำนวนรุ่นทั้งหมด', 14),
      c('SeatsPerBatch', 'จำนวนที่นั่งต่อรุ่น', 14),
    ],
  },
  {
    name: 'ScheduleHolidays', section: 'training', columns: [
      c('Program', 'ชื่อหลักสูตร หรือ * = ใช้กับทุกหลักสูตร', 26),
      c('Date', 'วันที่ yyyy-mm-dd', 14),
      c('Type', 'Holiday = วันหยุด, NoClass = งดเรียน', 14, HOLIDAY_TYPES),
      c('Label', 'คำอธิบาย', 28),
    ],
  },
  {
    name: 'ScheduleOverrides', section: 'training', columns: [
      c('Program', 'ชื่อหลักสูตร ต้องมีใน TrainingPrograms', 26),
      c('Batch', 'รหัสรุ่น เช่น B5', 10),
      c('Date', 'วันที่ใหม่ (ไม่บังคับ) yyyy-mm-dd', 14),
      c('Seats', 'จำนวนที่นั่งใหม่ (ไม่บังคับ)', 12),
      c('Status', 'Scheduled | Done | Cancelled', 14, OVERRIDE_STATUS),
      c('Note', 'หมายเหตุ', 28),
    ],
  },
  {
    name: 'WolfyInfo', section: 'wolfy', columns: [
      c('Key', 'CurrentVersion หรือ Highlight', 18, ['CurrentVersion', 'Highlight']),
      c('Value', 'ค่า', 60),
    ],
  },
  {
    name: 'WolfyFeatures', section: 'wolfy', columns: [
      c('Release', 'รุ่นที่ปล่อย เช่น Release 1.0', 14),
      c('Feature', 'ชื่อ feature (ใช้จับคู่กับข้อมูลเดิม) ห้ามซ้ำ', 36),
      c('Description', 'รายละเอียด', 44),
      c('Status', 'Released | Developing | Upcoming', 14, WOLFY_STATUS),
      c('Quarter', 'ไตรมาส เช่น Q1 2027', 12),
    ],
  },
  {
    name: 'Certificates', section: 'certificates', columns: [
      c('Certificate', 'ชื่อประเภท certificate (ใช้จับคู่และคงโลโก้ไว้)', 34),
      c('Provider', 'ผู้ออก certificate', 16, 'providers'),
      c('Holder', 'ชื่อผู้ได้รับ (เว้นว่างได้ถ้าต้องการเพิ่มเฉพาะประเภท)', 30),
      c('Date', 'วันที่ได้รับ yyyy-mm-dd', 14),
      c('CredentialUrl', 'ลิงก์ตรวจสอบ credential (ไม่บังคับ)', 40),
    ],
  },
  {
    name: 'Downloads', section: 'downloads', columns: [
      c('Name', 'ชื่อ skill / agent (ใช้จับคู่) ห้ามซ้ำ', 32),
      c('Count', 'จำนวนดาวน์โหลด', 12),
      opt(c('Area', 'Area ของ skill / agent (ไม่บังคับ) เว้นว่างได้', 24)),
    ],
  },
]

// Previous long-format pilot sheets: no longer in the template, still accepted on import.
export const LEGACY_FORMAT_SHEETS = [
  {
    name: 'PilotTeams', section: 'pilot', columns: [
      c('Team', 'ชื่อทีม (ใช้จับคู่กับข้อมูลเดิมและคงรูป/รหัสไว้) ห้ามซ้ำ', 18),
      c('MaturityBefore', 'AI Maturity ก่อน Pilot: Individual uses หรือ Team uses', 18, MATURITY),
      c('MaturityAfter', 'AI Maturity หลัง Pilot: Individual uses หรือ Team uses', 18, MATURITY),
      c('AdoptionUsed', 'จำนวนที่ใช้งานจริง (ตัวเลข) เว้นว่างถ้ายังไม่มีข้อมูล', 14),
      c('AdoptionTotal', 'จำนวนทั้งหมดที่ต้องใช้ (ตัวเลข) ต้องไม่น้อยกว่า AdoptionUsed', 14),
      c('PackageAdoptionPct', 'Adoption package เป็นเปอร์เซ็นต์ รับ 58 หรือ 58%', 18),
      c('Satisfaction', 'คะแนนความพึงพอใจ เช่น 3.8 หรือ 3.8/4', 14),
      c('SatisfactionMax', 'คะแนนเต็ม 4 หรือ 5', 14, ['4', '5']),
    ],
  },
  {
    name: 'TeamStages', section: 'pilot', columns: [
      c('Team', 'ชื่อทีม ต้องมีใน PilotTeams', 18),
      c('Stage', 'SDLC stage (เลือกจากรายการ)', 26, 'stages'),
      c('TotalSkills', 'จำนวน skill ทั้งหมดใน stage นี้', 12),
      c('Committed', 'จำนวน skill ที่ทีม commit', 12),
      c('Using', 'จำนวน skill ที่ใช้งานจริง (มากกว่า Committed ได้ จะเตือน)', 12),
      c('Evidence', 'หลักฐาน / use case', 36),
      c('Notes', 'หมายเหตุ', 36),
      c('Owner', 'ผู้รับผิดชอบ', 18),
    ],
  },
]
export const ALL_SHEETS = [...SHEETS, ...LEGACY_FORMAT_SHEETS]
export const SHEET_BY_NAME = Object.fromEntries(ALL_SHEETS.map((s) => [s.name, s]))
export const SECTION_OF = Object.fromEntries(ALL_SHEETS.flatMap((s) => [s.name, ...(s.aliases || [])].map((n) => [n, s.section])))
export const SECTION_LABEL = {
  pilot: 'Pilot Teams',
  training: 'Training & Community',
  wolfy: 'Wolfy Roadmap',
  certificates: 'AI Certificate',
  downloads: 'Downloads',
}

// Manage page -> its template sheets. ONE place that drives both the per-page "Download Template"
// and the scoped "Import Excel". `section` = the current/<section> doc the sheets write to
// (ตารางเรียน shares the training doc). `slug` is ASCII, used in the file name.
export const TEMPLATE_PAGES = {
  pilot: { section: 'pilot', label: 'Pilot Teams', slug: 'Pilot', sheets: ['Pilot_Teams', 'SDLC_Pilot', 'Pilot_Common'] },
  training: { section: 'training', label: 'Training & Community', slug: 'Training', sheets: ['TrainingPrograms', 'TrainingSessions', 'JourneySteps'] },
  schedule: { section: 'training', label: 'ตารางเรียน', slug: 'Schedule', sheets: ['ScheduleRules', 'ScheduleHolidays', 'ScheduleOverrides'] },
  wolfy: { section: 'wolfy', label: 'Wolfy Roadmap', slug: 'Wolfy', sheets: ['WolfyInfo', 'WolfyFeatures'] },
  certificates: { section: 'certificates', label: 'AI Certificate', slug: 'Certificate', sheets: ['Certificates'] },
  downloads: { section: 'downloads', label: 'Portal Downloads', slug: 'Downloads', sheets: ['Downloads'] },
}
export const sheetsForPage = (page) => [...(TEMPLATE_PAGES[page]?.sheets || [])]
// sheet names a scoped import reads: the page sheets + their aliases + legacy sheets of a page
// that owns its whole section (pilot)
export function pageImportSheets(page) {
  const p = TEMPLATE_PAGES[page]
  if (!p) return []
  const own = ALL_SHEETS.filter((s) => p.sheets.includes(s.name))
  const legacy = LEGACY_FORMAT_SHEETS.filter((s) => s.section === p.section && Object.values(TEMPLATE_PAGES).filter((x) => x.section === p.section).length === 1)
  return [...own, ...legacy].flatMap((s) => [s.name, ...(s.aliases || [])])
}

// Sheet names used by the team's original workbook, and where that data goes now.
// Shown by the import page / parser hint and in the template README ("ย้ายข้อมูลจากไฟล์เดิม").
export const LEGACY_SHEETS = [
  { name: 'SDLC2', to: 'SDLC_Pilot (ตาราง stage × ทีม)' },
  { name: 'Metric', to: 'Pilot_Teams (คัดลอกทั้ง sheet แล้วเปลี่ยนชื่อเป็น Pilot_Teams ได้)' },
  { name: 'Wolfy feature', to: 'WolfyFeatures' },
  { name: 'Training&Activities', to: 'TrainingPrograms + TrainingSessions' },
  { name: 'Certificate', to: 'Certificates' },
  { name: 'Roadmap', to: "ใช้หน้า 'TMO Roadmap' อัปโหลดเป็นรูป" },
]
export const NO_KNOWN_SHEET_MESSAGE = 'ไม่พบ sheet ที่ระบบรู้จัก (' + SHEETS.filter((s) => s.name !== 'README').map((s) => s.name).join(', ') + ') กรุณาดาวน์โหลด Template แล้วคัดลอกข้อมูลมาวาง'
