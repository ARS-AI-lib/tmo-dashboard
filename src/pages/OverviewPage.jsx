import { useReport } from '../report/ReportContext.jsx'
import { overviewVM } from '../lib/viewModels.js'
import KpiRow from '../components/KpiRow.jsx'
import StatusBar from '../components/StatusBar.jsx'
import EmptyState from '../components/EmptyState.jsx'
import '../styles/pages.css'

const diff = (a, b) => (a == null || b == null ? null : a - b)

export default function OverviewPage() {
  const { view, prev, loading, canEdit, isSnapshot, aiSdlcError } = useReport()
  if (loading && !view?.aiSdlc) return <p className="tmo-loading">กำลังโหลด</p>
  if (!view) return <EmptyState title="ยังไม่มี snapshot ในงวดนี้">เลือกงวดอื่นหรือกลับไปที่ล่าสุด</EmptyState>
  if (!view.aiSdlc) {
    if (isSnapshot) return <EmptyState title="Snapshot นี้ไม่มีข้อมูล AI-SDLC">snapshot ที่บันทึกก่อนเพิ่มส่วนนี้จะไม่มีตัวเลข AI Library</EmptyState>
    return aiSdlcError
      ? <EmptyState title="โหลดข้อมูล AI Library ไม่สำเร็จ">กรุณาลองใหม่อีกครั้ง หรือติดต่อทีม TMO</EmptyState>
      : <EmptyState title="ยังไม่มีข้อมูลจาก AI Library">เมื่อมีรายการที่ approved แล้ว ตัวเลขจะแสดงที่นี่</EmptyState>
  }
  const vm = overviewVM(view.aiSdlc, view.downloads)
  const pv = prev?.aiSdlc ? overviewVM(prev.aiSdlc, prev.downloads) : null
  const { kpis } = vm
  const maxMini = Math.max(1, ...vm.phases.flatMap((p) => p.items.map((i) => i.ru + i.pilot)))
  const upd = view.downloads?.updatedBy

  return (
    <div className="tmo-pg">
      <div className="tmo-eyebrow">AI Agent Library · SDLC AI Adoption</div>
      <h1 className="tmo-h1">AI - SDLC</h1>
      <div className="tmo-rule" />
      <p className="tmo-lede">
        ความก้าวหน้าการนำ AI Agent มาใช้ตลอดวงจรพัฒนาซอฟต์แวร์{' '}
        <b>{kpis.pilotUpPct}% ของรายการอยู่ในระดับ Pilot ขึ้นไป</b> ({kpis.pilotUpCount} จาก {kpis.total})
      </p>

      <div className="tmo-panel">
        <KpiRow items={[
          { label: 'AI Agents', value: kpis.agents, delta: diff(kpis.agents, pv?.kpis.agents) },
          { label: 'Skills', value: kpis.skills, delta: diff(kpis.skills, pv?.kpis.skills) },
          { label: 'Processes covered', value: kpis.processes, caption: 'มี agent อย่างน้อย 1 ตัว', delta: diff(kpis.processes, pv?.kpis.processes) },
          { label: 'Pilot ขึ้นไป', value: kpis.pilotUpPct, unit: '%', caption: `${kpis.pilotUpCount} จาก ${kpis.total} รายการ`, hero: true, delta: diff(kpis.pilotUpPct, pv?.kpis.pilotUpPct) },
        ]} />
        <section className="tmo-sec">
          <div className="tmo-sh"><h3>สถานะรวม</h3></div>
          <StatusBar items={vm.statusBar.map((s, i) => ({ ...s, delta: diff(s.count, pv?.statusBar[i].count) }))} />
        </section>
      </div>

      <div className="tmo-cols">
        <div className="tmo-panel tmo-sec">
          <div className="tmo-sh"><h3>ตาม SDLC Stage</h3><span className="tmo-meta2">process ตัวอย่างที่มี Ready + Pilot สูงสุด</span></div>
          {vm.phases.length === 0 ? <p className="tmo-meta2">ยังไม่มีข้อมูล stage</p> : (
            <div className="tmo-phase">
              {vm.phases.map((ph) => (
                <div key={ph.phase}>
                  <div className="ph">{ph.phase}</div>
                  {ph.items.map((it) => (
                    <div className="proc" key={it.stage}>
                      <div className="s">{it.stage}</div>
                      <div className="t">{it.sampleProcess || '—'}</div>
                      <div className="r">Ready {it.ru} · Pilot {it.pilot}</div>
                      <div className="mini" role="img" aria-label={`Ready ${it.ru}, Pilot ${it.pilot}`}>
                        <i style={{ width: `${(it.ru / maxMini) * 100}%`, background: 'var(--st-ready)' }} />
                        <i style={{ width: `${(it.pilot / maxMini) * 100}%`, background: 'var(--st-pilot)' }} />
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="tmo-panel tmo-sec">
          <div className="tmo-sh">
            <h3>Portal Downloads</h3><div className="tmo-sp" />
            {canEdit && <a className="tmo-link" href="#/manage/downloads">แก้ไข</a>}
          </div>
          {vm.downloads.top.length === 0 ? <p className="tmo-meta2">ยังไม่มีข้อมูลดาวน์โหลด</p> : (
            <>
              <div className="tmo-bigno">{vm.downloads.total.toLocaleString('en-US')} <span className="tmo-meta2">ครั้ง</span></div>
              <div className="tmo-ranks">
                {vm.downloads.top.map((d, i) => (
                  <div className="rank" key={d.name}>
                    <span className="i">{i + 1}</span>
                    <div><div>{d.name}</div><div className="hb"><i style={{ width: `${d.pct}%` }} /></div></div>
                    <b>{d.count.toLocaleString('en-US')}</b>
                  </div>
                ))}
              </div>
              {upd && <div className="tmo-foot">กรอกโดย {String(upd).split('@')[0]}</div>}
            </>
          )}
        </div>
      </div>
      <div className="tmo-foot">ที่มา: AI Agent Library (Wolfy) · นับเฉพาะรายการ approved</div>
    </div>
  )
}
