import { useEffect, useMemo, useRef, useState } from 'react'
import { useReport } from '../report/ReportContext.jsx'
import { SLIDE_IDS, SLIDE_LABEL, countSlides, exportDeck, slideAvailability, techPrograms } from './pptx.js'
import '../styles/export.css'

const STATUS_TEXT = { aiSdlc: 'กำลังดึงข้อมูล AI Library ล่าสุด…', images: 'กำลังโหลดรูป…', build: 'กำลังสร้างไฟล์…', done: 'เสร็จแล้ว' }
const PER_PROGRAM = new Set(['training-overview', 'training-schedule'])

export default function ExportModal({ onClose }) {
  const { view, prev, title, state, snapshots, isSnapshot } = useReport()
  const ref = useRef(null)
  const avail = useMemo(() => Object.fromEntries(SLIDE_IDS.map((id) => [id, slideAvailability(view, id)])), [view])
  const programs = useMemo(() => techPrograms(view), [view])
  const [picked, setPicked] = useState(() => new Set(SLIDE_IDS.filter((id) => avail[id].ok)))
  const [progIds, setProgIds] = useState(() => new Set(programs.slice(0, 1).map((p) => p.id)))
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const cmp = state.compareKey ? snapshots.find((s) => s.id === state.compareKey) : null
  const cmpLabel = cmp?.label ?? null

  useEffect(() => { ref.current?.showModal() }, [])

  const slides = SLIDE_IDS.filter((id) => picked.has(id) && avail[id].ok)
  const programIds = [...progIds]
  const needsPrograms = slides.some((id) => PER_PROGRAM.has(id))
  const total = countSlides(view, slides, programIds)
  const busy = status === 'aiSdlc' || status === 'images' || status === 'build'
  const canGo = !busy && total > 0 && (!needsPrograms || programIds.length > 0)

  const toggle = (set, setSet, key) => setSet((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n })

  const go = async () => {
    setError(null); setResult(null)
    try {
      const r = await exportDeck({ view, prev, title, slides, programIds, cmpLabel, live: !isSnapshot, onStatus: setStatus })
      setResult(r)
    } catch (e) {
      console.error(e)
      setError('สร้างไฟล์ไม่สำเร็จ กรุณาลองอีกครั้ง')
      setStatus('idle')
    }
  }

  return (
    <dialog ref={ref} className="tmo-exp" aria-labelledby="tmo-exp-t" onClose={onClose} onCancel={(e) => { if (busy) e.preventDefault() }}>
      <h2 id="tmo-exp-t">Export PPTX</h2>
      <p className="tmo-exp-ctx">รอบ: {title || '—'}{cmpLabel ? ` · เทียบกับ ${cmpLabel}` : ''}</p>

      <fieldset className="tmo-exp-set" disabled={busy}>
        <legend>สไลด์ที่จะรวมในไฟล์</legend>
        {SLIDE_IDS.map((id) => (
          <label key={id} className={avail[id].ok ? '' : 'off'}>
            <input type="checkbox" checked={picked.has(id) && avail[id].ok} disabled={!avail[id].ok} onChange={() => toggle(picked, setPicked, id)} />
            <span>{SLIDE_LABEL[id]}</span>
            {!avail[id].ok && <small>{avail[id].reason}</small>}
          </label>
        ))}
      </fieldset>

      {programs.length > 0 && needsPrograms && (
        <fieldset className="tmo-exp-set" disabled={busy}>
          <legend>Program ของ Tech coach สำหรับสไลด์ภาพรวมหลักสูตรและตารางเรียน</legend>
          {programs.map((p) => (
            <label key={p.id}>
              <input type="checkbox" checked={progIds.has(p.id)} onChange={() => toggle(progIds, setProgIds, p.id)} />
              <span>{p.name}</span>
            </label>
          ))}
          {programIds.length === 0 && <small className="tmo-exp-warn">เลือกอย่างน้อย 1 program</small>}
        </fieldset>
      )}

      <p className="tmo-exp-sum"><b>{total}</b> สไลด์</p>
      <p className="tmo-exp-note">ไฟล์ฝัง font Google Sans ไว้แล้ว (ใช้ได้ใน PowerPoint บน Windows และ Mac รุ่นใหม่ ส่วน Keynote, Google Slides, LibreOffice จะไม่ใช้ font ที่ฝัง)</p>

      <div role="status" aria-live="polite" className="tmo-exp-st">
        {busy && STATUS_TEXT[status]}
        {status === 'done' && result && `${STATUS_TEXT.done} · ${result.fileName}`}
      </div>
      {error && <p role="alert" className="tmo-exp-err">{error}</p>}
      {result && result.fontEmbedded === false && <p role="alert" className="tmo-exp-warn">ฝัง font ไม่สำเร็จ ไฟล์ยังใช้งานได้แต่ต้องมี Google Sans ในเครื่อง</p>}
      {result?.aiSdlcStale && <p role="alert" className="tmo-exp-warn">ดึงข้อมูล AI Library ล่าสุดไม่สำเร็จ ใช้ข้อมูลที่โหลดไว้ตอนเปิดหน้า</p>}
      {result?.failed?.length > 0 && (
        <div className="tmo-exp-fail">
          <p>โหลดรูปไม่สำเร็จ {result.failed.length} รูป สไลด์ที่เกี่ยวข้องสร้างโดยไม่มีรูปนั้น</p>
          <ul>{result.failed.map((f) => <li key={f.path}>{f.path}</li>)}</ul>
        </div>
      )}
      {result?.skipped?.length > 0 && (
        <div className="tmo-exp-fail">
          <p>ข้ามสไลด์</p>
          <ul>{result.skipped.map((s, i) => <li key={i}>{SLIDE_LABEL[s.id]}: {s.reason}</li>)}</ul>
        </div>
      )}

      <div className="tmo-exp-act">
        <button type="button" className="tmo-b" disabled={busy} onClick={() => ref.current?.close()}>ปิด</button>
        <button type="button" className="tmo-b tmo-pri" disabled={!canGo} onClick={go}>Export</button>
      </div>
    </dialog>
  )
}
