import { useMemo } from 'react'
import { nanoid } from 'nanoid'
import { useSectionForm } from '../../hooks/useSectionForm.js'
import { WOLFY_STATUS } from '../../import/sheets.js'
import { moveItem } from '../../lib/imageOps.js'
import { validateWolfy } from '../../lib/validators.js'
import Field from '../../components/forms/Field.jsx'
import { TextInput, Select } from '../../components/forms/inputs.jsx'
import SaveBar from '../../components/forms/SaveBar.jsx'
import FormFrame from './FormFrame.jsx'

const withDefaults = (d) => ({ currentVersion: '', highlight: '', ...d, features: d?.features || [] })

export default function WolfyForm() {
  const form = useSectionForm('wolfy', withDefaults)
  const d = form.draft
  const v = useMemo(() => (d ? validateWolfy(d) : { features: [], hasError: false }), [d])
  const add = () => form.update((x) => { x.features.push({ id: nanoid(), release: '', name: '', description: '', status: 'Upcoming', quarter: '' }) })
  const set = (i, k, val) => form.update((x) => { x.features[i][k] = val })
  const move = (i, dir) => form.update((x) => { x.features = moveItem(x.features, i, dir) })
  const del = (i) => form.update((x) => { x.features.splice(i, 1) })
  return (
    <FormFrame title="Wolfy Roadmap" form={form} actions={<button type="button" className="tmo-mb" onClick={add}>เพิ่ม feature</button>}>
      {d && (
        <div className="tmo-mpanel">
          <div className="tmo-msec">
            <div className="tmo-mform two">
              <Field label="Current version"><TextInput value={d.currentVersion} onChange={(val) => form.update((x) => { x.currentVersion = val })} /></Field>
              <Field label="Highlight"><TextInput value={d.highlight} onChange={(val) => form.update((x) => { x.highlight = val })} /></Field>
            </div>
          </div>
          <div className="tmo-subh"><h3>Features</h3><span className="tmo-cnt">{d.features.length} items</span></div>
          {d.features.length === 0 && <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มี feature</span></div>}
          {d.features.map((f, i) => {
            const e = v.features[i] || {}
            return (
              <div key={f.id} className="tmo-row wf">
                <Field label="Release"><TextInput value={f.release} onChange={(val) => set(i, 'release', val)} /></Field>
                <Field label="ชื่อ feature" error={e.name}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} value={f.name} onChange={(val) => set(i, 'name', val)} />}</Field>
                <Field label="คำอธิบาย"><TextInput value={f.description} onChange={(val) => set(i, 'description', val)} /></Field>
                <Field label="สถานะ" error={e.status}>{({ id }) => <Select id={id} value={f.status} options={WOLFY_STATUS} onChange={(val) => set(i, 'status', val)} />}</Field>
                <Field label="Quarter"><TextInput value={f.quarter} onChange={(val) => set(i, 'quarter', val)} /></Field>
                <div className="tmo-rowact">
                  <button type="button" className="tmo-mb sm" aria-label="เลื่อนขึ้น" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button type="button" className="tmo-mb sm" aria-label="เลื่อนลง" disabled={i === d.features.length - 1} onClick={() => move(i, 1)}>↓</button>
                  <button type="button" className="tmo-mb sm danger" onClick={() => del(i)}>ลบ</button>
                </div>
              </div>
            )
          })}
          <SaveBar dirty={form.dirty} busy={form.busy} canSave={!v.hasError} saved={form.saved} error={form.error} meta={form.meta} onSave={() => form.save()} onCancel={form.reset} />
        </div>
      )}
    </FormFrame>
  )
}
