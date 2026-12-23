import { useReport } from '../report/ReportContext.jsx'
import { overviewVM } from '../lib/viewModels.js'
import { sdlcBars } from '../lib/sdlcBars.js'
import { downloadsVM, pickDownloads } from '../lib/downloadsVM.js'
import Delta from '../components/Delta.jsx'
import KpiRow from '../components/KpiRow.jsx'
import SegmentBar from '../components/SegmentBar.jsx'
import EmptyState from '../components/EmptyState.jsx'
import NumPair from '../components/NumPair.jsx'
import '../styles/pages.css'

const diff = (a, b) => (a == null || b == null ? null : a - b)
const ST_VAR = { ru: '--st-ready', pilot: '--st-pilot', ip: '--st-progress', td: '--st-todo' }

// ไอคอน KPI (stroke path อย่างเดียวตามสไตล์ nav)
const ICON = {
  agents: 'M4 4h7v7H4z M13 4h7v4h-7z M13 10h7v10h-7z M4 13h7v7H4z',
  skills: 'M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12z M8.2 13.9 7 22l5-3 5 3-1.2-8.1',
  processes: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z M9 4v14 M15 6v14',
  dev: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z',
}

export default function OverviewPage() {
  const { view, prev, loading, isSnapshot, aiSdlcError } = useReport()
  if (loading && !view?.aiSdlc) return <p className="tmo-loading">กำลังโหลด</p>
  if (!view) return <EmptyState title="ยังไม่มี snapshot ในงวดนี้">เลือกงวดอื่นหรือกลับไปที่ล่าสุด</EmptyState>
  if (!view.aiSdlc) {
    if (isSnapshot) return <EmptyState title="Snapshot นี้ไม่มีข้อมูล AI-SDLC">snapshot ที่บันทึกก่อนเพิ่มส่วนนี้จะไม่มีตัวเลข AI Library</EmptyState>
    return aiSdlcError
      ? <EmptyState title="โหลดข้อมูล AI Library ไม่สำเร็จ">กรุณาลองใหม่อีกครั้ง หรือติดต่อทีม TMO</EmptyState>
      : <EmptyState title="ยังไม่มีข้อมูลจาก AI Library">เมื่อมีรายการที่ approved แล้ว ตัวเลขจะแสดงที่นี่</EmptyState>
  }
  const vm = overviewVM(view.aiSdlc, pickDownloads(view))
  const pv = prev?.aiSdlc ? overviewVM(prev.aiSdlc, pickDownloads(prev)) : null
  const { kpis } = vm
  const sdlc = sdlcBars(vm.phases)
  const dl = downloadsVM(pickDownloads(view), { splitTalent: true })
  const pdl = prev ? downloadsVM(pickDownloads(prev), { splitTalent: true }) : null
  const fmt = (n) => n.toLocaleString('en-US')
  const asOf = view.aiSdlc?.asOf ? new Intl.DateTimeFormat('th-TH-u-ca-buddhist', { timeZone: 'Asia/Bangkok', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(view.aiSdlc.asOf)) : null
  const upd = pickDownloads(view)?.source === 'ai-library' ? null : view.downloads?.updatedBy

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

      <KpiRow compact items={[
        { label: 'AI Agents', value: kpis.agents, icon: ICON.agents, delta: diff(kpis.agents, pv?.kpis.agents), sub: kpis.readyAgents != null ? `Ready to Use ${kpis.readyAgents}` : null },
        { label: 'Skills', value: kpis.skills, icon: ICON.skills, delta: diff(kpis.skills, pv?.kpis.skills), sub: kpis.readySkills != null ? `Ready to Use ${kpis.readySkills}` : null },
        kpis.totalProcesses
          ? { label: 'SDLC coverage', value: `${kpis.processes} / ${kpis.totalProcesses}`, icon: ICON.processes, sub: `${kpis.coveragePct}% ของ process มี agent ที่ Pilot หรือ Ready แล้ว`, delta: diff(kpis.processes, pv?.kpis.processes) }
          : { label: 'SDLC coverage', value: kpis.processes, unit: 'process', icon: ICON.processes, sub: 'มี agent ที่ Pilot หรือ Ready อย่างน้อย 1 ตัว', delta: diff(kpis.processes, pv?.kpis.processes) },
      ]} />

      <section className="tmo-status-card">
        <div className="tmo-sh"><h3>สถานะรวม</h3></div>
        <SegmentBar size="lg" ariaLabel="สัดส่วนสถานะ" segments={vm.statusBar.map((s, i) => ({ key: s.key, label: s.label, value: s.count, colorVar: ST_VAR[s.key], delta: diff(s.count, pv?.statusBar[i].count) }))} />
      </section>

      <div className="tmo-cols">
        <section className="tmo-panel tmo-sec tmo-stg" aria-labelledby="tmo-stg-h">
          <div className="tmo-stg-hd">
            <h3 id="tmo-stg-h">ความคืบหน้าตาม SDLC stage</h3>
          </div>
          {sdlc.groups.length === 0 ? <p className="tmo-meta2">ยังไม่มีข้อมูล stage</p> : (
            <>
              <div className="tmo-stg-sum">
                <div className="tmo-stg-cap">รวมทุก stage (แถบนี้ = สัดส่วนจากยอดรวม)</div>
                <SegmentBar height={8} ariaLabel="Ready และ Pilot รวมทุก stage" segments={[
                  { key: 'ready', label: 'Ready', value: sdlc.totals.ready, colorVar: '--st-ready' },
                  { key: 'pilot', label: 'Pilot', value: sdlc.totals.pilot, colorVar: '--st-pilot' },
                ]} />
              </div>
              {sdlc.groups.map((g) => (
                <div className="tmo-stg-grp" key={g.phase}>
                  <div className="tmo-stg-ph">
                    <span className="tmo-stg-code">{g.code}</span>
                    <span className="tmo-stg-name">{g.phase}</span>
                    <span className="tmo-stg-n" title="รวม Ready + Pilot ของ phase นี้" aria-label={`รวม Ready + Pilot ของ phase นี้ ${g.total} รายการ`}>{g.total} รายการ</span>
                  </div>
                  <div className="tmo-stg-rows">
                    {g.rows.map((r) => (
                      <div className="tmo-stg-row" key={`${g.phase}-${r.stage}`}>
                        <div className="tmo-stg-tx">
                          <div className="tmo-stg-st">{r.stage}</div>
                          <div className="tmo-stg-pr" title={r.process}>{r.process || 'ยังไม่มี process ที่ Ready หรือ Pilot'}</div>
                        </div>
                        <div className="tmo-stg-val">
                          {r.empty ? <span className="tmo-stg-none">ยังไม่มี</span> : (
                            <>
                              <div className="tmo-stg-bar" role="img" aria-label={r.label} title={r.label}>
                                {r.ready > 0 && <div className="tmo-stg-ready" style={{ flexGrow: r.readyPct }} />}
                                {r.pilot > 0 && <div className="tmo-stg-pilot" style={{ flexGrow: r.pilotPct }} />}
                              </div>
                              <span className="tmo-stg-num" aria-hidden="true">Ready <b>{r.ready}</b><span className="tmo-np-sep"> · </span>Pilot <b>{r.pilot}</b></span>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}
          {sdlc.deploymentNote && <div className="tmo-stg-note">Deployment นับเป็นส่วนหนึ่งของ Development</div>}
        </section>

        <section className="tmo-panel tmo-sec tmo-dl-panel" aria-labelledby="tmo-dl-h">
          <div className="tmo-dl-hd">
            <h3 id="tmo-dl-h">Portal downloads</h3>
            <div className="tmo-stg-sub">ยอดใช้งานสะสมจาก AI Library แยกตาม Area</div>
          </div>
          {dl.top3.length === 0 ? <p className="tmo-meta2">ยังไม่มีข้อมูลดาวน์โหลด</p> : (
            <>
              <div className="tmo-dl-sum">
                <span className="tmo-dl-total">{fmt(dl.total)}</span><span className="tmo-meta2">ครั้ง</span>
                {pdl && <Delta value={diff(dl.total, pdl.total)} />}
                {dl.ratingText && <span className="tmo-dl-rate">{dl.ratingText}</span>}
              </div>
              <div className="tmo-dl-cap">Top 3 รายการ</div>
              <ol className="tmo-dl-top">
                {dl.top3.map((d, i) => (
                  <li key={d.name}>
                    <span className={`tmo-dl-rk tmo-dl-rk${i + 1}`} aria-label={`อันดับ ${i + 1}`}>{i + 1}</span>
                    <span className="tmo-dl-nm">
                      <span className="tmo-dl-name" title={d.name}>{d.name}</span>
                      {d.area && <span className="tmo-dl-area">{d.area}</span>}
                      {d.talent && <span className="tmo-dl-area">Talent</span>}
                    </span>
                    {d.ratingText && <span className="tmo-dl-rate">{d.ratingText}</span>}
                    <span className="tmo-dl-cnt">{fmt(d.count)}</span>
                  </li>
                ))}
              </ol>
              <div className="tmo-dl-cap">Top 5 Area<span>แถบ = % ของยอด{dl.externalTotal ? 'ที่จัดอันดับ' : 'รวม'}</span></div>
              <ul className="tmo-dl-areas">
                {dl.areas.map((a) => (
                  <li key={a.area}>
                    <div className="tmo-dl-line">
                      <span className="tmo-dl-name">{a.area}</span>
                      <NumPair size="sm" main={fmt(a.total)} sub={`${a.share}%`} label={`${fmt(a.total)} ครั้ง, ${a.share} เปอร์เซ็นต์ของทั้งหมด`} />
                    </div>
                    <div className="tmo-dl-share" aria-hidden="true"><i style={{ width: `${a.share}%` }} /></div>
                    <div className="tmo-dl-best">อันดับ 1 · {a.top.name} · {fmt(a.top.count)}{a.top.ratingText && ` · ${a.top.ratingText}`}</div>
                  </li>
                ))}
              </ul>
              {dl.talent && <div className="tmo-dl-more tmo-meta2">ผลงานจากทีม Talent {fmt(dl.talent.total)} ครั้ง ({dl.talent.share}% ของยอดรวม) นับรวมในสายงานด้านบนแล้ว</div>}
              {dl.externalTotal && <div className="tmo-foot">การจัดอันดับไม่รวม External skill ({fmt(dl.externalTotal)} ครั้ง) ยอดรวมด้านบนยังนับอยู่</div>}
              {upd && <div className="tmo-foot">กรอกโดย {String(upd).split('@')[0]}</div>}
            </>
          )}
        </section>
      </div>
      <div className="tmo-foot">ที่มา: AI Agent Library (Wolfy) · นับเฉพาะรายการ approved{asOf ? ` · ข้อมูล ณ ${asOf} น.` : ''}</div>
    </div>
  )
}
