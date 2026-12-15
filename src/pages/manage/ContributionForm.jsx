import { nanoid } from 'nanoid'
import { useSectionForm } from '../../hooks/useSectionForm.js'
import { moveItem } from '../../lib/imageOps.js'
import { CONTRIB_STAGES } from '../../lib/contribution.js'
import Field from '../../components/forms/Field.jsx'
import { TextInput, NumberInput } from '../../components/forms/inputs.jsx'
import RowActions from '../../components/forms/RowActions.jsx'
import SaveBar from '../../components/forms/SaveBar.jsx'
import FormFrame from './FormFrame.jsx'

// Contribution per team: one row per team, a number box per SDLC stage (separate from the AI Package stages).
const withDefaults = (d) => ({ ...d, stages: d?.stages?.length ? d.stages : CONTRIB_STAGES, teams: d?.teams || [] })
const intErr = (v) => (v != null && !(Number.isInteger(v) && v >= 0) ? 'จำนวนเต็มไม่ติดลบ' : null)

export function validateContribution(d) {
  const teams = (d?.teams || []).map((t) => ({
    name: String(t.name || '').trim() ? null : 'ต้องระบุชื่อทีม',
    totals: Object.fromEntries((d.stages || CONTRIB_STAGES).map((s) => [s, intErr(t.totals?.[s] ?? null)])),
  }))
  const names = (d?.teams || []).map((t) => String(t.name || '').trim().toLowerCase()).filter(Boolean)
  const dup = names.length !== new Set(names).size
  return { teams, dup, hasError: dup || teams.some((t) => t.name || Object.values(t.totals).some(Boolean)) }
}

export default function ContributionForm() {
  const form = useSectionForm('contribution', withDefaults)
  const d = form.draft
  const v = d ? validateContribution(d) : { teams: [], hasError: false }
  const add = () => form.update((x) => { x.teams.push({ id: nanoid(), name: '', order: x.teams.length, totals: {} }) })
  const set = (i, fn) => form.update((x) => { fn(x.teams[i]) })
  const move = (i, dir) => form.update((x) => { x.teams = moveItem(x.teams, i, dir).map((t, k) => ({ ...t, order: k })) })
  const del = (i) => form.update((x) => { x.teams.splice(i, 1); x.teams.forEach((t, k) => { t.order = k }) })
  return (
    <FormFrame title="Contribution" form={form} lede="จำนวน contribution ของแต่ละทีมแยกตาม SDLC stage (แยกจากข้อมูล AI Package)" actions={<button type="button" className="tmo-mb" onClick={add}>เพิ่มทีม</button>}>
      {d && (
        <div className="tmo-mpanel">
          <div className="tmo-subh"><h3>ทีม</h3><span className="tmo-cnt">{d.teams.length} ทีม</span></div>
          {v.dup && <div className="tmo-msec"><span className="tmo-ferr" role="alert">ชื่อทีมซ้ำกัน</span></div>}
          {d.teams.length === 0 && <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มีทีม กด "เพิ่มทีม"</span></div>}
          {d.teams.map((t, i) => {
            const e = v.teams[i] || { totals: {} }
            return (
              <div key={t.id} className="tmo-msec">
                <div className="tmo-mform">
                  <Field label="ชื่อทีม" error={e.name}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} value={t.name} onChange={(val) => set(i, (x) => { x.name = val })} />}</Field>
                </div>
                <div className="tmo-cgrid tmo-cgrid-3">
                  {d.stages.map((s) => (
                    <Field key={s} label={s} error={e.totals[s]}>{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={t.totals?.[s] ?? null} onChange={(val) => set(i, (x) => { x.totals = { ...(x.totals || {}), [s]: val } })} />}</Field>
                  ))}
                </div>
                <RowActions subject={t.name ? `ทีม ${t.name}` : `ทีม ${i + 1}`} upDisabled={i === 0} downDisabled={i === d.teams.length - 1}
                  onUp={() => move(i, -1)} onDown={() => move(i, 1)} onDelete={() => del(i)} />
              </div>
            )
          })}
          <SaveBar dirty={form.dirty} busy={form.busy} canSave={!v.hasError} saved={form.saved} error={form.error} meta={form.meta} onSave={() => form.save()} onCancel={form.reset} />
        </div>
      )}
    </FormFrame>
  )
}
