import { useMemo, useState } from 'react'
import { useSectionForm } from '../../hooks/useSectionForm.js'
import { generateSchedule } from '../../lib/schedule.js'
import { trainingVM } from '../../lib/viewModels8b.js'
import { thaiShort, thaiWeekdayShort } from '../../lib/thaiDate.js'
import { applyOverrideField, sanitizeSchedule, removeOrphanOverrides } from '../../lib/scheduleEdit.js'
import { normalizeTraining, validateSchedule, validateTraining, validateHolidays, BATCH_STATUS, HOLIDAY_TYPES } from '../../lib/validators.js'
import Field from '../../components/forms/Field.jsx'
import { TextInput, NumberInput, Select } from '../../components/forms/inputs.jsx'
import SaveBar from '../../components/forms/SaveBar.jsx'
import { useConfirm } from '../../components/forms/ConfirmDialog.jsx'
import FormFrame from './FormFrame.jsx'

const DAYS = [[1, 'จันทร์'], [2, 'อังคาร'], [3, 'พุธ'], [4, 'พฤหัสบดี'], [5, 'ศุกร์'], [6, 'เสาร์'], [7, 'อาทิตย์']]
const STATUS_LABEL = { Scheduled: 'Scheduled', Done: 'Done', Cancelled: 'Cancelled' }
const TYPE_OPTS = HOLIDAY_TYPES.map((t) => ({ value: t, label: t === 'Holiday' ? 'วันหยุด (Holiday)' : 'ไม่มีเรียน (NoClass)' }))
const STATUS_OPTS = BATCH_STATUS.map((s) => ({ value: s, label: STATUS_LABEL[s] }))
const newRule = () => ({ startDate: '', endDate: '', weekdays: [1, 2, 3], batchesPerDay: 1, totalBatches: null, seatsPerBatch: null })

function HolidayTable({ title, hint, rows, errs, onChange, onAdd, onRemove }) {
  return (
    <div className="tmo-mpanel">
      <div className="tmo-subh"><h3>{title}</h3><span className="tmo-cnt">{rows.length} items</span><div className="tmo-sp" /><button type="button" className="tmo-mb sm" onClick={onAdd}>เพิ่มวัน</button></div>
      {hint && <div className="tmo-msec" style={{ paddingTop: 4, paddingBottom: 8 }}><span className="tmo-cnt">{hint}</span></div>}
      {rows.length === 0 ? <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มีวันหยุด</span></div> : (
        <div className="tmo-tscroll">
          <table className="tmo-mtable">
            <thead><tr><th>วันที่</th><th>ประเภท</th><th>ชื่อวัน</th><th><span className="tmo-sr">ลบ</span></th></tr></thead>
            <tbody>
              {rows.map((h, i) => {
                const e = errs[i] || {}
                return (
                  <tr key={i}>
                    <td>
                      <TextInput aria-label={`${title} แถว ${i + 1} วันที่`} style={{ width: 130 }} invalid={!!e.date} placeholder="yyyy-mm-dd" value={h.date} onChange={(x) => onChange(i, 'date', x)} />
                      {e.date && <div className="tmo-ferr" role="alert">{e.date}</div>}
                      {e.warn && <div className="tmo-warnt" role="status">{e.warn}</div>}
                    </td>
                    <td><Select aria-label={`${title} แถว ${i + 1} ประเภท`} invalid={!!e.type} value={h.type} options={TYPE_OPTS} onChange={(x) => onChange(i, 'type', x)} /></td>
                    <td><TextInput aria-label={`${title} แถว ${i + 1} ชื่อวัน`} value={h.label} onChange={(x) => onChange(i, 'label', x)} /></td>
                    <td><button type="button" className="tmo-mb sm danger" onClick={() => onRemove(i)}>ลบ</button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// Inline override editor for one batch. Local text state so clearing a box does not snap back mid-typing.
function OverrideEditor({ batch, base, ov, err, onField, onRevert, onClose }) {
  const [date, setDate] = useState(ov.date ?? base.date)
  const [reset, setReset] = useState(0)
  const revert = () => { onRevert(); setDate(base.date); setReset((n) => n + 1) }
  return (
    <tr className="sub">
      <td colSpan={7}>
        <div className="tmo-mform" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr)) auto' }} key={reset}>
          <Field label={`${batch.code} วันที่`} error={err.date}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} placeholder="yyyy-mm-dd" value={date} onChange={(x) => { setDate(x); onField('date', x) }} />}</Field>
          <Field label="ที่นั่ง" error={err.seats}>{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={ov.seats ?? base.seats ?? null} onChange={(x) => onField('seats', x)} />}</Field>
          <Field label="สถานะ" error={err.status}>{({ id, invalid }) => <Select id={id} invalid={invalid} value={ov.status ?? base.status} options={STATUS_OPTS} onChange={(x) => onField('status', x)} />}</Field>
          <Field label="หมายเหตุ">{({ id }) => <TextInput id={id} value={ov.note ?? ''} onChange={(x) => onField('note', x)} />}</Field>
          <div className="tmo-rowact">
            <button type="button" className="tmo-mb sm" disabled={!Object.keys(ov).length} onClick={revert}>คืนค่าเดิม</button>
            <button type="button" className="tmo-mb sm" onClick={onClose}>ปิด</button>
          </div>
        </div>
      </td>
    </tr>
  )
}

export default function ScheduleForm() {
  const form = useSectionForm('training', normalizeTraining)
  const { ask, dialog } = useConfirm()
  const [activeId, setActiveId] = useState(null)
  const [editing, setEditing] = useState(null)
  const draft = form.draft
  const programs = draft?.programs || []
  const globals = draft?.globalHolidays || []
  const idx = Math.max(0, programs.findIndex((p) => p.id === activeId))
  const prog = programs[idx]
  const sch = prog?.schedule

  const all = useMemo(() => programs.map((p) => validateSchedule(p.schedule, globals)), [programs, globals])
  const gv = useMemo(() => validateHolidays(globals), [globals])
  const trainingErr = useMemo(() => validateTraining(draft || { programs: [] }).programs.some((r) => r.hasError), [draft])
  const sv = all[idx]
  const anyError = all.some((r) => r.hasError) || gv.hasError

  const rule = sch?.rule
  const ruleOk = !!rule && sv && Object.keys(sv.rule).length === 0
  const model = useMemo(() => {
    if (!ruleOk) return null
    const clean = sanitizeSchedule(sch)
    const gClean = sanitizeSchedule({ holidays: globals }).holidays
    const gen = generateSchedule(clean, gClean)
    const baseMap = Object.fromEntries(generateSchedule({ ...clean, overrides: {} }, gClean).batches.map((b) => [b.code, b]))
    const vm = trainingVM({ ...prog, schedule: clean }, gClean)
    return { gen, baseMap, footer: vm.footer }
  }, [ruleOk, sch, globals, prog])

  const setSch = (fn) => form.update((d) => { fn(d.programs[idx].schedule) })
  const setRule = (k, val) => setSch((s) => { s.rule[k] = val })
  const toggleDay = (n) => setRule('weekdays', (rule.weekdays.includes(n) ? rule.weekdays.filter((x) => x !== n) : [...rule.weekdays, n]).sort((a, b) => a - b))
  const setHol = (list) => (i, k, val) => form.update((d) => { (list === 'g' ? d.globalHolidays : d.programs[idx].schedule.holidays)[i][k] = val })
  const addHol = (list) => () => form.update((d) => { (list === 'g' ? d.globalHolidays : d.programs[idx].schedule.holidays).push({ date: '', type: 'Holiday', label: '' }) })
  const delHol = (list) => (i) => form.update((d) => { (list === 'g' ? d.globalHolidays : d.programs[idx].schedule.holidays).splice(i, 1) })
  const setOv = (code, field, val) => setSch((s) => { s.overrides = applyOverrideField(s.overrides, code, field, val, model.baseMap[code]) })
  const dropRule = async () => {
    if (!(await ask({ title: 'ลบกฎตารางเรียน', text: 'ตารางและ override ของ program นี้จะถูกล้างเมื่อกดบันทึก ข้อมูลวันหยุดยังอยู่', confirmLabel: 'ลบกฎ', danger: true }))) return
    setSch((s) => { s.rule = null; s.overrides = {} })
  }
  const dropOrphans = () => setSch((s) => { s.overrides = removeOrphanOverrides(s, globals) })

  if (form.ready && programs.length === 0) {
    return (
      <FormFrame title="ตารางเรียน" form={form}>
        <div className="tmo-notice"><p>ยังไม่มี program ไปเพิ่มที่หน้า <a className="tmo-link" href="#/manage/training">Training & Community</a> ก่อน</p></div>
      </FormFrame>
    )
  }

  const summary = model && (
    <p className="tmo-sum" aria-live="polite">
      {model.gen.batches.length} batch
      {' · '}เดือนที่หนาแน่นที่สุด {model.footer.busiestMonth ? `${model.footer.busiestMonth.label} (${model.footer.busiestMonth.count})` : '-'}
      {' · '}วันหยุดที่ข้าม {model.footer.holidays}
      {model.gen.batches.length < Number(rule.totalBatches) && <span className="tmo-warnt"> · สร้างได้ {model.gen.batches.length} จาก {rule.totalBatches} batch ช่วงวันที่ไม่พอ</span>}
    </p>
  )

  return (
    <FormFrame title="ตารางเรียน" form={form} lede="กฎการสร้าง batch, วันหยุด และการแก้รายตัว · บันทึกรวมกับหน้า Training เพราะเป็นข้อมูลชุดเดียวกัน">
      {prog && (
        <>
          <div className="tmo-mpanel">
            <div className="tmo-msec">
              <div className="tmo-mform two" style={{ gridTemplateColumns: 'minmax(0, 360px) 1fr' }}>
                <Field label="Program">
                  {({ id }) => <Select id={id} value={prog.id} options={programs.map((p, i) => ({ value: p.id, label: `${p.name || 'program ใหม่'}${all[i].hasError ? ' (มีข้อผิดพลาด)' : ''}` }))} onChange={(x) => { setActiveId(x); setEditing(null) }} />}
                </Field>
              </div>
            </div>

            {!rule ? (
              <div className="tmo-msec">
                <span className="tmo-cnt">program นี้ยังไม่มีกฎตารางเรียน</span>{' '}
                <button type="button" className="tmo-mb sm" onClick={() => setSch((s) => { s.rule = newRule() })}>ตั้งกฎตารางเรียน</button>
              </div>
            ) : (
              <div className="tmo-msec">
                <div className="tmo-mform" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                  <Field label="วันเริ่ม" error={sv.rule.startDate}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} placeholder="yyyy-mm-dd" value={rule.startDate} onChange={(x) => setRule('startDate', x)} />}</Field>
                  <Field label="วันสิ้นสุด" error={sv.rule.endDate}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} placeholder="yyyy-mm-dd" value={rule.endDate} onChange={(x) => setRule('endDate', x)} />}</Field>
                  <Field label="Batch ต่อวัน" error={sv.rule.batchesPerDay}>{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={rule.batchesPerDay ?? null} onChange={(x) => setRule('batchesPerDay', x)} />}</Field>
                  <Field label="จำนวน batch ทั้งหมด" error={sv.rule.totalBatches}>{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={rule.totalBatches ?? null} onChange={(x) => setRule('totalBatches', x)} />}</Field>
                  <Field label="ที่นั่งต่อ batch" error={sv.rule.seatsPerBatch}>{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={rule.seatsPerBatch ?? null} onChange={(x) => setRule('seatsPerBatch', x)} />}</Field>
                </div>
                <div className="tmo-fld" style={{ marginTop: 18 }}>
                  <span className="tmo-fl" id="wd-label">วันที่เรียน</span>
                  <div className="tmo-days" role="group" aria-labelledby="wd-label">
                    {DAYS.map(([n, label]) => (
                      <label key={n} className="tmo-day"><input type="checkbox" checked={rule.weekdays.includes(n)} onChange={() => toggleDay(n)} />{label}</label>
                    ))}
                  </div>
                  {sv.rule.weekdays && <span className="tmo-ferr" role="alert">{sv.rule.weekdays}</span>}
                </div>
                <div style={{ marginTop: 14 }}><button type="button" className="tmo-mb sm danger" onClick={dropRule}>ลบกฎตารางเรียน</button></div>
              </div>
            )}
          </div>

          <HolidayTable title="วันหยุดของ program นี้" rows={sch.holidays} errs={sv.holidays.rows} onChange={setHol('p')} onAdd={addHol('p')} onRemove={delHol('p')} />
          <HolidayTable title="วันหยุดรวม (ใช้กับทุก program)" hint="วันหยุดนักขัตฤกษ์หรือวันปิดทั้งองค์กร บันทึกใน training.globalHolidays" rows={globals} errs={gv.rows} onChange={setHol('g')} onAdd={addHol('g')} onRemove={delHol('g')} />

          {sv.orphans.length > 0 && (
            <div className="tmo-warn" role="status">
              <span>มี override ของ batch ที่ไม่มีในตารางแล้ว: {sv.orphans.join(', ')}</span>
              <button type="button" className="tmo-mb sm" onClick={dropOrphans}>ลบ override ที่ไม่ใช้</button>
            </div>
          )}

          <div className="tmo-mpanel">
            <div className="tmo-subh"><h3>ตาราง batch ที่สร้างจากกฎ</h3>{model && <span className="tmo-cnt">{model.gen.batches.length} batch</span>}</div>
            {!rule && <div className="tmo-msec"><span className="tmo-cnt">ตั้งกฎตารางเรียนเพื่อดูตาราง</span></div>}
            {rule && !ruleOk && <div className="tmo-msec"><span className="tmo-cnt">กรอกกฎให้ถูกต้องเพื่อดูตาราง batch</span></div>}
            {model && (
              <>
                <div className="tmo-msec" style={{ paddingTop: 4, paddingBottom: 8 }}>{summary}</div>
                <div className="tmo-tscroll">
                  <table className="tmo-mtable">
                    <thead><tr><th>Batch</th><th>วันที่</th><th>ที่นั่ง</th><th>สถานะ</th><th>หมายเหตุ</th><th>ข้อสังเกต</th><th><span className="tmo-sr">แก้ไข</span></th></tr></thead>
                    <tbody>
                      {model.gen.batches.flatMap((b) => {
                        const ov = sch.overrides[b.code] || {}
                        const open = editing === b.code
                        const rows = [
                          <tr key={b.code} className={b.overridden ? 'tmo-ovr' : undefined}>
                            <td>{b.code}</td>
                            <td>{thaiWeekdayShort(b.date)} {thaiShort(b.date)}</td>
                            <td>{b.seats ?? '-'}</td>
                            <td>{b.status}</td>
                            <td>{b.note || '-'}</td>
                            <td>
                              {b.overridden && <span className="tmo-tag">แก้ไขแล้ว</span>}
                              {b.conflict && <span className="tmo-tag bad">ชนวันหยุด</span>}
                            </td>
                            <td><button type="button" className="tmo-mb link sm" aria-expanded={open} onClick={() => setEditing(open ? null : b.code)}>{open ? 'ปิด' : 'แก้ไข'}</button></td>
                          </tr>,
                        ]
                        if (open) {
                          rows.push(<OverrideEditor key={`${b.code}x`} batch={b} base={model.baseMap[b.code]} ov={ov} err={sv.overrides[b.code] || {}}
                            onField={(f, val) => setOv(b.code, f, val)} onRevert={() => setSch((s) => { const o = { ...s.overrides }; delete o[b.code]; s.overrides = o })} onClose={() => setEditing(null)} />)
                        }
                        return rows
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {trainingErr && <div className="tmo-msec"><span className="tmo-bad" role="alert">ข้อมูลในหน้า Training มีข้อผิดพลาด แก้ที่ <a className="tmo-link" href="#/manage/training">Training & Community</a> ก่อนบันทึก</span></div>}
            <SaveBar dirty={form.dirty} busy={form.busy} canSave={!anyError && !trainingErr} saved={form.saved} error={form.error} meta={form.meta} onSave={() => form.save()} onCancel={form.reset} />
          </div>
        </>
      )}
      {dialog}
    </FormFrame>
  )
}
