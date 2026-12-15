import { useEffect, useMemo, useRef, useState } from 'react'
import { useReport } from '../report/ReportContext.jsx'
import { SLIDE_IDS, SLIDE_LABEL, countSlides, exportDeck, slideAvailability } from './pptx.js'
import '../styles/export.css'

const STATUS_TEXT = { aiSdlc: 'กำลังดึงข้อมูล AI Library ล่าสุด…', techCapture: 'กำลังถ่ายภาพแผนอบรม Tech coach…', images: 'กำลังโหลดรูป…', build: 'กำลังสร้างไฟล์…', done: 'เสร็จแล้ว' }

export default function ExportModal({ onClose }) {
  const { view, prev, title, state, snapshots, isSnapshot } = useReport()
  const ref = useRef(null)
  const avail = useMemo(() => Object.fromEntries(SLIDE_IDS.map((id) => [id, slideAvailability(view, id)])), [view])
  const [picked, setPicked] = useState(() => new Set(SLIDE_IDS.filter((id) => avail[id].ok)))
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const cmp = state.compareKey ? snapshots.find((s) => s.id === state.compareKey) : null
  const cmpLabel = cmp?.label ?? null

  useEffect(() => { ref.current?.showModal() }, [])

  const slides = SLIDE_IDS.filter((id) => picked.has(id) && avail[id].ok)
  const total = countSlides(view, slides)
  const busy = status === 'aiSdlc' || status === 'techCapture' || status === 'images' || status === 'build'
  const withTech = slides.includes('training-tech') // its slides come from a capture at export time, so they are not in `total` yet
  const canGo = !busy && (total > 0 || withTech)

  const toggle = (set, setSet, key) => setSet((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n })

  const go = async () => {
    setError(null); setResult(null)
    try {
      const r = await exportDeck({ view, prev, title, slides, cmpLabel, live: !isSnapshot, onStatus: setStatus })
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

      <p className="tmo-exp-sum"><b>{total}</b> สไลด์{withTech ? ' + ภาพแผนอบรม Tech coach' : ''}</p>
      <p className="tmo-exp-note">ไฟล์ฝัง font Google Sans ไว้แล้ว (ใช้ได้ใน PowerPoint บน Windows และ Mac รุ่นใหม่ ส่วน Keynote, Google Slides, LibreOffice จะไม่ใช้ font ที่ฝัง)</p>

      <div role="status" aria-live="polite" className="tmo-exp-st">
        {busy && STATUS_TEXT[status]}
        {status === 'done' && result && `${STATUS_TEXT.done} · ${result.fileName}`}
      </div>
      {error && <p role="alert" className="tmo-exp-err">{error}</p>}
      {result && result.fontEmbedded === false && <p role="alert" className="tmo-exp-warn">ฝัง font ไม่สำเร็จ ไฟล์ยังใช้งานได้แต่ต้องมี Google Sans ในเครื่อง</p>}
      {result?.techCaptureFailed && <p role="alert" className="tmo-exp-warn">ถ่ายภาพแผนอบรม Tech coach ไม่สำเร็จ สไลด์ส่วนนี้จึงไม่อยู่ในไฟล์</p>}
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
