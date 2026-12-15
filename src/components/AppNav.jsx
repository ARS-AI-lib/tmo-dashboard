import { roleAtLeast } from '../lib/auth.js'

export const TABS = [
  { key: 'aiSdlc', label: 'AI-SDLC' },
  { key: 'pilot', label: 'AI Package' },
  { key: 'contribution', label: 'Contribution' },
  { key: 'training', label: 'Training' },
  { key: 'wolfy', label: 'Wolfy Roadmap' },
  { key: 'tmoRoadmap', label: 'TMO Roadmap' },
  { key: 'certificates', label: 'Certificate' },
]

// ไอคอน nav (path จาก docs/design/canvas-v2/Main.dc.html — ห้ามร่างใหม่)
const ICONS = {
  contribution: 'M12 3v12 M7 10l5 5 5-5 M5 21h14',
  aiSdlc: 'M4 4h7v7H4z M13 4h7v4h-7z M13 10h7v10h-7z M4 13h7v7H4z',
  pilot: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1 M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M21 20v-1a4 4 0 0 0-3-3.9 M16 4.1a3.5 3.5 0 1 0 0 6.8',
  training: 'M22 10 12 5 2 10l10 5 10-5z M6 12v5c3 2 9 2 12 0v-5',
  wolfy: 'M5 19c1-4 3-6 7-8 M15 9l-6 6 M14 4c4 0 6 2 6 6-1 4-4 7-9 9l-6-6c2-5 5-8 9-9z',
  tmoRoadmap: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z M9 4v14 M15 6v14',
  certificates: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M8.2 13.9 7 22l5-3 5 3-1.2-8.1',
  signOut: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4 M16 17l5-5-5-5 M21 12H9',
  manage: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
}

const Icon = ({ d, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

const ROLE_LABEL = { viewer: 'ผู้ชม', editor: 'ผู้แก้ไข', admin: 'ผู้ดูแลระบบ' }

export default function AppNav({ active, role, email, onSignOut }) {
  const initials = (email || '').slice(0, 2).toUpperCase() || 'TMO'
  const name = email ? email.split('@')[0] : 'TMO'
  return (
    <aside className="tmo-side">
      <div className="tmo-side-logo">
        <div className="tmo-side-brand">
          <div className="tmo-side-name">Wolfy</div>
          <div className="tmo-side-sub">TMO Performance Dashboard</div>
        </div>
      </div>

      <div className="tmo-side-menu">
        <nav className="tmo-side-nav" aria-label="เมนูหลัก">
          {TABS.map((t) => (
            <a key={t.key} href={`#/${t.key}`} title={t.label} aria-current={active === t.key ? 'page' : undefined} className={`tmo-side-item${active === t.key ? ' on' : ''}`}>
              <Icon d={ICONS[t.key]} />
              <span>{t.label}</span>
            </a>
          ))}
        </nav>

        {roleAtLeast(role, 'editor') && (
          <>
            <div className="tmo-side-rule" />
            <a href="#/manage" title="จัดการข้อมูล" aria-current={active === 'manage' ? 'page' : undefined} className={`tmo-side-item${active === 'manage' ? ' on' : ''}`}>
              <Icon d={ICONS.manage} />
              <span>จัดการข้อมูล</span>
            </a>
          </>
        )}
      </div>

      <div className="tmo-side-foot">
        <div className="tmo-side-user" title={email || undefined}>
          <div className="tmo-side-avatar">{initials}</div>
          <div className="tmo-side-uinfo">
            <div className="tmo-side-uname">{name}</div>
            <div className="tmo-side-urole">{ROLE_LABEL[role] || role}</div>
          </div>
        </div>
        {onSignOut && (
          <button type="button" className="tmo-side-out" onClick={onSignOut} aria-label="ออกจากระบบ" title="ออกจากระบบ">
            <Icon d={ICONS.signOut} size={18} />
            <span>ออกจากระบบ</span>
          </button>
        )}
      </div>
    </aside>
  )
}
