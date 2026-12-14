import { trainingVM } from '../lib/viewModels8b.js'
import { thaiShortBE, weekdayText } from '../lib/thaiDate.js'
import EmptyState from '../components/EmptyState.jsx'
import { calendarLayout, CAL_MIN_PX, CAL_GAP_PX, CAL_MAX_COLS } from '../lib/calLayout.js'

const HEAD = ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา']

function statusClass(batches) {
  if (batches.every((b) => b.status === 'Done')) return 'tmo-day-done'
  if (batches.every((b) => b.status === 'Cancelled')) return 'tmo-day-cancelled'
  if (batches.some((b) => b.status === 'Scheduled')) return 'tmo-day-sched'
  return 'tmo-day-mixed'
}

function Day({ c, today }) {
  if (!c) return <div className="day e" />
  const { batches, holiday } = c
  const conflict = batches.some((b) => b.conflict)
  let cls = 'day'
  if (batches.length) cls += ` ${statusClass(batches)}`
  else if (holiday) cls += holiday.type === 'NoClass' ? ' v' : ' h'
  if (conflict) cls += ' x'
  if (today) cls += ' tmo-day-today'
  const title = [holiday && `${holiday.type === 'NoClass' ? 'ไม่มีเรียน' : 'วันหยุด'}${holiday.label ? ` ${holiday.label}` : ''}`, ...batches.map((b) => `${b.code} · ${b.seats} คน${b.status !== 'Scheduled' ? ` · ${b.status}` : ''}`)].filter(Boolean).join(' / ')
  return (
    <div className={cls} title={title || undefined} aria-label={title || today ? `วันที่ ${c.day}${today ? ' วันนี้' : ''}${title ? ` ${title}` : ''}` : undefined} aria-current={today ? 'date' : undefined}>
      {c.day}
      {batches.length > 0 && <b>{batches[0].code}{batches.length > 1 ? ` +${batches.length - 1}` : ''}</b>}
    </div>
  )
}

function Cal({ m, todayDay }) {
  const now = todayDay != null
  return (
    <div className={`cal${now ? ' tmo-cal-cur' : ''}`}>
      <h5>{m.labelBE}{now && <em className="tmo-cal-now">เดือนนี้</em>}<span>{m.count} batch</span></h5>
      <div className="cg">
        {HEAD.map((x) => <i key={x}>{x}</i>)}
        {m.cells.map((c, i) => <Day key={i} c={c} today={now && c?.day === todayDay} />)}
      </div>
    </div>
  )
}

export default function TrainingSchedule({ program, globalHolidays, now }) {
  const vm = trainingVM(program, globalHolidays)
  const rule = program.schedule?.rule
  if (!vm.pages.length || !rule) {
    return <div className="tmo-pg"><EmptyState title="ยังไม่มีตารางเรียน">กำหนดช่วงเรียน วันในสัปดาห์ และจำนวน batch ที่หน้าจัดการข้อมูล</EmptyState></div>
  }
  const noClassLabel = vm.months.flatMap((m) => m.cells).find((c) => c?.holiday?.type === 'NoClass')?.holiday.label
  const hasConflict = vm.schedule.batches.some((b) => b.conflict)
  const hasDone = vm.schedule.batches.some((b) => b.status === 'Done')
  const hasCancelled = vm.schedule.batches.some((b) => b.status === 'Cancelled')
  const f = vm.footer
  const meta = [
    `${thaiShortBE(rule.startDate)} ถึง ${thaiShortBE(rule.endDate)}`,
    `${weekdayText(rule.weekdays)} ${rule.batchesPerDay || 1} batch ต่อวัน`,
    `${rule.seatsPerBatch} คนต่อ batch`,
  ].join(' · ')

  return (
    <div className="tmo-pg wide">
      {vm.pages.map((months, pi) => (
        <section className="tmo-slidebox" key={months[0].key} aria-label={`ตารางเรียน ${program.name}${vm.pages.length > 1 ? ` หน้า ${pi + 1}` : ''}`}>
          <div className="top">
            <div>
              <div className="tmo-eyebrow">{program.name} · Delivery timeline{vm.pages.length > 1 ? ` ${pi + 1}/${vm.pages.length}` : ''}</div>
              <div className="ttl">ตารางเรียน {vm.kpis.batches.total} batch</div>
              <div className="tmo-meta2">{meta}</div>
            </div>
            <div className="tmo-sp" />
            <div className="lg">
              <span><i className="b" />มี batch</span>
              {hasDone && <span><i className="tmo-lg-done" />เรียนแล้ว</span>}
              {hasCancelled && <span><i className="tmo-lg-cancelled" />ยกเลิก</span>}
              <span><i className="h" />วันหยุด</span>
              {noClassLabel !== undefined && <span><i className="v" />ไม่มีเรียน{noClassLabel ? ` · ${noClassLabel}` : ''}</span>}
              {hasConflict && <span><i className="x" />ชนวันหยุด</span>}
            </div>
          </div>
          {(() => {
            const lay = calendarLayout(months.map((m) => m.key), now)
            return <div className="cals" style={{ '--tmo-cal-min': `${CAL_MIN_PX}px`, '--tmo-cal-gap': `${CAL_GAP_PX}px`, '--tmo-cal-cols': CAL_MAX_COLS }}>{months.map((m) => <Cal key={m.key} m={m} todayDay={m.key === lay.currentKey ? lay.todayDay : null} />)}</div>
          })()}
          {pi === vm.pages.length - 1 && (
            <div className="sfoot">
              <span>เรียนแล้ว <b>{f.done} batch</b></span>
              {f.busiestMonth && <span>เดือนที่หนาแน่นที่สุด <b>{f.busiestMonth.label} · {f.busiestMonth.count} batch</b></span>}
              <span>ที่นั่งที่จองแล้ว <b>{f.seatsBooked.toLocaleString('en-US')} / {f.seatsTotal.toLocaleString('en-US')}</b></span>
              <span>วันหยุดที่ข้าม <b>{f.holidays} วัน{f.noClass ? ` · งดเรียน ${f.noClass} วัน` : ''}</b></span>
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
