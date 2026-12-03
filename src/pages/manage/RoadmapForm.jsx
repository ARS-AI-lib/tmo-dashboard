import { useSectionForm } from '../../hooks/useSectionForm.js'
import ImageSlot from '../../components/ImageSlot.jsx'
import Field from '../../components/forms/Field.jsx'
import { TextInput } from '../../components/forms/inputs.jsx'
import SaveBar from '../../components/forms/SaveBar.jsx'
import { useConfirm } from '../../components/forms/ConfirmDialog.jsx'
import { thaiShort } from '../../lib/thaiDate.js'
import FormFrame from './FormFrame.jsx'

const withDefaults = (d) => ({ ...d, image: d?.image || null })

export default function RoadmapForm() {
  const form = useSectionForm('tmoRoadmap', withDefaults)
  const { ask, dialog } = useConfirm()
  const img = form.draft?.image
  const remove = async () => {
    if (!(await ask({ title: 'ลบรูป roadmap', text: 'รูปจะถูกลบเมื่อกดบันทึก รายงานย้อนหลังที่ใช้รูปนี้ยังเห็นรูปเดิม', confirmLabel: 'ลบรูป', danger: true }))) return
    form.update((x) => { x.image = null })
  }
  const file = img?.storagePath?.split('/').pop()
  const when = typeof img?.uploadedAt === 'string' ? thaiShort(img.uploadedAt.slice(0, 10)) : ''
  return (
    <FormFrame title="TMO Roadmap" form={form} lede="รูปเดียวนี้แสดงบนหน้า TMO Roadmap และเป็น 1 สไลด์เต็มใน PPTX · อัปโหลดใหม่จะแทนที่รูปเดิมเมื่อกดบันทึก"
      actions={img ? <button type="button" className="tmo-mb" onClick={remove}>ลบรูป</button> : null}>
      {form.draft && (
        <div className="tmo-mpanel">
          <div className="tmo-msec">
            <ImageSlot
              className="tmo-roadimg" image={img} path="roadmap/image" editable alt={img?.caption || 'TMO Roadmap'}
              onChange={(next) => form.update((x) => { x.image = { ...next, caption: x.image?.caption || '' } })}
            />
            <div className="tmo-mform two" style={{ marginTop: 16, gridTemplateColumns: '2fr 1fr' }}>
              <Field label="คำบรรยายใต้รูป">
                <TextInput value={img?.caption || ''} disabled={!img} placeholder={img ? '' : 'อัปโหลดรูปก่อน'} onChange={(val) => form.update((x) => { if (x.image) x.image.caption = val })} />
              </Field>
              <Field label="ไฟล์">
                <div className="tmo-mm" style={{ paddingTop: 8 }}>{img ? `${file}${when ? ` · อัปโหลด ${when}` : ''}${img.uploadedBy ? ` โดย ${img.uploadedBy}` : ''}` : 'ยังไม่มีรูป'}</div>
              </Field>
            </div>
          </div>
          <SaveBar dirty={form.dirty} busy={form.busy} saved={form.saved} error={form.error} meta={form.meta} onSave={() => form.save()} onCancel={form.reset} />
        </div>
      )}
      {dialog}
    </FormFrame>
  )
}
