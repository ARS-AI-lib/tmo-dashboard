import { useReport } from '../report/ReportContext.jsx'
import { overviewVM } from '../lib/viewModels.js'
import { mergeDeployment } from '../lib/phaseGroups.js'
import KpiRow from '../components/KpiRow.jsx'
import StatusBar from '../components/StatusBar.jsx'
import EmptyState from '../components/EmptyState.jsx'
import '../styles/pages.css'

const diff = (a, b) => (a == null || b == null ? null : a - b)

// ไอคอน KPI (stroke path อย่างเดียวตามสไตล์ nav)
const ICON = {
  agents: 'M4 4h7v7H4z M13 4h7v4h-7z M13 10h7v10h-7z M4 13h7v7H4z',
  skills: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M8.2 13.9 7 22l5-3 5 3-1.2-8.1',
  processes: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z M9 4v14 M15 6v14',
  pilot: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1 M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z',
}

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
  const groups = mergeDeployment(vm.phases)
  const upd = view.downloads?.updatedBy

  const R = 48
  const C = 2 * Math.PI * R
  const pct = Math.max(0, Math.min(100, kpis.pilotUpPct))
  const dashoffset = C * (1 - pct / 100)

  return (
    <div className="tmo-ov">
      <section className="tmo-hero">
        <div className="tmo-hero-tx">
          <div className="tmo-eyebrow tmo-eyebrow-en">AI Agent Library · SDLC AI Adoption</div>
          <h1 className="tmo-h1">ภาพรวม AI-SDLC</h1>
          <p className="tmo-lede">
            ความก้าวหน้าการนำ AI Agent มาใช้ตลอดวงจรพัฒนาซอฟต์แวร์{' '}
            <b>{kpis.pilotUpPct}% ของรายการอยู่ในระดับ Pilot ขึ้นไป</b> ({kpis.pilotUpCount} จาก {kpis.total})
          </p>
        </div>
        <div className="tmo-donut">
          <svg viewBox="0 0 120 120" role="img" aria-label={`Pilot ขึ้นไป ${kpis.pilotUpPct}%`}>
            <circle cx="60" cy="60" r={R} fill="none" stroke="var(--line2)" strokeWidth="12" />
            <circle cx="60" cy="60" r={R} fill="none" stroke="var(--accent)" strokeWidth="12"
              strokeLinecap="round" strokeDasharray={C} strokeDashoffset={dashoffset} transform="rotate(-90 60 60)" />
          </svg>
          <div className="tmo-donut-tx">
            <div className="tmo-donut-n">{kpis.pilotUpPct}%</div>
            <div className="tmo-donut-l">Pilot ขึ้นไป</div>
          </div>
        </div>
      </section>

      <KpiRow items={[
        { label: 'AI Agents', value: kpis.agents, icon: ICON.agents, delta: diff(kpis.agents, pv?.kpis.agents) },
        { label: 'Skills', value: kpis.skills, icon: ICON.skills, delta: diff(kpis.skills, pv?.kpis.skills) },
        { label: 'SDLC Processes', value: kpis.processes, icon: ICON.processes, caption: 'มี agent อย่างน้อย 1 ตัว', delta: diff(kpis.processes, pv?.kpis.processes) },
        { label: 'Pilot สำเร็จ', value: kpis.pilotUpPct, unit: '%', icon: ICON.pilot, caption: `${kpis.pilotUpCount} จาก ${kpis.total} รายการ`, delta: diff(kpis.pilotUpPct, pv?.kpis.pilotUpPct) },
      ]} />

      <section className="tmo-status-card">
        <div className="tmo-sh"><h3>สถานะรวม</h3></div>
        <StatusBar items={vm.statusBar.map((s, i) => ({ ...s, delta: diff(s.count, pv?.statusBar[i].count) }))} />
      </section>

      <div className="tmo-cols">
        <section className="tmo-panel tmo-sec">
          <div className="tmo-sh"><h3>ตาม SDLC Stage</h3><span className="tmo-meta2">process ตัวอย่างที่มี Ready + Pilot สูงสุด</span></div>
          {groups.length === 0 ? <p className="tmo-meta2">ยังไม่มีข้อมูล stage</p> : (
            <div className="tmo-sdlc-groups">
              {groups.map((g) => (
                <div className="tmo-sdlc-group" key={g.group}>
                  <div className="tmo-sdlc-rail">{g.group}</div>
                  <div className="tmo-sdlc-body">
                    <div className="tmo-sdlc-head">
                      <span>Process</span>
                      <span className="tmo-sdlc-cnt">Ready</span>
                      <span className="tmo-sdlc-cnt">Pilot</span>
                    </div>
                    {g.items.map((it) => (
                      <div className="tmo-sdlc-row" key={`${g.group}-${it.stage}`}>
                        <div className="tmo-sdlc-proc">
                          <span className="s">{it.stage}</span>
                          <span className="t">{it.sampleProcess || '—'}</span>
                        </div>
                        <div className="tmo-sdlc-cnt">{it.ru}</div>
                        <div className="tmo-sdlc-cnt">{it.pilot}</div>
                      </div>
                    ))}
                    {g.note === 'deployment' && (
                      <div className="tmo-sdlc-note">Deployment นับเป็นส่วนหนึ่งของ Development</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="tmo-panel tmo-sec tmo-dl-panel">
          <div className="tmo-sh">
            <h3>Portal Downloads</h3><div className="tmo-sp" />
            {canEdit && <a className="tmo-link" href="#/manage/downloads">แก้ไข</a>}
          </div>
          {vm.downloads.top.length === 0 ? <p className="tmo-meta2">ยังไม่มีข้อมูลดาวน์โหลด</p> : (
            <>
              <div className="tmo-dl-total">{vm.downloads.total.toLocaleString('en-US')} <span className="tmo-meta2">ครั้ง</span></div>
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
        </section>
      </div>
      <div className="tmo-foot">ที่มา: AI Agent Library (Wolfy) · นับเฉพาะรายการ approved</div>
    </div>
  )
}
