import { useEffect, useRef, useState } from 'react'
import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db } from '../../lib/firebase.js'
import { ROLES } from '../../lib/auth.js'
import { canChangeUser, validateNewUser } from '../../lib/validators.js'
import { thaiShort } from '../../lib/thaiDate.js'
import Field from '../../components/forms/Field.jsx'
import { TextInput, Select } from '../../components/forms/inputs.jsx'
import RowActions from '../../components/forms/RowActions.jsx'
import { useConfirm } from '../../components/forms/ConfirmDialog.jsx'

const ROLE_LABEL = { viewer: 'viewer (ดูอย่างเดียว)', editor: 'editor (แก้ไขข้อมูล)', admin: 'admin (ผู้ดูแลระบบ)' }
const ROLE_OPTS = ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))
const fmtDate = (t) => {
  const d = t?.toDate ? t.toDate() : t instanceof Date ? t : null
  if (!d || Number.isNaN(d.getTime())) return '-'
  const iso = new Date(d.getTime() + 7 * 3600e3).toISOString()
  return `${thaiShort(iso.slice(0, 10))} ${iso.slice(11, 16)}`
}
const errText = (e) => (e?.code === 'permission-denied' ? 'ไม่มีสิทธิ์ทำรายการนี้ ต้องเป็นผู้ดูแลระบบ' : e?.message || 'ทำรายการไม่สำเร็จ')

export default function UsersAdmin() {
  const [users, setUsers] = useState(null)
  const [loadErr, setLoadErr] = useState(null)
  const [msg, setMsg] = useState(null) // {email, text}
  const [busy, setBusy] = useState(null)
  const [nu, setNu] = useState({ email: '', role: 'viewer' })
  const [nuErr, setNuErr] = useState(null)
  const { ask, dialog } = useConfirm()
  const usersRef = useRef(null)
  usersRef.current = users
  const ready = users != null
  const me = (auth.currentUser?.email || '').toLowerCase()

  useEffect(() => onSnapshot(
    collection(db, 'users'),
    (snap) => setUsers(snap.docs.map((d) => ({ email: d.id, ...d.data() })).sort((a, b) => a.email.localeCompare(b.email))),
    (e) => setLoadErr(errText(e)),
  ), [])

  const write = async (email, fn) => {
    setBusy(email); setMsg(null)
    try { await fn() } catch (e) { console.error(e); setMsg({ email, text: errText(e) }) } finally { setBusy(null) }
  }

  const changeRole = async (u, role) => {
    if (role === u.role) return
    const c = canChangeUser({ users, targetEmail: u.email, newRole: role, actingEmail: me })
    if (!c.ok) return setMsg({ email: u.email, text: c.reason })
    if (!(await ask({ title: 'เปลี่ยนสิทธิ์', text: `${u.email}: ${u.role} เป็น ${role}`, confirmLabel: 'เปลี่ยนสิทธิ์' }))) return
    const c2 = canChangeUser({ users: usersRef.current, targetEmail: u.email, newRole: role, actingEmail: me })
    if (!c2.ok) return setMsg({ email: u.email, text: c2.reason })
    await write(u.email, () => setDoc(doc(db, 'users', u.email), { role, updatedAt: serverTimestamp(), updatedBy: me }, { merge: true }))
  }
  const remove = async (u) => {
    const c = canChangeUser({ users, targetEmail: u.email, newRole: null, actingEmail: me })
    if (!c.ok) return setMsg({ email: u.email, text: c.reason })
    if (!(await ask({ title: `ลบผู้ใช้ ${u.email}`, text: 'ผู้ใช้นี้จะเข้าใช้ระบบไม่ได้อีกจนกว่าจะเพิ่มใหม่', confirmLabel: 'ลบผู้ใช้', danger: true }))) return
    const c2 = canChangeUser({ users: usersRef.current, targetEmail: u.email, newRole: null, actingEmail: me })
    if (!c2.ok) return setMsg({ email: u.email, text: c2.reason })
    await write(u.email, () => deleteDoc(doc(db, 'users', u.email)))
  }
  const add = async () => {
    const e = validateNewUser(nu.email, users)
    setNuErr(e)
    if (e) return
    const email = nu.email.trim().toLowerCase()
    await write(email, async () => {
      await setDoc(doc(db, 'users', email), { role: nu.role, updatedAt: serverTimestamp(), updatedBy: me }, { merge: true })
      setNu({ email: '', role: 'viewer' })
    })
  }

  return (
    <div>
      <div className="tmo-mh"><div><h1 className="tmo-mh1">ผู้ใช้และสิทธิ์</h1><p className="tmo-mlede">เพิ่มอีเมลองค์กร กำหนดสิทธิ์ และลบผู้ใช้ · เปลี่ยนแล้วมีผลทันที</p></div></div>
      {loadErr && <p className="tmo-bad" role="alert">{loadErr}</p>}
      <div className="tmo-mpanel">
        <div className="tmo-subh"><h3>เพิ่มผู้ใช้</h3></div>
        <div className="tmo-msec">
          <div className="tmo-typeadd tmo-flush">
            <Field label="อีเมล" error={nuErr}>{({ id, invalid }) => <TextInput id={id} invalid={invalid} placeholder="name@arise.tech" value={nu.email} onChange={(x) => setNu((n) => ({ ...n, email: x }))} />}</Field>
            <Field label="สิทธิ์">{({ id }) => <Select id={id} value={nu.role} options={ROLE_OPTS} onChange={(x) => setNu((n) => ({ ...n, role: x }))} />}</Field>
            <div className="tmo-rowact"><button type="button" className="tmo-mb pri" disabled={!!busy || !ready} onClick={add}>เพิ่มผู้ใช้</button></div>
          </div>
        </div>
      </div>
      <div className="tmo-mpanel">
        <div className="tmo-subh"><h3>ผู้ใช้ทั้งหมด</h3>{users && <span className="tmo-cnt">{users.length} คน</span>}</div>
        {users == null && !loadErr && <div className="tmo-msec"><span className="tmo-cnt">กำลังโหลด</span></div>}
        {users && users.length === 0 && <div className="tmo-msec"><span className="tmo-cnt">ยังไม่มีผู้ใช้</span></div>}
        {users && users.length > 0 && (
          <div className="tmo-tscroll">
            <table className="tmo-mtable tmo-stack">
              <thead><tr><th>อีเมล</th><th>สิทธิ์</th><th>แก้ไขล่าสุด</th><th><span className="tmo-sr">ลบ</span></th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.email}>
                    <td data-label="อีเมล" className="tmo-wrap">{u.email}{u.email.toLowerCase() === me && <span className="tmo-tag" style={{ marginLeft: 8 }}>คุณ</span>}</td>
                    <td data-label="สิทธิ์">
                      <Select aria-label={`สิทธิ์ของ ${u.email}`} className="tmo-in-role" disabled={busy === u.email || !ready} value={u.role} options={ROLES.includes(u.role) ? ROLE_OPTS : [{ value: u.role ?? '', label: String(u.role ?? 'ไม่ระบุ') }, ...ROLE_OPTS]} onChange={(x) => changeRole(u, x)} />
                      {msg?.email === u.email && <div className="tmo-ferr" role="alert">{msg.text}</div>}
                    </td>
                    <td data-label="แก้ไขล่าสุด" className="tmo-wrap">{fmtDate(u.updatedAt)}{u.updatedBy ? ` · ${u.updatedBy}` : ''}</td>
                    <td><RowActions className="tmo-rowact-cell" subject={u.email} deleteDisabled={busy === u.email || !ready} onDelete={() => remove(u)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {dialog}
    </div>
  )
}
