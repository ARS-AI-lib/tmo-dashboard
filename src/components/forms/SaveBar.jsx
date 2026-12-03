import { thaiShort } from '../../lib/thaiDate.js'

function fmtMeta(updatedAt, updatedBy) {
  if (!updatedAt && !updatedBy) return null
  let d = ''
  if (updatedAt instanceof Date && !Number.isNaN(updatedAt.getTime())) {
    const iso = new Date(updatedAt.getTime() + 7 * 3600e3).toISOString()
    d = `${thaiShort(iso.slice(0, 10))} ${iso.slice(11, 16)}`
  }
  return `แก้ล่าสุด ${[d, updatedBy].filter(Boolean).join(' · ')}`
}

export default function SaveBar({ dirty, busy, canSave = true, saved, error, meta, onSave, onCancel, children }) {
  const m = fmtMeta(meta?.updatedAt, meta?.updatedBy)
  return (
    <div className="tmo-bar">
      {m && <span className="tmo-mm">{m}</span>}
      {dirty && !busy && <span className="tmo-dirty">ยังไม่ได้บันทึก</span>}
      {saved && !dirty && <span className="tmo-saved" role="status">บันทึกแล้ว</span>}
      {error && <span className="tmo-bad" role="alert">{error}</span>}
      <div className="tmo-sp" />
      {children}
      <button type="button" className="tmo-mb" disabled={!dirty || busy} onClick={onCancel}>ยกเลิก</button>
      <button type="button" className="tmo-mb pri" disabled={!dirty || busy || !canSave} onClick={onSave}>{busy ? 'กำลังบันทึก' : 'บันทึก'}</button>
    </div>
  )
}
