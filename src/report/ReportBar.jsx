import { useState } from 'react'
import { httpsCallable } from 'firebase/functions'
import { functions } from '../lib/firebase.js'
import { roleAtLeast } from '../lib/auth.js'
import { listPeriods } from '../lib/periods.js'
import { useReport } from './ReportContext.jsx'
import '../styles/report.css'

const MODES = [['live', 'ล่าสุด'], ['week', 'สัปดาห์'], ['month', 'เดือน'], ['quarter', 'ไตรมาส'], ['year', 'ปี']]
const fmt = (d, opts) => new Intl.DateTimeFormat('th-TH', { timeZone: 'Asia/Bangkok', ...opts }).format(d)

export default function ReportBar({ onExport = () => {} }) {
  const { state, setMode, setPeriodKey, setCompareKey, snapshots, isSnapshot, snapshot, role } = useReport()
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(false)
  const periods = state.mode === 'live' ? [] : listPeriods(state.mode, snapshots)
  const selected = periods.find((p) => p.key === state.periodKey)

  const take = async () => {
    const label = window.prompt('ชื่อรอบ', 'Manual')
    if (label === null) return
    setBusy(true); setMsg(null)
    try {
      await httpsCallable(functions, 'tmoTakeSnapshot')({ label: label || 'Manual' })
      setMsg({ ok: true, text: 'บันทึกรอบสำเร็จ' })
    } catch (e) {
      console.error(e)
      setMsg({ ok: false, text: 'บันทึกรอบไม่สำเร็จ' })
    } finally { setBusy(false) }
  }

  return (
    <div className={`tmo-ctx${state.compareKey || isSnapshot ? ' cmp' : ''}`}>
      <span className="tmo-lbl">รายงาน</span>
      <div className="tmo-seg">
        {MODES.map(([k, l]) => (
          <button key={k} type="button" aria-pressed={state.mode === k} className={state.mode === k ? 'on' : ''} onClick={() => setMode(k)}>{l}</button>
        ))}
      </div>
      {state.mode !== 'live' && (
        <select className="tmo-field" aria-label="งวด" disabled={!periods.length} value={state.periodKey || ''} onChange={(e) => setPeriodKey(e.target.value || null)}>
          {!periods.length && <option value="">ไม่มีงวด</option>}
          {periods.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
        </select>
      )}
      <label className="tmo-meta" htmlFor="tmo-compare">เทียบกับ</label>
      <select id="tmo-compare" className="tmo-field tmo-cmp" value={state.compareKey || ''} onChange={(e) => setCompareKey(e.target.value || null)}>
        <option value="">ไม่เทียบ</option>
        {snapshots.map((s) => (
          <option key={s.id} value={s.id}>{s.label} ({s.takenAt ? fmt(s.takenAt, { day: 'numeric', month: 'short' }) : ''})</option>
        ))}
      </select>
      {isSnapshot && (
        <span className="tmo-note">
          {snapshot
            ? `Snapshot ${fmt(snapshot.takenAt?.toDate ? snapshot.takenAt.toDate() : snapshot.takenAt ?? selected?.end, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })} · อ่านอย่างเดียว`
            : periods.length ? 'ไม่มี snapshot ในงวดนี้' : 'ยังไม่มี snapshot ในโหมดนี้'}
        </span>
      )}
      <div className="tmo-sp" />
      {msg && <span role="status" className={msg.ok ? 'tmo-ok' : 'tmo-bad'}>{msg.text}</span>}
      {roleAtLeast(role, 'editor') && (
        <button type="button" className="tmo-b" disabled={busy} onClick={take}>บันทึกรอบ</button>
      )}
      <button type="button" className="tmo-b tmo-pri" onClick={onExport}>Export PPTX</button>
    </div>
  )
}
