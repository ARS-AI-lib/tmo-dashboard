import { trainingVM, targetLearnersText } from '../lib/viewModels8b.js'
import { thaiShort } from '../lib/thaiDate.js'
import { diff } from './gate.jsx'
import KpiRow from '../components/KpiRow.jsx'
import ImageSlot from '../components/ImageSlot.jsx'
import EmptyState from '../components/EmptyState.jsx'

export default function TrainingOverview({ program, prevProgram, globalHolidays, canEdit }) {
  const vm = trainingVM(program, globalHolidays)
  const pv = prevProgram ? trainingVM(prevProgram, globalHolidays) : null
  const { kpis } = vm
  const rule = program.schedule?.rule
  const sat = kpis.satisfaction
  const range = rule?.startDate && rule?.endDate ? `${thaiShort(rule.startDate)} ถึง ${thaiShort(rule.endDate)}` : null
  const formats = [...new Set((program.journey || []).map((j) => j.format).filter(Boolean))]
  const formatText = formats.join(' · ')
  const targetText = targetLearnersText(program.targetLearners)

  return (
    <div className="tmo-pg">
      <div className="tmo-warm">
        <div className="tmo-warm-tx">
          <div className="tmo-eyebrow">{program.name}{program.subtitle ? ` · ${program.subtitle}` : ''}</div>
          <h1 className="tmo-h1">{program.headline || program.name}</h1>
          {targetText && <p className="tmo-warm-sub">กลุ่มเป้าหมาย {targetText}</p>}
          <div className="tmo-warm-tags">
            {formatText && <span className="tmo-wtag tmo-wtag-fmt">{formatText}</span>}
            {kpis.durationWeeks != null && <span className="tmo-wtag tmo-wtag-dur">ระยะเวลา {kpis.durationWeeks} สัปดาห์</span>}
            <span className="tmo-wtag tmo-wtag-batch">{kpis.batches.total} batch</span>
          </div>
        </div>
        <div className="tmo-warm-pic">
          <ImageSlot image={program.cover} aspect="auto" alt={`รูปปก ${program.name}`} />
          {canEdit && <a className="tmo-link tmo-imgedit" href="#/manage/training">แก้ไข</a>}
        </div>
      </div>

      <div className="tmo-panel">
        <KpiRow items={[
          { label: 'ผู้เรียนทั้งหมด', value: kpis.learners ?? '—', unit: kpis.learners != null ? 'คน' : undefined, delta: diff(kpis.learners, pv?.kpis.learners) },
          { label: 'ระยะเวลา', value: kpis.durationWeeks ?? '—', unit: kpis.durationWeeks != null ? 'สัปดาห์' : undefined, caption: range },
          { label: 'Batch', value: kpis.batches.total, caption: `เรียนแล้ว ${kpis.batches.done} · คงเหลือ ${kpis.batches.remaining}`, delta: diff(kpis.batches.done, pv?.kpis.batches.done) },
          {
            label: 'ความพึงพอใจ', hero: true,
            value: sat ? sat.score : '—', unit: sat ? `/ ${sat.max}` : undefined,
            caption: sat ? `จาก ${sat.attendees} คนที่เรียนแล้ว · ตอบ ${sat.respondents}` : 'ยังไม่มีคะแนน',
            delta: diff(sat?.score, pv?.kpis.satisfaction?.score),
          },
        ]} />
      </div>

      <div className="tmo-sh tmo-gap"><h3>Learning journey</h3></div>
      {vm.journey.length === 0 && !vm.gate ? (
        <EmptyState title="ยังไม่มี learning journey">เพิ่มขั้นตอนได้ที่หน้าจัดการข้อมูล</EmptyState>
      ) : (
        <div className="tmo-journey2">
          {vm.journey.map((j) => (
            <div className="tmo-jstep" key={j.id}>
              <span className="tmo-jstep-no">Step {j.stepNo}{j.phase ? ` · ${j.phase}` : ''}</span>
              {j.image?.storagePath && <ImageSlot image={j.image} aspect="16 / 9" alt={`รูปประกอบ ${j.title}`} />}
              <h4>{j.title}</h4>
              {j.description && <p>{j.description}</p>}
              {(j.duration || j.format) && <div className="tmo-jstep-k"><b>{j.duration}</b>{j.duration && j.format ? ' · ' : ''}{j.format}</div>}
            </div>
          ))}
          {vm.gate && (
            <div className="tmo-gate">
              <span className="tmo-gate-ic">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3 4 6v6c0 5 3.4 8.3 8 10 4.6-1.7 8-5 8-10V6l-8-3z" />
                </svg>
              </span>
              <span className="tmo-gate-t">ผ่านเกณฑ์</span>
              <span className="tmo-gate-title">{vm.gate.title}</span>
              {vm.gate.description && <span className="tmo-gate-d">{vm.gate.description}</span>}
            </div>
          )}
        </div>
      )}
      {canEdit && <div className="tmo-foot">เปลี่ยนรูปทุกช่องได้ที่ <a className="tmo-link" href="#/manage/training">หน้าจัดการข้อมูล</a></div>}
    </div>
  )
}
