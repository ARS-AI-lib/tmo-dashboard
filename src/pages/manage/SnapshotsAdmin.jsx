import { useState } from 'react'
import { deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { httpsCallable } from 'firebase/functions'
import { db, functions } from '../../lib/firebase.js'
import { useSnapshots } from '../../hooks/useSnapshots.js'
import { validateSnapshotLabel } from '../../lib/validators.js'
import Field from '../../components/forms/Field.jsx'
import { TextInput } from '../../components/forms/inputs.jsx'
import { useConfirm } from '../../components/forms/ConfirmDialog.jsx'

const fmt = (d) => (d instanceof Date && !Number.isNaN(d.getTime())
  ? new Intl.DateTimeFormat('th-TH-u-ca-gregory', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(d)
  : '-')
const errText = (e) => (e?.code === 'permission-denied' || e?.code === 'functions/permission-denied' ? 'ไม่มีสิทธิ์ทำรายการนี้' : e?.message || 'ทำรายการไม่สำเร็จ')

export default function SnapshotsAdmin() {
  const snaps = useSnapshots()
  const { ask, dialog } = useConfirm()
  const [edit, setEdit] = useState(null) // {id, text, err}
  const [busy, setBusy] = useState(null)
  const [msg, setMsg] = useState(null) // {id|'new', ok, text}
  const [label, setLabel] = useState('Manual')
  const [labelErr, setLabelErr] = useState(null)

  const take = async () => {
    const e = validateSnapshotLabel(label)
    setLabelErr(e)
    if (e) return
    setBusy('new'); setMsg(null)
    try {
      await httpsCallable(functions, 'tmoTakeSnapshot')({ label: label.trim() })
      setMsg({ id: 'new', ok: true, text: 'บันทึกรอบสำเร็จ' })
    } catch (ex) {
      console.error(ex)
      setMsg({ id: 'new', ok: false, text: `บันทึกรอบไม่สำเร็จ ${errText(ex)}` })
    } finally { setBusy(null) }
  }
  const saveLabel = async () => {
    const e = validateSnapshotLabel(edit.text)
    if (e) return setEdit((x) => ({ ...x, err: e }))
    setBusy(edit.id); setMsg(null)
    try {
      await updateDoc(doc(db, 'snapshots', edit.id), { label: edit.text.trim() })
      setEdit(null)
    } catch (ex) { console.error(ex); setMsg({ id: edit.id, ok: false, text: errText(ex) }) } finally { setBusy(null) }
  }
  const remove = async (s) => {
    if (!(await ask({ title: `ลบ snapshot ${s.label}`, text: 'รายงานย้อนหลังของรอบนี้จะหายและกู้คืนไม่ได้ ไฟล์รูปใน Storage ไม่ถูกลบ', confirmLabel: 'ลบ snapshot', danger: true }))) return
    setBusy(s.id); setMsg(null)
    try { await deleteDoc(doc(db, 'snapshots', s.id)) } catch (ex) { console.error(ex); setMsg({ id: s.id, ok: false, text: errText(ex) }) } finally { setBusy(null) }
  }

  return (
    <div>
      <div className="tmo-mh"><div><h1 className="tmo-mh1">Snapshots</h1><p className="tmo-mlede">ภาพข้อมูลของแต่ละรอบรายงาน · แก้ได้เฉพาะชื่อรอบ · การลบ snapshot ไม่ลบไฟล์รูปใน Storage</p></div></div>
      <div className="tmo-mpanel">
        <div className="tmo-subh"><h3>บันทึกรอบ</h3></div>
        <div className="tmo-msec">
          <div className="tmo-typeadd two">
            <Field label="ชื่อรอบ" error={labelErr}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} value={label} onChange={setLabel} />}</Field>
            <div className="tmo-rowact"><button type="button" className="tmo-mb pri" disabled={busy === 'new'} onClick={take}>{busy === 'new' ? 'กำลังบันทึก' : 'บันทึกรอบ'}</button></div>
          </div>
          {msg?.id === 'new' && <p className={msg.ok ? 'tmo-saved' : 'tmo-bad'} role={msg.ok ? 'status' : 'alert'} style={{ margin: '10px 0 0' }}>{msg.text}</p>}
        </div>
      </div>
      <div className="tmo-mpanel">
        <div className="tmo-subh"><h3>รอบที่บันทึกไว้</h3><span className="tmo-cnt">{snaps.length} รอบ</span></div>
        {snaps.length === 0 ? <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มี snapshot</span></div> : (
          <div className="tmo-tscroll">
            <table className="tmo-mtable tmo-stack">
              <thead><tr><th>ชื่อรอบ</th><th>ประเภท</th><th>เวลา</th><th>โดย</th><th><span className="tmo-sr">จัดการ</span></th></tr></thead>
              <tbody>
                {snaps.map((s) => {
                  const editing = edit?.id === s.id
                  return (
                    <tr key={s.id}>
                      <td data-label="ชื่อรอบ" className="tmo-wrap">
                        {editing ? (
                          <>
                            <TextInput aria-label={`ชื่อรอบของ ${s.label}`} invalid={!!edit.err} value={edit.text} onChange={(x) => setEdit((e) => ({ ...e, text: x, err: null }))} />
                            {edit.err && <div className="tmo-ferr" role="alert">{edit.err}</div>}
                          </>
                        ) : s.label}
                        {msg?.id === s.id && <div className="tmo-ferr" role="alert">{msg.text}</div>}
                      </td>
                      <td data-label="ประเภท">{s.kind === 'auto' ? 'อัตโนมัติ' : 'เอง'}</td>
                      <td data-label="เวลา" className="tmo-nowrap">{fmt(s.takenAt)}</td>
                      <td data-label="โดย" className="tmo-wrap">{s.takenBy || '-'}</td>
                      <td>
                        <div className="tmo-imgact tmo-imgact-cell">
                          {editing ? (
                            <>
                              <button type="button" className="tmo-mb sm pri" disabled={busy === s.id} onClick={saveLabel}>บันทึกชื่อ</button>
                              <button type="button" className="tmo-mb sm" onClick={() => setEdit(null)}>ยกเลิก</button>
                            </>
                          ) : (
                            <>
                              <button type="button" className="tmo-mb sm" onClick={() => setEdit({ id: s.id, text: s.label || '', err: null })}>แก้ชื่อ</button>
                              <button type="button" className="tmo-mb sm danger" disabled={busy === s.id} onClick={() => remove(s)}>ลบ</button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {dialog}
    </div>
  )
}
