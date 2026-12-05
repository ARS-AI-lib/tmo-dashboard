import { useEffect, useRef, useState } from 'react'
import { useReport } from '../report/ReportContext.jsx'
import { certVM } from '../lib/viewModels8b.js'
import { thaiMonthYear } from '../lib/thaiDate.js'
import { safeHttpUrl } from '../lib/safeUrl.js'
import { gate, diff } from './gate.jsx'
import KpiRow from '../components/KpiRow.jsx'
import Delta from '../components/Delta.jsx'
import StoredImage, { useImageUrl } from '../components/StoredImage.jsx'
import '../styles/pages.css'
import '../styles/training.css'

const initials = (name) => {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (!w.length) return '?'
  return (w.length > 1 ? w[0][0] + w[1][0] : w[0].slice(0, 2)).toUpperCase()
}
const abbr = (s) => String(s || '').split(/\s+/).filter(Boolean).map((x) => x[0]).join('').slice(0, 3).toUpperCase()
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
      <div className={`pic${h.photo?.storagePath ? ' has' : ''}`} style={hasProof ? { background: 'var(--accent-soft)' } : undefined}>
        <StoredImage image={h.photo} alt={`รูป ${h.holder}`} fallback={<span aria-hidden="true">{initials(h.holder)}</span>} />
      </div>
      <div>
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
      {!hasProof && canEdit && <a className="proof none" href="#/manage/certificates">แนบรูป</a>}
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

  const providerKpis = vm.byProvider.slice(0, 2).map((p) => ({
    label: p.provider || 'ไม่ระบุผู้ให้บริการ',
    value: p.count,
    caption: p.typeNames.join(', '),
    delta: provDelta(p.provider),
  }))
  const close = () => { setOpen(null) }

  return (
    <div className="tmo-pg">
      <div className="tmo-eyebrow tmo-eyebrow-en">Certificate</div>
      <h1 className="tmo-h1">AI Certificate</h1>
      <div className="tmo-rule" />
      <p className="tmo-lede">พนักงานที่ได้รับ certificate ด้าน AI{vm.byProvider.length ? ` จาก ${vm.byProvider.map((p) => p.provider).filter(Boolean).join(' และ ')}` : ''}</p>

      <section className="tmo-cert-hero">
        <div>
          <div className="tmo-cert-hero-num">{vm.total}<span className="tmo-cert-hero-unit">คน</span><Delta value={pv ? vm.total - pv.total : null} /></div>
          <div className="tmo-cert-hero-lbl">ผู้ได้รับทั้งหมด</div>
        </div>
        <div className="tmo-cert-hero-side">
          <div className="tmo-cert-hero-lbl">มีหลักฐานแนบ {vm.withProof.have} / {vm.withProof.total}</div>
          {missing ? <span className="tmo-cert-warn">ขาด {missing} คน</span> : <span className="tmo-cert-ok">ครบทุกคน</span>}
        </div>
      </section>

      {providerKpis.length > 0 && <KpiRow items={providerKpis} />}

      <div className="tmo-certs">
        {vm.groups.map((grp, i) => (
          <section key={grp.type.id} className={`tmo-cgrp${grp.holders.length >= 3 ? ' wide' : ''}`}>
            <div className="cgh" style={{ background: GRAD[i % 3] }}>
              <div className="badge">
                <StoredImage image={grp.type.logo} alt={`โลโก้ ${grp.type.name}`} fallback={<span aria-hidden="true">{abbr(grp.type.provider || grp.type.name)}</span>} />
              </div>
              <div><h3>{grp.type.name}</h3><span className="tmo-meta2">{grp.type.provider}</span></div>
              <span className="n">{grp.holders.length}</span>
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
