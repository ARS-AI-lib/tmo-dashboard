import { useEffect, useRef, useState } from 'react'
import { useReport } from '../report/ReportContext.jsx'
import { certVM } from '../lib/viewModels8b.js'
import { thaiMonthYear } from '../lib/thaiDate.js'
import { safeHttpUrl } from '../lib/safeUrl.js'
import { gate, diff } from './gate.jsx'
import NumPair from '../components/NumPair.jsx'
import Delta from '../components/Delta.jsx'
import StoredImage, { useImageUrl } from '../components/StoredImage.jsx'
import '../styles/pages.css'
import '../styles/training.css'

const initials = (name) => {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!w.length) return '?'
  return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase()
}
const abbr = (s) => {
  const w = String(s || '').split(/\s+/).filter(Boolean)
  return (w.length === 1 ? w[0] : w.map((x) => x[0]).join('')).slice(0, 3).toUpperCase()
}
const GRAD = ['var(--grad-cg1)', 'var(--grad-cg2)', 'var(--grad-cg3)']

function Lightbox({ proof, holder, onClose }) {
  const ref = useRef(null)
  const { url } = useImageUrl(proof?.storagePath)
  useEffect(() => { ref.current?.showModal() }, [])
  return (
    <dialog
      ref={ref} className="tmo-lightbox" aria-label={`ใบ certificate ของ ${holder}`}
      onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) ref.current.close() }}
    >
      <form method="dialog"><button className="tmo-lbx-x" type="submit">ปิด</button></form>
      {url ? <img src={url} alt={`ใบ certificate ของ ${holder}`} /> : <p>กำลังโหลดรูป</p>}
    </dialog>
  )
}

function Holder({ h, canEdit, onOpen }) {
  const hasProof = !!h.proof?.storagePath
  return (
    <div className="tmo-cholder">
      <div className={`pic${h.photo?.storagePath ? ' has' : ''}`}>
        <StoredImage image={h.photo} alt={`รูป ${h.holder}`} fallback={<span aria-hidden="true">{initials(h.holder)}</span>} />
      </div>
      <div className="tmo-cholder-tx">
        <div className="nm">
          {safeHttpUrl(h.credentialUrl) ? <a href={safeHttpUrl(h.credentialUrl)} target="_blank" rel="noopener noreferrer">{h.holder}</a> : h.holder}
          {h.isNew && <span className="tmo-new-chip">ใหม่</span>}
        </div>
        <div className="tmo-meta2">{thaiMonthYear(h.date)}</div>
      </div>
      {hasProof && (
        <button type="button" className="proof" aria-label={`ดูใบ certificate ของ ${h.holder}`} onClick={(e) => onOpen(h, e.currentTarget)}>
          <StoredImage image={h.proof} alt="" fallback={<span>ใบ cert</span>} />
        </button>
      )}
      {!hasProof && canEdit && <span className="proof none">ยังไม่แนบ</span>}
    </div>
  )
}

export default function CertificatesPage() {
  const { view, prev, loading, canEdit, isSnapshot } = useReport()
  const [open, setOpen] = useState(null)
  const g = gate({ loading, view, section: 'certificates', isSnapshot, name: 'Certificate', emptyText: 'เมื่อกรอกผู้ได้รับ certificate แล้ว ผลจะแสดงที่นี่', hasData: (c) => c.holders?.length })
  if (g) return g
  const vm = certVM(view.certificates, prev?.certificates ?? null)
  const pv = prev?.certificates ? certVM(prev.certificates) : null
  const provDelta = (name) => (pv ? diff(vm.byProvider.find((p) => p.provider === name)?.count, pv.byProvider.find((p) => p.provider === name)?.count ?? 0) : null)
  const missing = vm.withProof.total - vm.withProof.have

  const proofPct = vm.withProof.total ? Math.round((vm.withProof.have / vm.withProof.total) * 100) : 0
  const close = () => { setOpen(null) }

  return (
    <div className="tmo-pg">
      <header className="tmo-pghead">
        <div className="tmo-eyebrow tmo-eyebrow-en">Certificate</div>
        <h1 className="tmo-h1">AI Certificate</h1>
        <div className="tmo-rule" />
        <p className="tmo-lede">พนักงานที่ได้รับ certificate ด้าน AI{vm.byProvider.length ? ` จาก ${vm.byProvider.map((p) => p.provider).filter(Boolean).join(' และ ')}` : ''}</p>
      </header>

      <section className="tmo-panel tmo-csum" aria-label="สรุป certificate">
        <div className="tmo-csum-cell">
          <div className="tmo-kpi-label">ผู้ได้รับทั้งหมด</div>
          <div className="tmo-kpi-val">{vm.total}<small>คน</small><Delta value={pv ? vm.total - pv.total : null} /></div>
          <div className="tmo-kpi-cap">{vm.groups.length} ประเภท certificate</div>
          {vm.groups.length > 0 && (
            <ul className="tmo-csum-logos" aria-label="ประเภท certificate">
              {vm.groups.map((grp) => (
                <li key={grp.type.id} className="tmo-csum-logo" title={`${grp.type.name} · ${grp.holders.length} คน`}>
                  <StoredImage image={grp.type.logo} alt={`โลโก้ ${grp.type.name}`} fallback={<span aria-hidden="true">{abbr(grp.type.provider || grp.type.name)}</span>} />
                  <span className="tmo-sr">{grp.type.name} {grp.holders.length} คน</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="tmo-csum-cell tmo-csum-prov">
          <div className="tmo-kpi-label">แยกตามผู้ให้บริการ</div>
          <ul>
            {vm.byProvider.map((p) => (
              <li key={p.provider || 'none'}>
                <span className="tmo-csum-badge" aria-hidden="true">{abbr(p.provider) || '?'}</span>
                <span className="tmo-csum-pn">{p.provider || 'ไม่ระบุผู้ให้บริการ'}</span>
                <b>{p.count}</b><span className="tmo-meta2">คน</span>
                <Delta value={provDelta(p.provider)} />
              </li>
            ))}
          </ul>
        </div>
        <div className="tmo-csum-cell">
          <div className="tmo-kpi-label">หลักฐานแนบ</div>
          <div className="tmo-csum-proof">
            <NumPair size="lg" main={`${vm.withProof.have}/${vm.withProof.total}`} sub={`${proofPct}%`} label={`มีหลักฐานแนบ ${vm.withProof.have} จาก ${vm.withProof.total} คน, ${proofPct} เปอร์เซ็นต์`} />
            {missing ? <span className="tmo-sat warn">ขาด {missing} คน</span> : <span className="tmo-sat good">ครบทุกคน</span>}
          </div>
          <div className="tmo-adopt-bar tmo-csum-meter" aria-hidden="true"><i style={{ width: `${proofPct}%` }} /></div>
        </div>
      </section>

      <div className="tmo-certs">
        {vm.groups.map((grp, i) => (
          <section key={grp.type.id} className="tmo-cgrp" aria-label={grp.type.name}>
            <div className="cgh" style={{ background: GRAD[i % 3] }}>
              <div className="badge">
                <StoredImage image={grp.type.logo} alt={`โลโก้ ${grp.type.name}`} fallback={<span aria-hidden="true">{abbr(grp.type.provider || grp.type.name)}</span>} />
              </div>
              <div><h3>{grp.type.name}</h3><span className="tmo-meta2">{grp.type.provider}</span></div>
              <span className="n" aria-label={`${grp.holders.length} คน`}>{grp.holders.length}<small>คน</small></span>
            </div>
            <div className="holders">
              {grp.holders.map((h) => <Holder key={h.id} h={h} canEdit={canEdit} onOpen={(holder, el) => setOpen({ h: holder, el })} />)}
            </div>
          </section>
        ))}
      </div>
      {open && <Lightbox proof={open.h.proof} holder={open.h.holder} onClose={close} />}
    </div>
  )
}
