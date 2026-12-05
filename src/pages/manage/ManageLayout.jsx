import { Fragment, useEffect, useRef, useState } from 'react'
import { DirtyContext } from '../../components/forms/DirtyContext.jsx'
import { useConfirm } from '../../components/forms/ConfirmDialog.jsx'
import { shouldBlockNavigation } from '../../lib/navGuard.js'
import { navigationGuard } from '../../lib/navigationGuard.js'
import { roleAtLeast } from '../../lib/auth.js'
import { useCurrent } from '../../hooks/useCurrent.js'
import { downloadTemplate } from '../../import/template.js'
import ImportPage from '../../import/ImportPage.jsx'
import PilotForm from './PilotForm.jsx'
import WolfyForm from './WolfyForm.jsx'
import DownloadsForm from './DownloadsForm.jsx'
import RoadmapForm from './RoadmapForm.jsx'
import CertForm from './CertForm.jsx'
import TrainingForm from './TrainingForm.jsx'
import ScheduleForm from './ScheduleForm.jsx'
import UsersAdmin from './UsersAdmin.jsx'
import SnapshotsAdmin from './SnapshotsAdmin.jsx'
import Soon from './Soon.jsx'
import '../../styles/manage.css'

// key = route segment (#/manage/<key>). Existing dashboard links use: pilot, wolfy, downloads,
// certificates, training, tmoRoadmap; 'roadmap' is accepted as an alias of tmoRoadmap.
export const MANAGE_GROUPS = [
  { label: 'ข้อมูล', items: [
    { key: 'pilot', label: 'Pilot Teams' },
    { key: 'training', label: 'Training & Community' },
    { key: 'schedule', label: 'ตารางเรียน' },
    { key: 'wolfy', label: 'Wolfy Roadmap' },
    { key: 'tmoRoadmap', label: 'TMO Roadmap' },
    { key: 'certificates', label: 'AI Certificate' },
    { key: 'downloads', label: 'Portal Downloads' },
  ] },
  { label: 'นำเข้า', items: [
    { key: 'import', label: 'Import Excel' },
    { key: 'template', label: 'ดาวน์โหลด Template', action: true },
  ] },
  { label: 'Admin', admin: true, items: [
    { key: 'users', label: 'ผู้ใช้และสิทธิ์' },
    { key: 'snapshots', label: 'Snapshots' },
  ] },
]

export const ROUTE_ALIAS = { roadmap: 'tmoRoadmap', '': 'pilot' }
export const resolveManageKey = (sub) => ROUTE_ALIAS[sub] ?? sub

function Body({ k, role }) {
  switch (k) {
    case 'pilot': return <PilotForm />
    case 'training': return <TrainingForm />
    case 'schedule': return <ScheduleForm />
    case 'wolfy': return <WolfyForm />
    case 'tmoRoadmap': return <RoadmapForm />
    case 'certificates': return <CertForm />
    case 'downloads': return <DownloadsForm />
    case 'import': return <ImportPage />
    case 'users': return role === 'admin' ? <UsersAdmin /> : <NoPerm />
    case 'snapshots': return role === 'admin' ? <SnapshotsAdmin /> : <NoPerm />
    default: return <Soon title="ไม่พบหน้านี้" text="เลือกหน้าจากเมนูทางซ้าย" />
  }
}

function NoPerm({ text = 'หน้านี้สำหรับผู้ดูแลระบบเท่านั้น' }) {
  return (
    <div className="tmo-notice" role="alert">
      <h2>ไม่มีสิทธิ์แก้ไข</h2>
      <p>{text}</p>
    </div>
  )
}

export default function ManageLayout({ sub, role }) {
  const { data } = useCurrent()
  const [tpl, setTpl] = useState(null) // {busy}|{err}
  const dirtyRef = useRef({ dirty: false, discard: null })
  const { ask, dialog } = useConfirm()
  useEffect(() => {
    let asking = false
    navigationGuard.set((from, to) => shouldBlockNavigation({ dirty: dirtyRef.current.dirty, fromHash: from, toHash: to }))
    navigationGuard.setOnBlocked(async (to) => {
      if (asking) return
      asking = true
      const ok = await ask({ title: 'มีการแก้ไขที่ยังไม่บันทึก', text: 'ออกจากหน้านี้และทิ้งการแก้ไข?', confirmLabel: 'ออกจากหน้านี้', danger: true })
      asking = false
      if (!ok) return
      await dirtyRef.current.discard?.() // runs once; marks the form so unmount does not repeat it
      dirtyRef.current = { dirty: false, discard: null }
      navigationGuard.allowOnce()
      window.location.hash = to
    })
    return () => navigationGuard.clear()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (!roleAtLeast(role, 'editor')) {
    return <div className="tmo-admin" style={{ gridTemplateColumns: '1fr' }}><NoPerm text="บัญชีของคุณดูข้อมูลได้อย่างเดียว ติดต่อทีม TMO หากต้องการสิทธิ์แก้ไข" /></div>
  }
  const k = resolveManageKey(sub)
  const onTemplate = async () => {
    setTpl({ busy: true })
    try { await downloadTemplate(data); setTpl(null) } catch (e) { setTpl({ err: e?.message || 'ดาวน์โหลดไม่สำเร็จ' }) }
  }
  return (
    <div className="tmo-admin">
      <nav className="tmo-mrail" aria-label="จัดการข้อมูล">
        {MANAGE_GROUPS.filter((g) => !g.admin || role === 'admin').map((g) => (
          <Fragment key={g.label}>
            <span className="tmo-sl">{g.label}</span>
            {g.items.map((it) => it.action ? (
              <Fragment key={it.key}>
                <button type="button" className="tmo-sa" disabled={tpl?.busy} onClick={onTemplate}>{tpl?.busy ? 'กำลังสร้างไฟล์' : it.label}</button>
                {tpl?.err && <span className="tmo-bad tmo-sa-msg" role="alert">{tpl.err}</span>}
              </Fragment>
            ) : (
              <a key={it.key} href={`#/manage/${it.key}`} className={k === it.key ? 'on' : ''} aria-current={k === it.key ? 'page' : undefined}>{it.label}</a>
            ))}
          </Fragment>
        ))}
      </nav>
      <div><DirtyContext.Provider value={dirtyRef}><Body k={k} role={role} /></DirtyContext.Provider></div>
      {dialog}
    </div>
  )
}
