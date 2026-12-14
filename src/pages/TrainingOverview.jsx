import { trainingVM, targetLearnersText } from '../lib/viewModels8b.js'
import { thaiShort } from '../lib/thaiDate.js'
import { diff } from './gate.jsx'
import KpiRow from '../components/KpiRow.jsx'
import ImageSlot from '../components/ImageSlot.jsx'
import EmptyState from '../components/EmptyState.jsx'
import { satChip } from '../lib/satLabel.js'

// ไอคอนตามรูปแบบการเรียน (stroke path สไตล์เดียวกับ nav); ไม่ตรงคำไหนจะไม่แสดง
const FORMAT_ICON = [
  [/online|virtual|ออนไลน์/i, 'M3 5h18v11H3z M8 20h8 M12 16v4'],
  [/workshop|hands|ลงมือ|ปฏิบัติ/i, 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z'],
  [/class|onsite|lecture|ห้อง|บรรยาย/i, 'M22 10 12 5 2 10l10 5 10-5z M6 12v5c3 2 9 2 12 0v-5'],
  [/project|assign|งาน|โปรเจกต์/i, 'M9 11l3 3 8-8 M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9'],
]
const formatIcon = (f) => FORMAT_ICON.find(([re]) => re.test(f || ''))?.[1]

export default function TrainingOverview({ program, prevProgram, globalHolidays }) {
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
        </div>
      </div>

      <KpiRow items={[
          {
            // attended / target, with the share alone underneath (no progress bar)
            label: 'ผู้เรียนเป้าหมาย',
            value: kpis.progress.target != null ? `${kpis.progress.attended}/${kpis.progress.target}` : (kpis.learners ?? '—'),
            unit: kpis.learners != null || kpis.progress.target != null ? 'คน' : undefined,
            delta: diff(kpis.learners, pv?.kpis.learners),
            caption: kpis.progress.pct != null ? `${kpis.progress.pct}%` : null,
          },
          { label: 'ระยะเวลา', value: kpis.durationWeeks ?? '—', unit: kpis.durationWeeks != null ? 'สัปดาห์' : undefined, caption: range },
          { label: 'Batch', value: kpis.batches.total, caption: `เรียนแล้ว ${kpis.batches.done} · คงเหลือ ${kpis.batches.remaining}`, delta: diff(kpis.batches.done, pv?.kpis.batches.done) },
          {
            label: 'ความพึงพอใจ', sat: true,
            value: sat ? sat.score : '—', unit: sat ? `/ ${sat.max}` : undefined,
            chip: sat ? satChip(sat.score, sat.max) : null,
            caption: sat ? `จาก ${sat.attendees} คนที่เรียนแล้ว · ตอบ ${sat.respondents}` : 'ยังไม่มีคะแนน',
            delta: diff(sat?.score, pv?.kpis.satisfaction?.score),
          },
      ]} />

      <section className="tmo-jsec" aria-label="Learning journey">
        <div className="tmo-sh"><h3>Learning journey</h3></div>
        {vm.journey.length === 0 && !vm.gate ? (
          <EmptyState title="ยังไม่มี learning journey">เพิ่มขั้นตอนได้ที่หน้าจัดการข้อมูล</EmptyState>
        ) : (
          <div className="tmo-journey2">
            {vm.journey.map((j) => (
              <div className="tmo-jstep" key={j.id}>
                <div className="tmo-jstep-hd">
                  <span className="tmo-jstep-no" aria-label={`ขั้นที่ ${j.stepNo}`}>{j.stepNo}</span>
                  {j.phase && <span className="tmo-jstep-ph">{j.phase}</span>}
                  {formatIcon(j.format) && (
                    <span className="tmo-jstep-ic">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={formatIcon(j.format)} /></svg>
                    </span>
                  )}
                </div>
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
      </section>
    </div>
  )
}
