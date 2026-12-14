import { useMemo, useState } from 'react'
import { nanoid } from 'nanoid'
import { useSectionForm } from '../../hooks/useSectionForm.js'
import { DEFAULT_STAGES, MATURITY } from '../../import/sheets.js'
import { adoptionPct } from '../../lib/scores.js'
import { moveItem } from '../../lib/imageOps.js'
import { validatePilotTeam } from '../../lib/validators.js'
import Field from '../../components/forms/Field.jsx'
import { TextInput, NumberInput, Select } from '../../components/forms/inputs.jsx'
import RowActions from '../../components/forms/RowActions.jsx'
import SaveBar from '../../components/forms/SaveBar.jsx'
import { useConfirm } from '../../components/forms/ConfirmDialog.jsx'
import FormFrame from './FormFrame.jsx'

const withDefaults = (d) => ({ ...d, stages: d?.stages?.length ? d.stages : DEFAULT_STAGES, teams: d?.teams || [] })
const newStage = (stage) => ({ stage, totalSkills: null, committed: null, using: null, evidence: '', notes: '', owner: '' })
// Total skills is one number per stage shared by every team (same as the Excel SDLC_Pilot sheet).
// Stored on each team's stage row; the shared value shown is the max across teams (as the heatmap uses).
const sharedTotal = (teams, stage) => {
  const vals = teams.map((t) => (t.stages || []).find((r) => r.stage === stage)?.totalSkills).filter((v) => v != null)
  return vals.length ? Math.max(...vals) : null
}
const pctText = (using, committed) => {
  if (using == null || !Number.isFinite(using)) return '—'
  const p = adoptionPct(using, committed)
  return p == null ? '—' : `${Math.round(p)}%`
}

export default function PilotForm() {
  const form = useSectionForm('pilot', withDefaults)
  const { ask, dialog } = useConfirm()
  const [activeId, setActiveId] = useState(null)
  const [open, setOpen] = useState({}) // `${teamId}:${stageIdx}` -> expanded
  const draft = form.draft
  const teams = draft?.teams || []
  const results = useMemo(() => teams.map((t) => validatePilotTeam(t, teams)), [teams])
  const idx = Math.max(0, teams.findIndex((t) => t.id === activeId))
  const team = teams[idx]
  const err = results[idx]
  const anyError = results.some((r) => r.hasError)

  const setTeam = (fn) => form.update((d) => { fn(d.teams[idx]) })
  const addTeam = () => {
    const id = nanoid()
    form.update((d) => {
      d.teams.push({
        id, name: '', order: d.teams.length, maturityBefore: 'Individual uses', maturityAfter: 'Individual uses',
        actualAdoption: null, packageAdoptionPct: null, satisfaction: { score: null, max: 4 }, stages: d.stages.map(newStage),
      })
    })
    setActiveId(id)
  }
  const move = (dir) => form.update((d) => { d.teams = moveItem(d.teams, idx, dir).map((t, i) => ({ ...t, order: i })) })
  const remove = async () => {
    if (!(await ask({ title: `ลบทีม ${team.name || 'ที่ยังไม่ตั้งชื่อ'}`, text: 'ข้อมูล stage ของทีมนี้จะถูกลบเมื่อกดบันทึก', confirmLabel: 'ลบทีม', danger: true }))) return
    form.update((d) => { d.teams.splice(idx, 1); d.teams.forEach((t, i) => { t.order = i }) })
    setActiveId(null)
  }
  const setAdoption = (k, v) => setTeam((t) => {
    const a = { used: t.actualAdoption?.used ?? null, total: t.actualAdoption?.total ?? null, [k]: v }
    t.actualAdoption = a.used == null && a.total == null ? null : a
  })
  const setSat = (k, v) => setTeam((t) => { t.satisfaction = { score: t.satisfaction?.score ?? null, max: t.satisfaction?.max ?? 4, [k]: v } })
  const setStage = (i, k, v) => setTeam((t) => { t.stages[i][k] = v })
  // one edit updates every team; a team without that stage row gets one (counts left blank)
  const setTotal = (stage, v) => form.update((d) => {
    for (const t of d.teams) {
      const r = t.stages.find((x) => x.stage === stage)
      if (r) r.totalSkills = v
      else if (v != null) t.stages.push({ ...newStage(stage), totalSkills: v })
    }
  })
  const totalErr = (v) => (v != null && !(Number.isInteger(v) && v >= 0) ? 'ต้องเป็นจำนวนเต็มไม่ติดลบ' : null)
  const commonErr = draft ? totalErr(draft.pilotAgents ?? null) || totalErr(draft.pilotSkills ?? null) : null
  const stageTotalErr = draft ? draft.stages.some((s) => totalErr(sharedTotal(teams, s))) : false
  const blocked = anyError || !!commonErr || stageTotalErr
  const missing = team ? draft.stages.filter((s) => !team.stages.some((r) => r.stage === s)) : []

  return (
    <FormFrame page="pilot" title="Pilot Teams" form={form} lede="ข้อมูลของหน้า ผลการ Pilot by AI Package (เมนู Pilot by Team)" actions={<button type="button" className="tmo-mb" onClick={addTeam}>เพิ่มทีม</button>}>
      {form.ready && (
        <div className="tmo-mpanel tmo-common">
          <div className="tmo-subh"><h3>ตั้งค่าร่วมทุกทีม</h3><span className="tmo-cnt">ใช้กับทุกทีม แก้ที่นี่ครั้งเดียว</span></div>
          <div className="tmo-msec tmo-msec-tight">
            <div className="tmo-cgrid">
              <Field label="Agents ที่ใช้ Pilot" error={totalErr(draft.pilotAgents ?? null)} hint="แสดงใต้หัวหน้า Pilot">{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={draft.pilotAgents ?? null} onChange={(v) => form.update((d) => { d.pilotAgents = v })} />}</Field>
              <Field label="Skills ที่ใช้ Pilot" error={totalErr(draft.pilotSkills ?? null)} hint="เว้นว่าง = แสดง —">{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={draft.pilotSkills ?? null} onChange={(v) => form.update((d) => { d.pilotSkills = v })} />}</Field>
            </div>
          </div>
          <div className="tmo-msec tmo-msec-tight">
            <div className="tmo-cnt tmo-cgrid-cap">Total skills ต่อ SDLC stage</div>
            {teams.length === 0 ? <span className="tmo-cnt">เพิ่มทีมก่อน แล้วค่อยกรอก Total skills</span> : (
              <div className="tmo-cgrid stages">
                {draft.stages.map((st) => {
                  const v = sharedTotal(teams, st)
                  return <Field key={st} label={st} error={totalErr(v)}>{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={v} onChange={(x) => setTotal(st, x)} />}</Field>
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {form.ready && teams.length === 0 && (
        <div className="tmo-mpanel">
          <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มีทีม กด เพิ่มทีม เพื่อเริ่มต้น</span></div>
          <SaveBar dirty={form.dirty} busy={form.busy} canSave={!blocked} saved={form.saved} error={form.error} meta={form.meta} onSave={() => form.save()} onCancel={form.reset} />
        </div>
      )}
      {team && (
        <>
          <div className="tmo-tabs2" role="tablist">
            {teams.map((t, i) => (
              <button key={t.id} type="button" role="tab" aria-selected={i === idx} className={`${i === idx ? 'on' : ''} ${results[i].hasError ? 'has-err' : ''}`} onClick={() => setActiveId(t.id)}>{t.name || 'ทีมใหม่'}</button>
            ))}
            <span className="tmo-reorder">
              <span className="tmo-cnt">ลำดับทีม</span>
              <RowActions subject="ทีม" upDisabled={idx === 0} downDisabled={idx === teams.length - 1} onUp={() => move(-1)} onDown={() => move(1)} />
            </span>
          </div>
          <div className="tmo-mpanel">
            <div className="tmo-msec">
              <div className="tmo-mform">
                <Field label="ชื่อทีม" error={err.name}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} value={team.name} onChange={(v) => setTeam((t) => { t.name = v })} />}</Field>
                <Field label="Maturity · before">{({ id }) => <Select id={id} value={team.maturityBefore} options={MATURITY} onChange={(v) => setTeam((t) => { t.maturityBefore = v })} />}</Field>
                <Field label="Maturity · after">{({ id }) => <Select id={id} value={team.maturityAfter} options={MATURITY} onChange={(v) => setTeam((t) => { t.maturityAfter = v })} />}</Field>
                <Field label="Actual adoption" error={err.adoption}>
                  <div className="tmo-pair">
                    <NumberInput aria-label="Actual adoption used" invalid={!!err.adoption} value={team.actualAdoption?.used ?? null} onChange={(v) => setAdoption('used', v)} />
                    <span>/</span>
                    <NumberInput aria-label="Actual adoption total" invalid={!!err.adoption} value={team.actualAdoption?.total ?? null} onChange={(v) => setAdoption('total', v)} />
                    <span>skills</span>
                  </div>
                </Field>
                <Field label="Adoption package" error={err.pkg}>
                  <div className="tmo-pair">
                    <NumberInput aria-label="Adoption package percent" integer={false} invalid={!!err.pkg} value={team.packageAdoptionPct ?? null} onChange={(v) => setTeam((t) => { t.packageAdoptionPct = v })} />
                    <span>%</span>
                  </div>
                </Field>
                <Field label="Satisfaction" error={err.score || err.max}>
                  <div className="tmo-pair">
                    <NumberInput aria-label="Satisfaction score" integer={false} invalid={!!err.score} value={team.satisfaction?.score ?? null} onChange={(v) => setSat('score', v)} />
                    <span>/</span>
                    <Select aria-label="Satisfaction max" invalid={!!err.max} value={String(team.satisfaction?.max ?? 4)} options={['4', '5']} onChange={(v) => setSat('max', Number(v))} />
                  </div>
                </Field>
              </div>
            </div>
            <div className="tmo-tscroll">
              <table className="tmo-mtable tmo-stack">
                <thead><tr><th>SDLC stage</th><th>Total</th><th>Committed</th><th>Using</th><th>Adoption</th><th>Evidence / use case</th><th><span className="tmo-sr">รายละเอียด</span></th></tr></thead>
                <tbody>
                  {team.stages.map((r, i) => {
                    const se = err.stages[i] || {}
                    const sw = err.stageWarnings?.[i] || {}
                    const key = `${team.id}:${i}`
                    return [
                      <tr key={key}>
                        <td data-label="SDLC stage" className="tmo-nowrap">{r.stage}</td>
                        <td data-label="Total">{sharedTotal(teams, r.stage) ?? '—'}</td>
                        <td data-label="Committed"><NumberInput aria-label={`${r.stage} committed`} invalid={!!se.committed} value={r.committed ?? null} onChange={(v) => setStage(i, 'committed', v)} />{se.committed && <div className="tmo-ferr">{se.committed}</div>}</td>
                        <td data-label="Using"><NumberInput aria-label={`${r.stage} using`} invalid={!!se.using} value={r.using ?? null} onChange={(v) => setStage(i, 'using', v)} />{se.using && <div className="tmo-ferr" role="alert">{se.using}</div>}{sw.using && <div className="tmo-warnt" role="status">{sw.using}</div>}</td>
                        <td data-label="Adoption" className={pctText(r.using, r.committed) === '—' ? 'off' : ''}>{pctText(r.using, r.committed)}</td>
                        <td data-label="Evidence / use case"><TextInput aria-label={`${r.stage} evidence`} value={r.evidence} onChange={(v) => setStage(i, 'evidence', v)} /></td>
                        <td><button type="button" className="tmo-mb link sm" aria-expanded={!!open[key]} onClick={() => setOpen((o) => ({ ...o, [key]: !o[key] }))}>{open[key] ? 'ซ่อน' : 'เพิ่มเติม'}</button></td>
                      </tr>,
                      open[key] && (
                        <tr key={`${key}x`} className="sub">
                          <td colSpan={7}>
                            <div className="tmo-mform ov">
                              <Field label="Notes"><TextInput value={r.notes} onChange={(v) => setStage(i, 'notes', v)} /></Field>
                              <Field label="Owner"><TextInput value={r.owner} onChange={(v) => setStage(i, 'owner', v)} /></Field>
                              <div className="tmo-rowact"><button type="button" className="tmo-mb sm danger" onClick={() => setTeam((t) => { t.stages.splice(i, 1) })}>ลบ stage นี้</button></div>
                            </div>
                          </td>
                        </tr>
                      ),
                    ]
                  })}
                </tbody>
              </table>
            </div>
            {missing.length > 0 && (
              <div className="tmo-msec tmo-chips">
                <span className="tmo-cnt">เพิ่ม stage ที่ยังไม่มี: </span>
                {missing.map((s) => <button key={s} type="button" className="tmo-mb sm" onClick={() => setTeam((t) => { t.stages.push(newStage(s)) })}>{s}</button>)}
              </div>
            )}
            <SaveBar dirty={form.dirty} busy={form.busy} canSave={!blocked} saved={form.saved} error={form.error} meta={form.meta} onSave={() => form.save()} onCancel={form.reset}>
              <button type="button" className="tmo-mb danger" onClick={remove}>ลบทีม</button>
            </SaveBar>
          </div>
        </>
      )}
      {dialog}
    </FormFrame>
  )
}
