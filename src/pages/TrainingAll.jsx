import { trainingSummaryVM } from '../lib/viewModels8b.js'
import { diff } from './gate.jsx'
import KpiRow from '../components/KpiRow.jsx'

export default function TrainingAll({ training, prevTraining }) {
  const vm = trainingSummaryVM(training)
  const pv = prevTraining ? trainingSummaryVM(prevTraining) : null
  const prevIds = pv ? new Set(pv.cards.map((c) => c.id)) : null
  const k = vm.kpis
  return (
    <div className="tmo-pg">
      <div className="tmo-eyebrow tmo-eyebrow-en">Training & Community</div>
      <h1 className="tmo-h1">ทุก program</h1>
      <div className="tmo-rule" />
      <div className="tmo-panel">
        <KpiRow items={[
          { label: 'Programs', value: k.programs, delta: diff(k.programs, pv?.kpis.programs) },
          { label: 'Sessions', value: k.sessions, delta: diff(k.sessions, pv?.kpis.sessions) },
          { label: 'ผู้เข้าร่วม', value: k.attendees, unit: 'คน', delta: diff(k.attendees, pv?.kpis.attendees) },
          { label: 'ความพึงพอใจเฉลี่ย', value: k.avgScore4 ?? '—', unit: k.avgScore4 != null ? '/ 4' : undefined, hero: true, delta: diff(k.avgScore4, pv?.kpis.avgScore4) },
        ]} />
      </div>
      <div className="tmo-pcards">
        {vm.cards.map((c) => (
          <article className="tmo-pcard" key={c.id}>
            <h3>{c.name}{prevIds && !prevIds.has(c.id) && <span className="tmo-ntag">ใหม่</span>}</h3>
            {c.subtitle && <div className="sub">{c.subtitle}</div>}
            {c.dateText && <div className="tmo-meta2">{c.dateText}</div>}
            <dl>
              <div><dt>Sessions</dt><dd>{c.sessionCount}</dd></div>
              <div><dt>ผู้เข้าร่วม</dt><dd>{c.attendees ?? '—'}</dd></div>
              <div><dt>ความพึงพอใจ</dt><dd>{c.score ? <>{c.score.value} <small>/ {c.score.max}</small></> : '—'}</dd></div>
            </dl>
            {c.sessionScores.length > 0 && <div className="tmo-meta2">คะแนนรายรอบ {c.sessionScores.join(' · ')}</div>}
          </article>
        ))}
      </div>
    </div>
  )
}
