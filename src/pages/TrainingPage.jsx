import { useReport } from '../report/ReportContext.jsx'
import { gate } from './gate.jsx'
import TechCoachFrame from '../components/TechCoachFrame.jsx'
import TrainingAll from './TrainingAll.jsx'
import { trainingOfCoach } from '../lib/coach.js'
import '../styles/pages.css'
import '../styles/training.css'

// sub: '' ภาพรวม (all programs) | 'tech' (external learning plan, content only) | 'agile'
const VIEWS = [['', 'ภาพรวม', '#/training'], ['tech', 'Tech coach', '#/training/tech'], ['agile', 'Agile coach', '#/training/agile']]

export default function TrainingPage({ sub = '' }) {
  const { view, prev, loading, isSnapshot } = useReport()
  const g = gate({ loading, view, section: 'training', isSnapshot, name: 'Training', emptyText: 'เมื่อกรอกหรือ import หลักสูตรแล้ว ผลจะแสดงที่นี่', hasData: (t) => t.programs?.length })
  if (g) return g

  const training = view.training
  return (
    <div>
      <div className="tmo-tctx">
        <span className="tmo-lbl">มุมมอง</span>
        <nav className="tmo-tview" aria-label="มุมมอง Training">
          {VIEWS.map(([key, label, href]) => (
            <a key={key} href={href} className={sub === key ? 'on' : ''} aria-current={sub === key ? 'page' : undefined}>{label}</a>
          ))}
        </nav>
        <div className="tmo-sp" />
      </div>
      {sub === 'tech' && <TechCoachFrame />}
      {sub === 'agile' && <TrainingAll training={trainingOfCoach(training, 'agile')} prevTraining={prev?.training ? trainingOfCoach(prev.training, 'agile') : null} title="Agile coach" eyebrow="Training & Community · Agile coach" />}
      {sub === '' && <TrainingAll training={training} prevTraining={prev?.training || null} title="ภาพรวม" grouped />}
    </div>
  )
}
