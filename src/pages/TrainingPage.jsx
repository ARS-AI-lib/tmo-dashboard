import { useState } from 'react'
import { useReport } from '../report/ReportContext.jsx'
import { gate } from './gate.jsx'
import TrainingOverview from './TrainingOverview.jsx'
import TrainingSchedule from './TrainingSchedule.jsx'
import TrainingAll from './TrainingAll.jsx'
import { coachOf, trainingOfCoach } from '../lib/coach.js'
import '../styles/pages.css'
import '../styles/training.css'

// sub: '' ภาพรวม (all programs) | 'tech' | 'tech/schedule' | 'agile'
const VIEWS = [['', 'ภาพรวม', '#/training'], ['tech', 'Tech coach', '#/training/tech'], ['agile', 'Agile coach', '#/training/agile']]

export default function TrainingPage({ sub = '' }) {
  const { view, prev, loading, isSnapshot } = useReport()
  const [pid, setPid] = useState(null)
  const g = gate({ loading, view, section: 'training', isSnapshot, name: 'Training', emptyText: 'เมื่อกรอกหรือ import หลักสูตรแล้ว ผลจะแสดงที่นี่', hasData: (t) => t.programs?.length })
  if (g) return g

  const training = view.training
  const isTech = sub === 'tech' || sub === 'tech/schedule'
  const tab = isTech ? 'tech' : sub
  const sorted = [...training.programs].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const techPrograms = sorted.filter((p) => coachOf(p) === 'tech')
  const program = techPrograms.find((p) => p.id === pid) || techPrograms[0]
  const prevProgram = program ? (prev?.training?.programs || []).find((p) => p.id === program.id) || null : null

  return (
    <div>
      <div className="tmo-tctx">
        <span className="tmo-lbl">มุมมอง</span>
        <nav className="tmo-tview" aria-label="มุมมอง Training">
          {VIEWS.map(([key, label, href]) => (
            <a key={key} href={href} className={tab === key ? 'on' : ''} aria-current={tab === key ? 'page' : undefined}>{label}</a>
          ))}
        </nav>
        {isTech && program && (
          <>
            <label className="tmo-selwrap">
              <span className="tmo-sr">เลือก program</span>
              <select className="tmo-field" value={program.id} onChange={(e) => setPid(e.target.value)}>
                {techPrograms.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
            <nav className="tmo-tview" aria-label="มุมมองของ program">
              <a href="#/training/tech" className={sub === 'tech' ? 'on' : ''} aria-current={sub === 'tech' ? 'page' : undefined}>หลักสูตร</a>
              <a href="#/training/tech/schedule" className={sub === 'tech/schedule' ? 'on' : ''} aria-current={sub === 'tech/schedule' ? 'page' : undefined}>ตารางเรียน</a>
            </nav>
          </>
        )}
        {sub === 'tech/schedule' && <span className="tmo-meta">กรอบนี้คือเนื้อหา 1 สไลด์ (สูงสุด 6 เดือน)</span>}
        <div className="tmo-sp" />
      </div>
      {isTech && !program && <div className="tmo-pg"><p className="tmo-meta2">ยังไม่มีหลักสูตรสาย Tech coach ตั้งสายได้ที่หน้าจัดการข้อมูล Training</p></div>}
      {sub === 'tech/schedule' && program && <TrainingSchedule program={program} globalHolidays={training.globalHolidays} />}
      {sub === 'tech' && program && <TrainingOverview program={program} prevProgram={prevProgram} globalHolidays={training.globalHolidays} />}
      {sub === 'agile' && <TrainingAll training={trainingOfCoach(training, 'agile')} prevTraining={prev?.training ? trainingOfCoach(prev.training, 'agile') : null} title="Agile coach" eyebrow="Training & Community · Agile coach" />}
      {sub === '' && <TrainingAll training={training} prevTraining={prev?.training || null} title="ภาพรวม" grouped />}
    </div>
  )
}
