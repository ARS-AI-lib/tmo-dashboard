import { trainingSummaryVM } from '../lib/viewModels8b.js'
import { satChip, ratioPct, satTone } from '../lib/satLabel.js'
import { diff } from './gate.jsx'
import KpiRow from '../components/KpiRow.jsx'
import NumPair from '../components/NumPair.jsx'
import { COACHES, coachOf } from '../lib/coach.js'

function ProgramCard({ c, isNew }) {
  const idle = c.sessionCount === 0
  const chip = c.score ? satChip(c.score.value, c.score.max) : null
  const resp = ratioPct(c.respondents, c.attendees)
  return (
    <article className={`tmo-pcard${idle ? ' tmo-pcard-idle' : ''}`}>
      <div className="tmo-pcard-hd">
        <h3>{c.name}{isNew && <span className="tmo-ntag">ใหม่</span>}</h3>
        {idle ? <span className="tmo-pstate">ยังไม่เริ่ม</span> : chip && <span className={`tmo-sat ${chip.level}`}>{chip.word}</span>}
      </div>
      {c.subtitle && <div className="sub">{c.subtitle}</div>}
      {c.dateText && <div className="tmo-meta2">{c.dateText}</div>}
      <dl>
        <div><dt>Sessions</dt><dd>{c.sessionCount}</dd></div>
        <div><dt>ผู้เข้าร่วม</dt><dd>{c.attendees ?? '—'}{c.attendees != null && <small> คน</small>}</dd></div>
        <div><dt>ความพึงพอใจ</dt><dd>{c.score ? <><span className={satTone(chip?.level)}>{c.score.value}</span><small> / {c.score.max}</small></> : '—'}</dd></div>
      </dl>
      {resp != null && (
        <div className="tmo-pcard-resp">
          <div className="tmo-pcard-resp-l">
            <span className="tmo-meta2">ตอบแบบประเมิน</span>
            <NumPair size="sm" main={`${c.respondents}/${c.attendees}`} sub={`${resp}%`} label={`ตอบแบบประเมิน ${c.respondents} จาก ${c.attendees} คน, ${resp} เปอร์เซ็นต์`} />
          </div>
          <div className="tmo-adopt-bar tmo-pcard-meter" aria-hidden="true"><i style={{ width: `${Math.min(100, resp)}%` }} /></div>
        </div>
      )}
      {c.sessionScores.length > 1 && <div className="tmo-meta2 tmo-pcard-ss">คะแนนรายรอบ {c.sessionScores.join(' · ')}</div>}
    </article>
  )
}

// grouped = ภาพรวม (both coaches, programs listed under a Tech coach / Agile coach heading); otherwise one coach's programs only
export default function TrainingAll({ training, prevTraining, title = 'ภาพรวม', eyebrow = 'Training & Community', grouped = false }) {
  const vm = trainingSummaryVM(training)
  const pv = prevTraining ? trainingSummaryVM(prevTraining) : null
  const prevIds = pv ? new Set(pv.cards.map((c) => c.id)) : null
  const k = vm.kpis
  return (
    <div className="tmo-pg">
      <header className="tmo-pghead">
        <div className="tmo-eyebrow tmo-eyebrow-en">{eyebrow}</div>
        <h1 className="tmo-h1">{title}</h1>
        <div className="tmo-rule" />
      </header>
      <KpiRow items={[
        { label: 'Programs', value: k.programs, delta: diff(k.programs, pv?.kpis.programs) },
        { label: 'Sessions', value: k.sessions, delta: diff(k.sessions, pv?.kpis.sessions) },
        // target learners of ALL programs: actual (accent) over target (grey); only programs with a target are counted
        {
          label: 'ผู้เรียนเป้าหมาย',
          value: k.target.goal > 0 ? <><span className="tmo-v-act">{k.target.attended}</span><span className="tmo-v-tgt">/{k.target.goal}</span></> : '—',
          unit: k.target.goal > 0 ? 'คน' : undefined,
          delta: diff(k.target.attended, pv?.kpis.target?.attended),
          caption: k.target.goal > 0 ? `${k.target.pct}% · ตั้งเป้าไว้ ${k.target.programsWithGoal} จาก ${k.target.programs} โปรแกรม` : null,
        },
        { label: 'ความพึงพอใจเฉลี่ย', sat: true, value: k.avgScore4 ?? '—', unit: k.avgScore4 != null ? '/ 4' : undefined, chip: satChip(k.avgScore4, 4), delta: diff(k.avgScore4, pv?.kpis.avgScore4) },
      ]} />
      {grouped ? COACHES.map((co) => {
        const cards = vm.cards.filter((c) => coachOf((training.programs || []).find((p) => p.id === c.id)) === co.key)
        if (!cards.length) return null
        return (
          <section key={co.key} aria-label={co.label}>
            <div className="tmo-sh"><h3>{co.label}</h3><span className="tmo-meta2">{cards.length} หลักสูตร</span></div>
            <div className="tmo-pcards">{cards.map((c) => <ProgramCard key={c.id} c={c} isNew={!!prevIds && !prevIds.has(c.id)} />)}</div>
          </section>
        )
      }) : (
        <div className="tmo-pcards">
          {vm.cards.map((c) => <ProgramCard key={c.id} c={c} isNew={!!prevIds && !prevIds.has(c.id)} />)}
        </div>
      )}
    </div>
  )
}
