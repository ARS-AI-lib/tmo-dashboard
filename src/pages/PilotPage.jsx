import { useReport } from '../report/ReportContext.jsx'
import { pilotVM } from '../lib/viewModels.js'
import Delta from '../components/Delta.jsx'
import Heatmap, { HeatLegend } from '../components/Heatmap.jsx'
import EmptyState from '../components/EmptyState.jsx'
import '../styles/pages.css'

const SAT_WORD = { good: 'ดีมาก', ok: 'ดี', warn: 'ควรปรับ' }
const short = (v) => (v ? v.replace(/ uses$/, '') : '\u2014')
const LV = (v) => (v === 'Team uses' ? 'team' : 'ind')

function Summary({ s }) {
  const cols = []
  if (s.leader) cols.push(['นำอยู่', <><b>{s.leader.name}</b> ใช้งานแล้ว {Math.round(s.leader.pct)}% ของ skill ที่ commit</>])
  if (s.emptyStage) cols.push(['ยังว่าง', <><b>{s.emptyStage.stage}</b> ยังไม่มีทีมไหน commit skill ใน stage นี้</>])
  if (s.watch) cols.push(['ต้องติดตาม', <><b className="w">{s.watch.name}</b> ใช้งาน {s.watch.using} จาก {s.watch.committed} skill</>])
  if (!cols.length) return null
  return (
    <div className="tmo-summary" style={{ gridTemplateColumns: `repeat(${cols.length}, 1fr)` }}>
      {cols.map(([l, body]) => <div key={l}><span className="tmo-lbl2">{l}</span><p>{body}</p></div>)}
    </div>
  )
}

export default function PilotPage() {
  const { view, prev, title, loading, state, snapshots } = useReport()
  if (loading && !view?.pilot) return <p className="tmo-loading">กำลังโหลด</p>
  if (!view) return <EmptyState title="ยังไม่มี snapshot ในงวดนี้">เลือกงวดอื่นหรือกลับไปที่ล่าสุด</EmptyState>
  if (!view.pilot?.teams?.length) {
    return <EmptyState title="ยังไม่มีข้อมูล Pilot">เมื่อกรอกหรือ import ข้อมูลทีมแล้ว ผลจะแสดงที่นี่</EmptyState>
  }
  const cmpSnap = state.compareKey ? snapshots.find((s) => s.id === state.compareKey) : null
  const cmpLabel = cmpSnap?.label ?? null
  const vm = pilotVM(view.pilot, prev?.pilot ?? null)
  const { teams } = vm

  return (
    <div className="tmo-pg">
      <div className="tmo-eyebrow">AI Adoption Coaching · By Team</div>
      <h1 className="tmo-h1">ผลการ Pilot ด้วย AI Library</h1>
      <div className="tmo-rule" />
      <p className="tmo-lede">{title}{cmpLabel ? ` เทียบกับ ${cmpLabel}` : ''} · {teams.length} ทีม</p>
      <Summary s={vm.summary} />

      <div className="tmo-panel tmo-pilot">
        <div className="tmo-scrollx">
          <table className="tmo-pt">
            <thead>
              <tr>
                <th scope="col"><span className="tmo-lbl2">Team</span></th>
                {teams.map((t) => (
                  <th scope="col" key={t.id}><div className="chip">{t.name}{t.isNew && <span className="tmo-tag">ใหม่</span>}</div></th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className="m">AI Maturity <div className="tmo-meta2">ก่อน → หลัง</div></th>
                {teams.map((t) => (
                  <td key={t.id}>
                    <span className="mat"><span className={`lv ${LV(t.maturityBefore)}`} title={t.maturityBefore}>{short(t.maturityBefore)}</span><span className="arrow" aria-label="เป็น">{'→'}</span><span className={`lv ${LV(t.maturityAfter)}`} title={t.maturityAfter}>{short(t.maturityAfter)}</span></span>
                    {t.maturityUp && <div className="tmo-delta up note">ขยับขึ้น</div>}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="m">Actual adoption</th>
                {teams.map((t) => (
                  <td key={t.id}>
                    {t.actual ? (
                      <>
                        <span className="big">{t.actual.pct}%</span><span className="frac">{t.actual.used}/{t.actual.total}</span><Delta value={t.actual.delta} />
                        <div className="meter"><i style={{ width: `${Math.min(100, t.actual.pct)}%` }} /></div>
                      </>
                    ) : <span className="off">ยังไม่มีข้อมูล</span>}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="m">AI Package adoption</th>
                {teams.map((t) => (
                  <td key={t.id}>
                    {t.packagePct == null ? <span className="off">ยังไม่มีข้อมูล</span> : <><span className="big acc">{t.packagePct}%</span><Delta value={t.packageDelta} /></>}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row" className="m">AI Satisfaction</th>
                {teams.map((t) => (
                  <td key={t.id}>
                    {t.satisfaction ? (
                      <>
                        <span className={`sat ${t.satisfaction.level}`}>{SAT_WORD[t.satisfaction.level]}</span> <b className="big">{t.satisfaction.score}</b><span className="frac">/ {t.satisfaction.max}</span><Delta value={t.satisfaction.delta} />
                      </>
                    ) : <span className="off">ยังไม่มีข้อมูล</span>}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <div className="tmo-sh2">
          <h3>SDLC stages</h3><span className="tmo-meta2">using / committed</span><div className="tmo-sp" />
          <HeatLegend />
        </div>
        <div className="tmo-scrollx"><Heatmap teams={teams} heat={vm.heat} totals={vm.totals} /></div>
      </div>
      <div className="tmo-foot">ป้ายสีเขียวมุมขวาบน = เพิ่มขึ้นจากรอบที่เทียบ (จุด %) · สีความพึงพอใจ: เขียว ≥ 90% ของคะแนนเต็ม · ฟ้า ≥ 80% · ส้ม &lt; 80%</div>
    </div>
  )
}
