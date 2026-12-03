import { useState } from 'react'
import { useReport } from '../report/ReportContext.jsx'
import { gate } from './gate.jsx'
import TrainingOverview from './TrainingOverview.jsx'
import TrainingSchedule from './TrainingSchedule.jsx'
import TrainingAll from './TrainingAll.jsx'
import '../styles/pages.css'
import '../styles/training.css'

const VIEWS = [['', 'ภาพรวม', '#/training'], ['schedule', 'ตารางเรียน', '#/training/schedule'], ['all', 'ทุก program', '#/training/all']]

export default function TrainingPage({ sub = '' }) {
  const { view, prev, loading, canEdit, isSnapshot } = useReport()
  const [pid, setPid] = useState(null)
  const g = gate({ loading, view, section: 'training', isSnapshot, name: 'Training', emptyText: 'เมื่อกรอกหรือ import หลักสูตรแล้ว ผลจะแสดงที่นี่', hasData: (t) => t.programs?.length })
  if (g) return g

  const training = view.training
  const programs = [...training.programs].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  const program = programs.find((p) => p.id === pid) || programs[0]
  const prevProgram = (prev?.training?.programs || []).find((p) => p.id === program.id) || null

  return (
    <div>
      <div className="tmo-tctx">
        <span className="tmo-lbl">มุมมอง</span>
        <nav className="tmo-seg tmo-seglinks" aria-label="มุมมอง Training">
          {VIEWS.map(([key, label, href]) => (
            <a key={key} href={href} className={sub === key ? 'on' : ''} aria-current={sub === key ? 'page' : undefined}>{label}</a>
          ))}
        </nav>
        {sub !== 'all' && (
          <label className="tmo-selwrap">
            <span className="tmo-sr">เลือก program</span>
            <select className="tmo-field" value={program.id} onChange={(e) => setPid(e.target.value)}>
              {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
        )}
        {sub === 'schedule' && <span className="tmo-meta">กรอบนี้คือขนาด 1 สไลด์ 16:9</span>}
        <div className="tmo-sp" />
        {canEdit && <a className="tmo-link" href={sub === 'schedule' ? '#/manage/schedule' : '#/manage/training'}>{sub === 'schedule' ? 'แก้ไขตารางเรียน' : 'แก้ไข program'}</a>}
      </div>
      {sub === 'schedule' && <TrainingSchedule program={program} globalHolidays={training.globalHolidays} />}
      {sub === 'all' && <TrainingAll training={training} prevTraining={prev?.training || null} />}
      {sub === '' && <TrainingOverview program={program} prevProgram={prevProgram} globalHolidays={training.globalHolidays} canEdit={canEdit} />}
    </div>
  )
}
