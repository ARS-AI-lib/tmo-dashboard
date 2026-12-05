import { useReport } from '../report/ReportContext.jsx'
import { wolfyVM } from '../lib/viewModels8b.js'
import { gate, diff } from './gate.jsx'
import Delta from '../components/Delta.jsx'
import NumPair from '../components/NumPair.jsx'
import '../styles/pages.css'
import '../styles/training.css'

// สถานะ -> สี (token สถานะ v2) + ไอคอน stroke; ใช้ชุดเดียวกันทั้งแถบความคืบหน้า, หัวคอลัมน์ และ legend
const ST = {
  Released: { cls: 'rel', label: 'Released', word: 'เปิดใช้แล้ว', icon: 'M22 11.1V12a10 10 0 1 1-5.9-9.1 M22 4 12 14l-3-3' },
  Developing: { cls: 'dev', label: 'Developing', word: 'กำลังพัฒนา', icon: 'M12 2v4 M12 18v4 M4.9 4.9l2.8 2.8 M16.3 16.3l2.8 2.8 M2 12h4 M18 12h4 M4.9 19.1l2.8-2.8 M16.3 7.7l2.8-2.8' },
  Upcoming: { cls: 'up', label: 'Upcoming', word: 'แผนถัดไป', icon: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M12 6v6l4 2' },
}
const Ic = ({ d }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

export default function WolfyPage() {
  const { view, prev, loading, canEdit, isSnapshot } = useReport()
  const g = gate({ loading, view, section: 'wolfy', isSnapshot, name: 'Wolfy Roadmap', emptyText: 'เมื่อกรอกหรือ import roadmap แล้ว ผลจะแสดงที่นี่', hasData: (w) => w.features?.length || w.currentVersion })
  if (g) return g
  const vm = wolfyVM(view.wolfy, prev?.wolfy)
  const pv = prev?.wolfy ? wolfyVM(prev.wolfy) : null
  const { progress: p, current } = vm
  const pct = (n) => (p.total ? Math.round((n / p.total) * 1000) / 10 : 0)
  const keys = Object.keys(ST)

  return (
    <div className="tmo-pg">
      <div className="tmo-eyebrow tmo-eyebrow-en">Wolfy · AI SmartFlow</div>
      <h1 className="tmo-h1">Wolfy Roadmap</h1>
      <div className="tmo-rule" />
      <div className="tmo-panel tmo-cur">
        <div><span className="tmo-lbl2">เวอร์ชันปัจจุบัน</span><div className="v">{current.version || '—'}</div></div>
        <div className="tmo-cur-hl"><span className="tmo-lbl2">ไฮไลต์รอบนี้</span><div className="hl">{current.highlight || '—'}</div></div>
        <div className="grow">
          <span className="tmo-lbl2">ความคืบหน้า {p.total} features<Delta value={diff(p.total, pv?.progress.total)} /></span>
          <div className="prog" role="img" aria-label={keys.map((k) => `${k} ${p[k]} features`).join(', ')}>
            {keys.filter((k) => p[k] > 0).map((k) => <i key={k} className={`tmo-wst-${ST[k].cls}`} style={{ flexBasis: `${pct(p[k])}%` }} title={`${k} ${p[k]} · ${pct(p[k])}%`} />)}
          </div>
          <div className="tmo-wlg">
            {keys.map((k) => (
              <span key={k}><i className={`tmo-wsw tmo-wst-${ST[k].cls}`} />{k}<NumPair size="sm" main={p[k]} sub={`${pct(p[k])}%`} label={`${k} ${p[k]} features, ${pct(p[k])} เปอร์เซ็นต์`} /></span>
            ))}
          </div>
        </div>
        {canEdit && <a className="tmo-link" href="#/manage/wolfy">แก้ไข roadmap</a>}
      </div>

      <div className="tmo-rm">
        {vm.columns.map((col) => {
          const s = ST[col.status]
          return (
            <section className="tmo-rmc" key={col.status} aria-labelledby={`tmo-rmc-${s.cls}`}>
              <div className="rmh">
                <span className={`tmo-wchip tmo-wchip-${s.cls}`}><Ic d={s.icon} /></span>
                <div className="tmo-rmh-tx">
                  <h3 id={`tmo-rmc-${s.cls}`}>{col.status}</h3>
                  <span className="tmo-meta2">{s.word}{col.status === 'Developing' && col.target ? ` · เป้า ${col.target}` : ''}</span>
                </div>
                <span className={`tmo-wcount tmo-wchip-${s.cls}`} aria-label={`${col.count} features`}>{col.count}</span>
              </div>
              {col.releases.length === 0 && <div className="rel"><div className="tmo-meta2">ยังไม่มีรายการ</div></div>}
              {col.releases.map((r) => (
                <div className="rel" key={r.release || 'none'}>
                  <div className="ver">{r.release ? <b>{r.release}</b> : <span className="tmo-meta2">ยังไม่กำหนดเวอร์ชัน</span>}</div>
                  {r.features.map((f) => (
                    <div className={`ft${col.status !== 'Released' ? ' big' : ''}`} key={f.id || f.name}>
                      <div className="n">
                        {f.name}
                        {f.isNew && <span className="tmo-ntag">ใหม่</span>}
                        {f.quarter && <span className="tmo-qtag">{f.quarter}</span>}
                      </div>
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
