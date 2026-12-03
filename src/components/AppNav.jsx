import { roleAtLeast } from '../lib/auth.js'

export const TABS = [
  { key: 'aiSdlc', label: 'AI-SDLC' },
  { key: 'pilot', label: 'Pilot by Team' },
  { key: 'training', label: 'Training' },
  { key: 'wolfy', label: 'Wolfy Roadmap' },
  { key: 'tmoRoadmap', label: 'TMO Roadmap' },
  { key: 'certificates', label: 'Certificate' },
]

export default function AppNav({ active, role, email, onSignOut }) {
  return (
    <header className="tmo-nav">
      <div className="tmo-brand">
        <b>TMO</b>
        <i />
        <span>Performance Dashboard</span>
      </div>
      <nav className="tmo-tabs">
        {TABS.map((t) => (
          <a key={t.key} href={`#/${t.key}`} className={active === t.key ? 'on' : ''}>{t.label}</a>
        ))}
        {roleAtLeast(role, 'editor') && (
          <a href="#/manage" className={active === 'manage' ? 'on' : ''}>จัดการข้อมูล</a>
        )}
      </nav>
      <div className="tmo-user">
        {role && <span>{role}</span>}
        {email && <span>{email}</span>}
        {onSignOut && <button onClick={onSignOut}>ออกจากระบบ</button>}
      </div>
    </header>
  )
}
