import { useEffect, useRef, useState } from 'react'
import { useCurrent } from '../../hooks/useCurrent.js'
import { useConfirm } from '../../components/forms/ConfirmDialog.jsx'
import { downloadTemplate } from '../../import/template.js'
import { ImportPanel } from '../../import/ImportPage.jsx'
import { TEMPLATE_PAGES } from '../../import/sheets.js'

// "Download Template" + "Import Excel" for one manage page (page = TEMPLATE_PAGES key).
// Rendered by FormFrame in the header actions; manage pages are editor+ only (ManageLayout gate).
export default function TemplateActions({ page, form }) {
  const pg = TEMPLATE_PAGES[page]
  const { data, meta } = useCurrent()
  const { ask, dialog: confirmDlg } = useConfirm()
  const dlg = useRef(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const imported = useRef(false)
  const liveAt = form.meta?.updatedAt
  const liveMs = liveAt?.toMillis?.() ?? (liveAt instanceof Date ? liveAt.getTime() : null)

  useEffect(() => { if (open && dlg.current && !dlg.current.open) dlg.current.showModal() }, [open])
  // after an import, re-read the form once the live doc carries the new updatedAt
  useEffect(() => { if (imported.current && !open) { imported.current = false; form.reload() } }, [liveMs]) // eslint-disable-line react-hooks/exhaustive-deps

  const onDownload = async () => {
    setBusy(true); setErr('')
    try { await downloadTemplate(data, { page, meta }) } catch (e) { setErr(`สร้าง template ไม่สำเร็จ: ${e?.message || e}`) }
    setBusy(false)
  }
  const onImport = async () => {
    if (form.dirty && !(await ask({ title: 'มีการแก้ไขที่ยังไม่บันทึก', text: 'ถ้านำเข้าสำเร็จ ฟอร์มจะโหลดข้อมูลล่าสุดและการแก้ไขนี้จะหายไป', confirmLabel: 'ไปนำเข้า', danger: true }))) return
    imported.current = false
    setOpen(true)
  }
  const close = () => {
    dlg.current?.close()
    setOpen(false)
    if (imported.current) form.reload()
  }

  return (
    <>
      <button type="button" className="tmo-mb" disabled={busy} onClick={onDownload}>{busy ? 'กำลังสร้างไฟล์' : 'Download Template'}</button>
      <button type="button" className="tmo-mb" onClick={onImport}>Import Excel</button>
      {err && <span className="tmo-bad tmo-sa-msg" role="alert">{err}</span>}
      {open && (
        <dialog ref={dlg} className="tmo-imp-dlg" aria-label={`Import Excel ${pg.label}`} onCancel={(e) => { e.preventDefault(); close() }}>
          <h3>Import Excel: {pg.label}</h3>
          <p className="tmo-imp-lede">อ่านเฉพาะ sheet ของหน้านี้ sheet ของหน้าอื่นในไฟล์จะไม่ถูกใช้</p>
          <ImportPanel page={page} onCancel={close} onDone={() => { imported.current = true }} />
        </dialog>
      )}
      {confirmDlg}
    </>
  )
}
