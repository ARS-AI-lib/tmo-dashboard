import { useMemo, useState } from 'react'
import { COACHES, coachLabel, coachOf } from '../../lib/coach.js'
import { nanoid } from 'nanoid'
import { useSectionForm } from '../../hooks/useSectionForm.js'
import { moveItem } from '../../lib/imageOps.js'
import { normalizeTraining, validateTraining, renumberJourney, legacyTargetLearnersText, setTargetLearners } from '../../lib/validators.js'
import Field from '../../components/forms/Field.jsx'
import { TextArea, TextInput, NumberInput, Select } from '../../components/forms/inputs.jsx'
import ImgControl from '../../components/forms/ImgControl.jsx'
import RowActions from '../../components/forms/RowActions.jsx'
import SaveBar from '../../components/forms/SaveBar.jsx'
import { useConfirm } from '../../components/forms/ConfirmDialog.jsx'
import FormFrame from './FormFrame.jsx'

const newProgram = (order) => ({
  id: nanoid(), name: '', subtitle: '', dateText: '', order, scoreMax: 4, headline: '', targetLearners: null, sessionsOverride: null, coach: 'agile', cover: null,
  sessions: [], journey: [], schedule: { rule: null, holidays: [], overrides: {} },
})

export default function TrainingForm() {
  const form = useSectionForm('training', normalizeTraining)
  const { ask, dialog } = useConfirm()
  const [activeId, setActiveId] = useState(null)
  const draft = form.draft
  const programs = draft?.programs || []
  const v = useMemo(() => validateTraining(draft || { programs: [] }), [draft])
  const idx = Math.max(0, programs.findIndex((p) => p.id === activeId))
  const prog = programs[idx]
  const err = v.programs[idx]
  const anyError = v.hasError

  const setProg = (fn) => form.update((d) => { fn(d.programs[idx]) })
  const addProgram = () => {
    const p = newProgram(programs.length)
    form.update((d) => { d.programs.push(p) })
    setActiveId(p.id)
  }
  const move = (dir) => form.update((d) => { d.programs = moveItem(d.programs, idx, dir).map((p, i) => ({ ...p, order: i })) })
  const remove = async () => {
    const hasSch = !!prog.schedule?.rule
    const text = `Sessions ${prog.sessions.length} รายการ, Journey ${prog.journey.length} ขั้น${hasSch ? ' และตารางเรียน (schedule)' : ''} ของ program นี้จะถูกลบด้วยเมื่อกดบันทึก รูปที่เกี่ยวข้องจะถูกลบหลังบันทึก (ยกเว้นรูปที่รายงานย้อนหลังยังใช้อยู่)`
    if (!(await ask({ title: `ลบ program ${prog.name || 'ที่ยังไม่ตั้งชื่อ'}`, text, confirmLabel: 'ลบ program', danger: true }))) return
    form.update((d) => { d.programs.splice(idx, 1); d.programs.forEach((p, i) => { p.order = i }) })
    setActiveId(null)
  }

  const setSession = (i, k, val) => setProg((p) => { p.sessions[i][k] = val })
  const addSession = () => setProg((p) => { p.sessions.push({ id: nanoid(), date: '', attendees: null, respondents: null, score: null }) })
  const setStep = (i, k, val) => setProg((p) => { p.journey[i][k] = val })
  const addStep = () => setProg((p) => {
    const next = p.journey.reduce((m, j) => Math.max(m, Number.isInteger(j.stepNo) ? j.stepNo : 0), 0) + 1
    p.journey.push({ id: nanoid(), stepNo: next, phase: '', title: '', description: '', duration: '', format: '', image: null })
  })
  const moveStep = (i, dir) => setProg((p) => {
    const j = i + dir
    if (j < 0 || j >= p.journey.length) return
    const a = p.journey[i].stepNo
    p.journey[i].stepNo = p.journey[j].stepNo
    p.journey[j].stepNo = a
    ;[p.journey[i], p.journey[j]] = [p.journey[j], p.journey[i]]
  })

  return (
    <FormFrame page="training" title="Training & Community" form={form} lede="Program, ผู้เข้าอบรม, ขั้นตอน journey และรูป · ตารางเรียนแก้ที่หน้า ตารางเรียน"
      actions={<button type="button" className="tmo-mb" onClick={addProgram}>เพิ่ม program</button>}>
      {form.ready && programs.length === 0 && (
        <div className="tmo-mpanel">
          <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มี program กด เพิ่ม program เพื่อเริ่มต้น</span></div>
          <SaveBar dirty={form.dirty} busy={form.busy} saved={form.saved} error={form.error} meta={form.meta} onSave={() => form.save()} onCancel={form.reset} />
        </div>
      )}
      {prog && (
        <>
          <div className="tmo-tabs2" role="tablist">
            {programs.map((p, i) => (
              <button key={p.id} type="button" role="tab" aria-selected={i === idx} className={`${i === idx ? 'on' : ''} ${v.programs[i].hasError ? 'has-err' : ''}`} onClick={() => setActiveId(p.id)}>{p.name || 'program ใหม่'}</button>
            ))}
            <span className="tmo-reorder">
              <span className="tmo-cnt">ลำดับ program</span>
              <RowActions subject="program" upDisabled={idx === 0} downDisabled={idx === programs.length - 1} onUp={() => move(-1)} onDown={() => move(1)} />
            </span>
          </div>

          <div className="tmo-mpanel" key={prog.id}>
            <div className="tmo-msec">
              <div className="tmo-mform">
                <Field label="สาย (Coach)" hint="Tech coach: มีตารางเรียนและภาพรวมรายหลักสูตร · Agile coach: แสดงในแท็บสรุป">{({ id }) => <Select id={id} value={coachLabel(coachOf(prog))} options={COACHES.map((c) => c.label)} onChange={(x) => setProg((p) => { p.coach = x === 'Tech coach' ? 'tech' : 'agile' })} />}</Field>
                <Field label="ชื่อ program" error={err.name}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} value={prog.name} onChange={(x) => setProg((p) => { p.name = x })} />}</Field>
                <Field label="Subtitle">{({ id }) => <TextInput id={id} value={prog.subtitle} onChange={(x) => setProg((p) => { p.subtitle = x })} />}</Field>
                <Field label="ช่วงเวลา (ข้อความ)">{({ id }) => <TextInput id={id} placeholder="Nov 2026 - Mar 2027" value={prog.dateText} onChange={(x) => setProg((p) => { p.dateText = x })} />}</Field>
                <Field label="คะแนนเต็ม feedback" error={err.scoreMax} hint={prog.scoreMax === 4 && prog.sessions.some((s) => s.score > 4) ? 'มีคะแนน session ที่เกิน 4 ต้องแก้ก่อนบันทึก' : undefined}>
                  {({ id, invalid }) => <Select id={id} invalid={invalid} value={String(prog.scoreMax)} options={['4', '5']} onChange={(x) => setProg((p) => { p.scoreMax = Number(x) })} />}
                </Field>
                <Field label="ผู้เรียนเป้าหมาย (คน)" error={err.targetLearners} hint={legacyTargetLearnersText(prog.targetLearners) ? `ค่าเดิม: "${legacyTargetLearnersText(prog.targetLearners)}" · กรอกเป็นตัวเลขเพื่อแทนที่` : 'ใช้แสดงเป้าหมายและความคืบหน้าผู้เรียนในหน้า Training'}>{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={legacyTargetLearnersText(prog.targetLearners) ? null : prog.targetLearners ?? null} onChange={(x) => form.update((d) => { d.programs[idx] = setTargetLearners(d.programs[idx], x) })} />}</Field>
                <Field label="จำนวน Sessions (กำหนดเอง)" error={err.sessionsOverride} hint={`เว้นว่างเพื่อใช้จำนวนที่นับจากรายการด้านล่าง (ตอนนี้ ${prog.sessions.length}) · ถ้ากรอก ตัวเลขนี้จะแสดงแทนทั้งเว็บและ PPTX`}>{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={prog.sessionsOverride ?? null} onChange={(x) => setProg((p) => { p.sessionsOverride = x })} />}</Field>
                <Field label="Headline" className="tmo-span">{({ id }) => <TextInput id={id} value={prog.headline} onChange={(x) => setProg((p) => { p.headline = x })} />}</Field>
              </div>
            </div>
            <div className="tmo-msec">
              <div className="tmo-maxw">
                <ImgControl label="รูปปก" image={prog.cover} path={`training/${prog.id}/cover`} aspect="16 / 9" alt={`รูปปก ${prog.name}`} onChange={(img) => setProg((p) => { p.cover = img })} />
              </div>
            </div>

            <div className="tmo-subh"><h3>Sessions</h3><span className="tmo-cnt">{prog.sessions.length} items</span><div className="tmo-sp" /><button type="button" className="tmo-mb sm" onClick={addSession}>เพิ่ม session</button></div>
            {prog.sessions.length === 0 ? <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มี session</span></div> : (
              <div className="tmo-tscroll">
                <table className="tmo-mtable tmo-stack">
                  <thead><tr><th>วันที่</th><th>Attendees</th><th>Respondents</th><th>Score (เต็ม {prog.scoreMax})</th><th><span className="tmo-sr">ลบ</span></th></tr></thead>
                  <tbody>
                    {prog.sessions.map((s, i) => {
                      const e = err.sessions[i] || {}
                      return (
                        <tr key={s.id}>
                          <td data-label="วันที่"><TextInput aria-label={`session ${i + 1} วันที่`} className="tmo-in-d" invalid={!!e.date} placeholder="yyyy-mm-dd" value={s.date} onChange={(x) => setSession(i, 'date', x)} />{e.date && <div className="tmo-ferr">{e.date}</div>}</td>
                          <td data-label="Attendees"><NumberInput aria-label={`session ${i + 1} attendees`} invalid={!!e.attendees} value={s.attendees ?? null} onChange={(x) => setSession(i, 'attendees', x)} />{e.attendees && <div className="tmo-ferr">{e.attendees}</div>}</td>
                          <td data-label="Respondents"><NumberInput aria-label={`session ${i + 1} respondents`} invalid={!!e.respondents} value={s.respondents ?? null} onChange={(x) => setSession(i, 'respondents', x)} />{e.respondents && <div className="tmo-ferr" role="alert">{e.respondents}</div>}</td>
                          <td data-label={`Score (เต็ม ${prog.scoreMax})`}><NumberInput aria-label={`session ${i + 1} score`} integer={false} invalid={!!e.score} value={s.score ?? null} onChange={(x) => setSession(i, 'score', x)} />{e.score && <div className="tmo-ferr" role="alert">{e.score}</div>}</td>
                          <td><RowActions className="tmo-rowact-cell" subject={`session ${i + 1}`} onDelete={() => setProg((p) => { p.sessions.splice(i, 1) })} /></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <div className="tmo-subh tmo-subh-top">
              <h3>Journey</h3><span className="tmo-cnt">{prog.journey.length} ขั้น</span><div className="tmo-sp" />
              <button type="button" className="tmo-mb sm" disabled={prog.journey.length < 2} onClick={() => setProg((p) => { p.journey = renumberJourney(p.journey) })}>เรียงและรันเลขใหม่</button>
              <button type="button" className="tmo-mb sm" onClick={addStep}>เพิ่มขั้น</button>
            </div>
            {prog.journey.length === 0 && <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มีขั้นตอน</span></div>}
            {prog.journey.map((j, i) => {
              const e = err.journey[i] || {}
              return (
                <div key={j.id} className="tmo-holder">
                  <div className="tmo-jrow">
                    <div className="tmo-mform jf">
                      <Field label="ลำดับขั้น" error={e.stepNo}>{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={j.stepNo ?? null} onChange={(x) => setStep(i, 'stepNo', x)} />}</Field>
                      <Field label="Phase">{({ id }) => <TextInput id={id} value={j.phase} onChange={(x) => setStep(i, 'phase', x)} />}</Field>
                      <Field label="ชื่อขั้น" error={e.title}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} value={j.title} onChange={(x) => setStep(i, 'title', x)} />}</Field>
                      <Field label="รายละเอียด" className="tmo-span">{({ id }) => <TextArea id={id} value={j.description} onChange={(x) => setStep(i, 'description', x)} />}</Field>
                      <Field label="ระยะเวลา" className="tmo-span2">{({ id }) => <TextInput id={id} value={j.duration} onChange={(x) => setStep(i, 'duration', x)} />}</Field>
                      <Field label="รูปแบบ">{({ id }) => <TextInput id={id} placeholder="onsite / online" value={j.format} onChange={(x) => setStep(i, 'format', x)} />}</Field>
                    </div>
                    <div className="tmo-jimg"><ImgControl label="รูปประกอบ" image={j.image} path={`training/${prog.id}/journey/${j.id}`} aspect="16 / 9" alt={j.title} onChange={(img) => setStep(i, 'image', img)} /></div>
                  </div>
                  <RowActions className="tmo-holder-act" subject={`ขั้น ${i + 1}`} upDisabled={i === 0} downDisabled={i === prog.journey.length - 1}
                    onUp={() => moveStep(i, -1)} onDown={() => moveStep(i, 1)} onDelete={() => setProg((p) => { p.journey.splice(i, 1) })} />
                </div>
              )
            })}

            <SaveBar dirty={form.dirty} busy={form.busy} canSave={!anyError} saved={form.saved} error={form.error} meta={form.meta} onSave={() => form.save()} onCancel={form.reset}>
              <button type="button" className="tmo-mb danger" onClick={remove}>ลบ program</button>
            </SaveBar>
          </div>
        </>
      )}
      {dialog}
    </FormFrame>
  )
}
