import { useReport } from '../report/ReportContext.jsx'
import { contributionVM } from '../lib/contribution.js'
import { heatBin } from '../lib/scores.js'
import { gate } from './gate.jsx'
import SegmentBar from '../components/SegmentBar.jsx'
import '../styles/pages.css'

// stage -> colour token (blue scale + navy; no new colours)
const STAGE_VAR = { Initiation: '--h2', Discovery: '--h3', Design: '--accent', Development: '--h4', Test: '--navy', Deployment: '--st-pilot' }

// Contribution per team and SDLC stage (moved out of the AI Package stages). Cells are shaded by their share of the
// largest cell, using the same heat bins as the AI Package heatmap.
export default function ContributionPage() {
  const { view, loading, isSnapshot } = useReport()
  const g = gate({ loading, view, section: 'contribution', isSnapshot, name: 'Contribution', emptyText: 'เมื่อกรอกข้อมูล Contribution แล้ว ผลจะแสดงที่นี่', hasData: (c) => c.teams?.length })
  if (g) return g
  const vm = contributionVM(view.contribution)
  const max = Math.max(0, ...vm.teams.flatMap((t) => vm.stages.map((s) => t.totals[s])))
  const top = vm.stages.reduce((a, s) => (vm.stageTotals[s] > (a ? vm.stageTotals[a] : 0) ? s : a), null)
  const cols = { gridTemplateColumns: `minmax(140px, 1.2fr) repeat(${vm.stages.length}, minmax(84px, 1fr)) minmax(84px, 0.8fr)` }
  return (
    <div className="tmo-pg">
      <header className="tmo-pghead">
        <h1 className="tmo-h1">Contribution</h1>
        <div className="tmo-rule" />
      </header>
      <section className="tmo-panel tmo-ctsum" aria-label="สรุป Contribution">
        <div className="tmo-ctsum-head">
          <div>
            <div className="tmo-lbl2">Contributions ทั้งหมด</div>
            <div className="tmo-ctsum-n">{vm.total}</div>
          </div>
          <dl className="tmo-ctsum-side">
            <div><dt>ทีมที่ contribute</dt><dd>{vm.teamCount}<small> / {vm.teams.length} ทีม</small></dd></div>
            {top && <div><dt>Stage ที่มากที่สุด</dt><dd>{top}<small> · {vm.stageTotals[top]}</small></dd></div>}
          </dl>
        </div>
        <SegmentBar ariaLabel="สัดส่วน Contribution ตาม SDLC stage" unit="รายการ" height={10}
          segments={vm.stages.map((s) => ({ key: s, label: s, value: vm.stageTotals[s], colorVar: STAGE_VAR[s] || '--accent' }))} />
      </section>
      <section className="tmo-panel">
        <div className="tmo-scrollx">
          <div className="tmo-ctb" role="table" aria-label="Contribution ตามทีมและ SDLC stage" style={{ minWidth: 140 + (vm.stages.length + 1) * 84 + 40 }}>
            <div className="tmo-ctb-row tmo-ctb-head" role="row" style={cols}>
              <div role="columnheader">ทีม</div>
              {vm.stages.map((s) => <div key={s} role="columnheader">{s}</div>)}
              <div role="columnheader">รวม</div>
            </div>
            {vm.teams.map((t) => (
              <div key={t.id} className="tmo-ctb-row" role="row" style={cols}>
                <div className="tmo-ctb-team" role="rowheader">{t.name}</div>
                {vm.stages.map((s) => {
                  const v = t.totals[s]
                  const bin = v > 0 && max > 0 ? heatBin((v / max) * 100) : 'b0'
                  return <div key={s} role="cell" className={`tmo-cell ${bin}`}>{v > 0 ? v : '—'}</div>
                })}
                <div role="cell" className="tmo-ctb-total">{t.total}</div>
              </div>
            ))}
            <div className="tmo-ctb-row tmo-ctb-foot" role="row" style={cols}>
              <div role="rowheader">รวม</div>
              {vm.stages.map((s) => <div key={s} role="cell">{vm.stageTotals[s]}</div>)}
              <div role="cell" className="tmo-ctb-total">{vm.total}</div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
