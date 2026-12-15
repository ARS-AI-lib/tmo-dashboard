import { useReport } from '../report/ReportContext.jsx'
import { isContributionStage } from '../lib/contribution.js'
import { pilotVM, pilotCommon } from '../lib/viewModels.js'
import Delta from '../components/Delta.jsx'
import Heatmap, { HeatLegend } from '../components/Heatmap.jsx'
import EmptyState from '../components/EmptyState.jsx'
import NumPair from '../components/NumPair.jsx'
import { SAT_WORD, satTone } from '../lib/satLabel.js'
import '../styles/pages.css'

const short = (v) => (v ? v.replace(/ uses$/, '') : '—')
const LV = (v) => (v === 'Team uses' ? 'team' : 'ind')

// ไอคอน stroke path อย่างเดียว (ตามสไตล์ nav) สำหรับ 3 insight cards
const SUM_ICON = {
  leader: 'M4 17l5-5 3 3 8-8 M16 5h5v5',
  empty: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M8 12h8',
  watch: 'M12 9v4 M12 17h.01 M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
}
const KIND = { 'นำอยู่': 'leader', 'ยังว่าง': 'empty', 'ต้องติดตาม': 'watch' }

function Summary({ s }) {
  const cols = []
  if (s.leader) cols.push(['นำอยู่', <><b>{s.leader.name}</b> ใช้งานแล้ว {Math.round(s.leader.pct)}% ของ skill ที่ commit</>])
  if (s.emptyStage) cols.push(['ยังว่าง', <><b>{s.emptyStage.stage}</b> ยังไม่มีทีมไหน commit skill ใน stage นี้</>])
  if (s.watch) cols.push(['ต้องติดตาม', <><b className="w">{s.watch.name}</b> ใช้งาน {s.watch.using} จาก {s.watch.committed} skill</>])
  if (!cols.length) return null
  return (
    <div className="tmo-insights">
      {cols.map(([l, body]) => {
        const kind = KIND[l]
        return (
          <div className="tmo-insight" key={l}>
            <span className={`tmo-insight-ic tmo-ic-${kind}`}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d={SUM_ICON[kind]} />
              </svg>
            </span>
            <div className="tmo-insight-tx">
              <div className="tmo-insight-label">{l}</div>
              <div className="tmo-insight-body">{body}</div>
            </div>
          </div>
        )
      })}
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
  const common = pilotCommon(view.pilot)
  const gridStyle = { gridTemplateColumns: `var(--tmo-lab-w, 200px) repeat(${teams.length}, minmax(124px, 1fr))` }

  return (
    <div className="tmo-pg">
      <header className="tmo-pghead">
        <div className="tmo-eyebrow tmo-eyebrow-en">AI Adoption Coaching · By Team</div>
        <h1 className="tmo-h1">ผลการ Pilot by AI Package</h1>
        <div className="tmo-rule" />
        <p className="tmo-pl-common">
          Agents และ Skills ที่ถูกนำไปใช้ Pilot <b>{common.total ?? '—'}</b>{common.total != null && ' รายการ'}{common.total != null && <><span className="tmo-np-sep"> · </span>{common.teams} ทีม</>}
          {common.asOf && <><span className="tmo-np-sep"> · </span>ข้อมูล ณ {common.asOf}</>}
        </p>
        <p className="tmo-lede">{title}{cmpLabel ? ` เทียบกับ ${cmpLabel}` : ''} · {teams.length} ทีม</p>
      </header>
      <Summary s={vm.summary} />

      <section className="tmo-panel">
        <div className="tmo-scrollx">
          <div className="tmo-team-grid" role="table" aria-label="ตัวชี้วัดการ Pilot รายทีม" style={{ minWidth: 200 + teams.length * 124 }}>
            <div className="tmo-tg-row tmo-tg-head" role="row" style={gridStyle}>
              <div className="tmo-tg-lab" role="columnheader">ตัวชี้วัด</div>
              {teams.map((t) => (
                <div className="tmo-tg-team" role="columnheader" key={t.id}>
                  <span className="tmo-tg-name" title={t.name}>{t.name}</span>
                  {t.isNew && <span className="tmo-chip-new">ใหม่</span>}
                </div>
              ))}
            </div>

            <div className="tmo-tg-row" role="row" style={gridStyle}>
              <div className="tmo-tg-lab" role="rowheader">AI Maturity<span className="tmo-tg-sub">ก่อน → หลัง</span></div>
              {teams.map((t) => (
                <div className="tmo-tg-cell" role="cell" key={t.id}>
                  <span className="tmo-mat">
                    <span className={`tmo-pill ${LV(t.maturityBefore)}`} title={t.maturityBefore}>{short(t.maturityBefore)}</span>
                    <span className="arrow" aria-label="เป็น">{'→'}</span>
                    <span className={`tmo-pill ${LV(t.maturityAfter)}`} title={t.maturityAfter}>{short(t.maturityAfter)}</span>
                  </span>
                  {t.maturityUp && <div className="tmo-delta up note">ขยับขึ้น</div>}
                </div>
              ))}
            </div>

            <div className="tmo-tg-row" role="row" style={gridStyle}>
              <div className="tmo-tg-lab" role="rowheader">Package adoption<span className="tmo-tg-sub">Committed / AI Package</span></div>
              {teams.map((t) => (
                <div className="tmo-tg-cell" role="cell" key={t.id}>
                  {t.packagePct == null ? <span className="tmo-off">ยังไม่มีข้อมูล</span> : (
                    <>
                      <div className="tmo-val-line">
                        <NumPair main={`${t.packagePct}%`} sub={t.packageCounts ? `${t.packageCounts.committed}/${t.packageCounts.total}` : undefined} label={`${t.packagePct} เปอร์เซ็นต์${t.packageCounts ? `, commit ${t.packageCounts.committed} จาก ${t.packageCounts.total} skill` : ''}`} />
                        {t.packageDelta != null && <span className="tmo-dchip"><Delta value={t.packageDelta} /></span>}
                      </div>
                      <div className="tmo-adopt-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, t.packagePct))}%` }} /></div>
                    </>
                  )}
                </div>
              ))}
            </div>

            <div className="tmo-tg-row" role="row" style={gridStyle}>
              <div className="tmo-tg-lab" role="rowheader">Actual adoption<span className="tmo-tg-sub">Skill Used / Skill Committed</span></div>
              {teams.map((t) => (
                <div className="tmo-tg-cell" role="cell" key={t.id}>
                  {t.actual ? (
                    <>
                      <div className="tmo-val-line">
                        <NumPair main={`${t.actual.pct}%`} sub={`${t.actual.used}/${t.actual.total}`} label={`${t.actual.pct} เปอร์เซ็นต์, ใช้ ${t.actual.used} จาก ${t.actual.total}`} />
                        {t.actual.delta != null && <span className="tmo-dchip"><Delta value={t.actual.delta} /></span>}
                      </div>
                      <div className="tmo-adopt-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, t.actual.pct))}%` }} /></div>
                    </>
                  ) : <span className="tmo-off">ยังไม่มีข้อมูล</span>}
                </div>
              ))}
            </div>

            <div className="tmo-tg-row" role="row" style={gridStyle}>
              <div className="tmo-tg-lab" role="rowheader">AI Satisfaction</div>
              {teams.map((t) => (
                <div className="tmo-tg-cell" role="cell" key={t.id}>
                  {t.satisfaction ? (
                    <div className="tmo-val-line">
                      <span className={satTone(t.satisfaction.level)}>{t.satisfaction.score}</span>
                      <span className="tmo-adopt-sub">/ {t.satisfaction.max}</span>
                      <span className={`tmo-sat ${t.satisfaction.level}`}>{SAT_WORD[t.satisfaction.level]}</span>
                      {t.satisfaction.delta != null && <span className="tmo-dchip"><Delta value={t.satisfaction.delta} /></span>}
                    </div>
                  ) : <span className="tmo-off">ยังไม่มีข้อมูล</span>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="tmo-panel">
        <div className="tmo-heat-head">
          <div>
            <div className="tmo-heat-title">ความคืบหน้า Agile-AI Package</div>
            <div className="tmo-heat-sub">ใช้งานจริง ÷ skill ที่ commit · ยิ่งเข้มยิ่งใช้งานมาก</div>
          </div>
          <HeatLegend />
        </div>
        <div className="tmo-scrollx"><Heatmap teams={teams} heat={vm.heat.filter((r) => !isContributionStage(r.stage))} /></div>
      </section>

      <div className="tmo-foot">{cmpLabel ? 'ส่วนต่างในแถบม่วงคือผลต่างจากรอบที่เทียบ (จุด %) · ' : ''}Deployment นับรวมใน Development</div>
    </div>
  )
}
