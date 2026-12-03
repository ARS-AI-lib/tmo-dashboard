import { useReport } from '../report/ReportContext.jsx'
import { wolfyVM } from '../lib/viewModels8b.js'
import { gate, diff } from './gate.jsx'
import Delta from '../components/Delta.jsx'
import '../styles/pages.css'
import '../styles/training.css'

const COL = {
  Released: { c: 'var(--st-ready)', c2: '#14613f', cs: '#E6F4EC', meta: (col) => `${col.count} features` },
  Developing: { c: 'var(--accent)', c2: '#2a54b3', cs: '#EEF3FF', meta: (col) => (col.target ? `เป้า ${col.target}` : `${col.count} features`) },
  Upcoming: { c: 'var(--st-todo)', c2: 'var(--tx2)', cs: 'var(--sf2)', meta: () => 'ยังไม่กำหนดเวอร์ชัน' },
}

export default function WolfyPage() {
  const { view, prev, loading, canEdit, isSnapshot } = useReport()
  const g = gate({ loading, view, section: 'wolfy', isSnapshot, name: 'Wolfy Roadmap', emptyText: 'เมื่อกรอกหรือ import roadmap แล้ว ผลจะแสดงที่นี่', hasData: (w) => w.features?.length || w.currentVersion })
  if (g) return g
  const vm = wolfyVM(view.wolfy, prev?.wolfy)
  const pv = prev?.wolfy ? wolfyVM(prev.wolfy) : null
  const { progress: p, current } = vm
  const pct = (n) => (p.total ? (n / p.total) * 100 : 0)

  return (
    <div className="tmo-pg">
      <div className="tmo-eyebrow">Wolfy · AI SmartFlow</div>
      <h1 className="tmo-h1">Wolfy Roadmap</h1>
      <div className="tmo-rule" />
      <div className="tmo-panel tmo-cur">
        <div><span className="tmo-lbl2">เวอร์ชันปัจจุบัน</span><div className="v">{current.version || '—'}</div></div>
        <div><span className="tmo-lbl2">ไฮไลต์รอบนี้</span><div className="hl">{current.highlight || '—'}</div></div>
        <div className="grow">
          <span className="tmo-lbl2">ความคืบหน้า {p.total} features<Delta value={diff(p.total, pv?.progress.total)} /></span>
          <div className="prog" role="img" aria-label={`Released ${p.Released}, Developing ${p.Developing}, Upcoming ${p.Upcoming}`}>
            <i style={{ width: `${pct(p.Released)}%`, background: 'var(--st-ready)' }} />
            <i style={{ width: `${pct(p.Developing)}%`, background: 'var(--accent)' }} />
            <i style={{ width: `${pct(p.Upcoming)}%`, background: 'var(--st-todo)' }} />
          </div>
          <div className="tmo-meta2 pm">Released {p.Released} · Developing {p.Developing} · Upcoming {p.Upcoming}</div>
        </div>
        {canEdit && <a className="tmo-link" href="#/manage/wolfy">แก้ไข roadmap</a>}
      </div>

      <div className="tmo-rm">
        {vm.columns.map((col) => {
          const s = COL[col.status]
          return (
            <section className="tmo-rmc" key={col.status} style={{ '--c': s.c, '--c2': s.c2, '--cs': s.cs }}>
              <div className="rmh"><h3>{col.status}</h3><span className="tmo-meta2">{s.meta(col)}</span></div>
              {col.releases.length === 0 && <div className="rel"><div className="tmo-meta2">ยังไม่มีรายการ</div></div>}
              {col.releases.map((r) => (
                <div className="rel" key={r.release || 'none'}>
                  {r.release && <div className="ver"><b>{r.release}</b></div>}
                  {r.features.map((f) => (
                    <div className={`ft${col.status !== 'Released' ? ' big' : ''}`} key={f.id || f.name}>
                      <div className="n">{f.name}{f.isNew && <span className="tmo-tag">ใหม่</span>}</div>
                      {f.description && <div className="d">{f.description}</div>}
                    </div>
                  ))}
                </div>
              ))}
            </section>
          )
        })}
      </div>
    </div>
  )
}
