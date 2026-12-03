import { useMemo, useState } from 'react'
import { nanoid } from 'nanoid'
import { useSectionForm } from '../../hooks/useSectionForm.js'
import ImageSlot from '../../components/ImageSlot.jsx'
import Field from '../../components/forms/Field.jsx'
import { TextInput, Select } from '../../components/forms/inputs.jsx'
import SaveBar from '../../components/forms/SaveBar.jsx'
import { useConfirm } from '../../components/forms/ConfirmDialog.jsx'
import { CERT_PROVIDERS, canRemoveType, validateCerts } from '../../lib/validators.js'
import FormFrame from './FormFrame.jsx'

const NEW_TYPE = '__new__'
const withDefaults = (d) => ({ ...d, types: d?.types || [], holders: d?.holders || [] })
const norm = (s) => String(s ?? '').trim().toLowerCase()

function ImgControl({ label, image, path, aspect, onChange, alt }) {
  return (
    <div>
      <span className="tmo-fl">{label}</span>
      <ImageSlot image={image} path={path} aspect={aspect} editable alt={alt} onChange={onChange} />
      {image && <div className="tmo-imgact"><button type="button" className="tmo-mb sm" onClick={() => onChange(null)}>ลบรูป</button></div>}
    </div>
  )
}

export default function CertForm() {
  const form = useSectionForm('certificates', withDefaults)
  const { ask, dialog } = useConfirm()
  const [adding, setAdding] = useState(null) // holder id currently adding a type inline
  const [nt, setNt] = useState({ name: '', provider: 'AWS' })
  const [ntErr, setNtErr] = useState(null)
  const [blocked, setBlocked] = useState(null)
  const d = form.draft
  const v = useMemo(() => (d ? validateCerts(d) : { types: [], holders: [], hasError: false }), [d])
  const typeOpts = (d?.types || []).map((t) => ({ value: t.id, label: `${t.name || '(ไม่มีชื่อ)'}${t.provider ? ` · ${t.provider}` : ''}` }))

  const setType = (i, k, val) => form.update((x) => { x.types[i][k] = val })
  const setHolder = (i, k, val) => form.update((x) => { x.holders[i][k] = val })
  const removeType = (i) => {
    const t = d.types[i]
    const r = canRemoveType(t.id, d.holders)
    if (!r.ok) { setBlocked({ id: t.id, text: `ลบไม่ได้: มีผู้ได้รับ ${r.count} คนใช้ประเภทนี้อยู่ ย้ายหรือลบผู้ได้รับก่อน` }); return }
    setBlocked(null)
    form.update((x) => { x.types.splice(i, 1) })
  }
  const removeHolder = async (i) => {
    const h = d.holders[i]
    if (!(await ask({ title: `ลบ ${h.holder || 'ผู้ได้รับที่ยังไม่ตั้งชื่อ'}`, text: 'รายการและรูปของผู้ได้รับจะถูกลบเมื่อกดบันทึก', confirmLabel: 'ลบ', danger: true }))) return
    form.update((x) => { x.holders.splice(i, 1) })
  }
  const addHolder = () => form.update((x) => {
    x.holders.unshift({ id: nanoid(), typeId: x.types[0]?.id || '', holder: '', date: '', credentialUrl: '', photo: null, proof: null })
  })
  const pickType = (i, val) => {
    if (val === NEW_TYPE) { setAdding(d.holders[i].id); setNt({ name: '', provider: 'AWS' }); setNtErr(null); return }
    setHolder(i, 'typeId', val)
  }
  const confirmNewType = (i) => {
    if (!nt.name.trim()) return setNtErr('ต้องระบุชื่อประเภท')
    if (d.types.some((t) => norm(t.name) === norm(nt.name))) return setNtErr('ชื่อประเภทซ้ำ')
    const id = nanoid()
    form.update((x) => { x.types.push({ id, name: nt.name.trim(), provider: nt.provider, logo: null }); x.holders[i].typeId = id })
    setAdding(null)
  }

  return (
    <FormFrame title="AI Certificate" form={form} lede="ถ้ายังไม่มีประเภท certificate ที่ต้องการ เลือก เพิ่มประเภทใหม่ ในช่อง Certificate ของผู้ได้รับ"
      actions={<button type="button" className="tmo-mb" onClick={() => form.update((x) => { x.types.push({ id: nanoid(), name: '', provider: 'AWS', logo: null }) })}>เพิ่มประเภท</button>}>
      {d && (
        <>
          <div className="tmo-mpanel">
            <div className="tmo-subh"><h3>ประเภท certificate</h3><span className="tmo-cnt">{d.types.length} items</span></div>
            {d.types.length === 0 && <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มีประเภท</span></div>}
            {d.types.map((t, i) => {
              const e = v.types[i] || {}
              return (
                <div key={t.id} className="tmo-row" style={{ gridTemplateColumns: '96px minmax(160px,1.4fr) 160px auto' }}>
                  <div><ImgControl label="โลโก้" image={t.logo} path={`certs/types/${t.id}`} aspect="1 / 1" alt={t.name} onChange={(img) => setType(i, 'logo', img)} /></div>
                  <Field label="ชื่อประเภท" error={e.name}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} value={t.name} onChange={(val) => setType(i, 'name', val)} />}</Field>
                  <Field label="Provider">{({ id }) => <Select id={id} value={t.provider} options={CERT_PROVIDERS} placeholder="ไม่ระบุ" onChange={(val) => setType(i, 'provider', val)} />}</Field>
                  <div className="tmo-rowact">
                    <button type="button" className="tmo-mb sm danger" onClick={() => removeType(i)}>ลบ</button>
                  </div>
                  {blocked?.id === t.id && <div className="tmo-ferr" role="alert" style={{ gridColumn: '1 / -1' }}>{blocked.text}</div>}
                </div>
              )
            })}
          </div>

          <div className="tmo-mpanel">
            <div className="tmo-subh"><h3>ผู้ได้รับ</h3><span className="tmo-cnt">{d.holders.length} คน</span><div className="tmo-sp" /><button type="button" className="tmo-mb sm" onClick={addHolder}>เพิ่มผู้ได้รับ</button></div>
            {d.holders.length === 0 && <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มีผู้ได้รับ</span></div>}
            {d.holders.map((h, i) => {
              const e = v.holders[i] || {}
              return (
                <div key={h.id} className="tmo-holder">
                  <div className="tmo-mform">
                    <Field label="ชื่อผู้ได้รับ" error={e.holder}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} value={h.holder} onChange={(val) => setHolder(i, 'holder', val)} />}</Field>
                    <Field label="วันที่ได้รับ" error={e.date}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} placeholder="yyyy-mm-dd" value={h.date} onChange={(val) => setHolder(i, 'date', val)} />}</Field>
                    <Field label="Certificate" error={e.typeId}>
                      {({ id, invalid }) => <Select id={id} invalid={invalid} value={h.typeId} placeholder="เลือกประเภท" options={[...typeOpts, { value: NEW_TYPE, label: 'เพิ่มประเภทใหม่' }]} onChange={(val) => pickType(i, val)} />}
                    </Field>
                    <Field label="Credential URL (ถ้ามี)" error={e.credentialUrl}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} placeholder="https://" value={h.credentialUrl} onChange={(val) => setHolder(i, 'credentialUrl', val)} />}</Field>
                  </div>
                  {adding === h.id && (
                    <div className="tmo-typeadd">
                      <Field label="ชื่อประเภทใหม่" error={ntErr}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} value={nt.name} onChange={(val) => setNt((n) => ({ ...n, name: val }))} />}</Field>
                      <Field label="Provider">{({ id }) => <Select id={id} value={nt.provider} options={CERT_PROVIDERS} onChange={(val) => setNt((n) => ({ ...n, provider: val }))} />}</Field>
                      <div className="tmo-rowact" style={{ paddingTop: 0 }}>
                        <button type="button" className="tmo-mb sm pri" onClick={() => confirmNewType(i)}>เพิ่ม</button>
                        <button type="button" className="tmo-mb sm" onClick={() => setAdding(null)}>ยกเลิก</button>
                      </div>
                    </div>
                  )}
                  <div className="tmo-imgpair" style={{ marginTop: 18 }}>
                    <div className="tmo-picwrap"><ImgControl label="รูปผู้ได้รับ" image={h.photo} path={`certs/holders/${h.id}/photo`} aspect="1 / 1" alt={h.holder} onChange={(img) => setHolder(i, 'photo', img)} /></div>
                    <div style={{ maxWidth: 360 }}><ImgControl label="รูปใบ certificate" image={h.proof} path={`certs/holders/${h.id}/proof`} aspect="4 / 3" alt={`certificate ${h.holder}`} onChange={(img) => setHolder(i, 'proof', img)} /></div>
                  </div>
                  <div style={{ marginTop: 12 }}><button type="button" className="tmo-mb sm danger" onClick={() => removeHolder(i)}>ลบผู้ได้รับ</button></div>
                </div>
              )
            })}
            <SaveBar dirty={form.dirty} busy={form.busy} canSave={!v.hasError} saved={form.saved} error={form.error} meta={form.meta} onSave={() => form.save()} onCancel={form.reset} />
          </div>
        </>
      )}
      {dialog}
    </FormFrame>
  )
}
