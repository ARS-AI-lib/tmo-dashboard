import { useMemo, useId } from 'react'
import { useSectionForm } from '../../hooks/useSectionForm.js'
import { validateDownloads } from '../../lib/validators.js'
import Field from '../../components/forms/Field.jsx'
import { TextInput, NumberInput } from '../../components/forms/inputs.jsx'
import RowActions from '../../components/forms/RowActions.jsx'
import SaveBar from '../../components/forms/SaveBar.jsx'
import FormFrame from './FormFrame.jsx'

const withDefaults = (d) => ({ ...d, items: d?.items || [] })

export default function DownloadsForm() {
  const form = useSectionForm('downloads', withDefaults)
  const d = form.draft
  const v = useMemo(() => (d ? validateDownloads(d) : { items: [], hasError: false }), [d])
  const valid = (d?.items || []).filter((i) => Number.isInteger(i.count) && i.count >= 0)
  const total = valid.reduce((s, i) => s + i.count, 0)
  const listId = useId()
  const areas = useMemo(() => [...new Set((d?.items || []).map((i) => (i.area || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'th')), [d])
  const top = [...valid].sort((a, b) => b.count - a.count).slice(0, 5)
  return (
    <FormFrame page="downloads" title="Portal Downloads" form={form} lede="ใช้เมื่อยังไม่มีข้อมูลการใช้งานจาก AI Library (ระบบดึงจำนวน Used จาก AI Library ให้อัตโนมัติ และใช้แทนข้อมูลที่กรอกที่นี่) · จำนวนดาวน์โหลดของแต่ละ skill บน portal · Area ใช้จัดกลุ่มในหน้าภาพรวม · ยอดรวมและ Top 5 คำนวณให้อัตโนมัติ"
      actions={<button type="button" className="tmo-mb" onClick={() => form.update((x) => { x.items.push({ name: '', count: 0 }) })}>เพิ่มรายการ</button>}>
      {d && (
        <div className="tmo-mpanel">
          <datalist id={listId}>{areas.map((a) => <option key={a} value={a} />)}</datalist>
          {d.items.length === 0 && <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มีรายการ</span></div>}
          {d.items.map((it, i) => {
            const e = v.items[i] || {}
            return (
              <div key={i} className="tmo-row dl">
                <Field label="ชื่อ" error={e.name}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} value={it.name} onChange={(val) => form.update((x) => { x.items[i].name = val })} />}</Field>
                <Field label="Area (ไม่บังคับ)" error={e.area}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} list={listId} maxLength={80} value={it.area ?? ''}
                  onChange={(val) => form.update((x) => { x.items[i].area = val })}
                  onBlur={() => form.update((x) => { const t = (x.items[i].area || '').trim(); if (t) x.items[i].area = t; else delete x.items[i].area })} />}</Field>
                <Field label="จำนวน" error={e.count}>{({ id, invalid }) => <NumberInput id={id} invalid={invalid} value={it.count ?? null} onChange={(val) => form.update((x) => { x.items[i].count = val })} />}</Field>
                <RowActions subject={it.name || `รายการ ${i + 1}`} onDelete={() => form.update((x) => { x.items.splice(i, 1) })} />
              </div>
            )
          })}
          <div className="tmo-msec">
            <div className="tmo-preview"><span className="tmo-cnt">ยอดรวม</span><b>{total.toLocaleString('en-US')}</b></div>
            <div className="tmo-gap-top">
              <span className="tmo-fl">Top 5</span>
              {top.length === 0 ? <div className="tmo-cnt">ยังไม่มีข้อมูล</div> : top.map((t, i) => (
                <div key={`${t.name}${i}`} className="tmo-rank"><span className="i">{i + 1}</span><span>{t.name || '(ยังไม่ตั้งชื่อ)'}</span><b>{t.count.toLocaleString('en-US')}</b></div>
              ))}
            </div>
          </div>
          <SaveBar dirty={form.dirty} busy={form.busy} canSave={!v.hasError} saved={form.saved} error={form.error} meta={form.meta} onSave={() => form.save()} onCancel={form.reset} />
        </div>
      )}
    </FormFrame>
  )
}
