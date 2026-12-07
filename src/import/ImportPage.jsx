import { useMemo, useRef, useState } from 'react'
import { useAuthRole } from '../hooks/useAuthRole.js'
import { useCurrent, saveSection } from '../hooks/useCurrent.js'
import { roleAtLeast } from '../lib/auth.js'
import { parseWorkbook } from './parse.js'
import { downloadTemplate } from './template.js'
import { SECTION_LABEL, SECTION_OF, TEMPLATE_PAGES } from './sheets.js'
import { expectedMap, runImport } from './importRun.js'
import { staleSections, defaultPicked, staleMessage } from './stamp.js'
import { STALE_MESSAGE } from '../lib/concurrency.js'
import '../styles/import.css'

const MAX_ROWS = 30
const SECTION_KEYS = Object.keys(SECTION_LABEL)
const hasChanges = (s) => s.added.length + s.changed.length + s.removed.length > 0
const counts = (s) => [s.added.length && `เพิ่ม ${s.added.length}`, s.changed.length && `แก้ ${s.changed.length}`, s.removed.length && `ลบ ${s.removed.length}`].filter(Boolean).join(' · ')

function Rows({ kind, k, items }) {
  return items.slice(0, MAX_ROWS).map((t, i) => (
    <div key={`${kind}${i}`} className={`tmo-imp-chg ${kind}`}><span className="k">{k}</span><span className="v">{t}</span></div>
  ))
}

// Import flow. page = TEMPLATE_PAGES key -> scoped to that page's sheets (others listed as unused);
// null = every section. onDone(doneSections) after a run that saved at least one section.
export function ImportPanel({ page = null, onDone, onCancel }) {
  const { data, loading, meta } = useCurrent()
  const pg = page ? TEMPLATE_PAGES[page] : null
  const fileRef = useRef(null)
  const [over, setOver] = useState(false)
  const [file, setFile] = useState(null) // {name, size}
  const [buf, setBuf] = useState(null)
  const [picked, setPicked] = useState({})
  const [status, setStatus] = useState(null) // {kind:'busy'|'ok'|'err', text}
  const [readErr, setReadErr] = useState('')
  const parsed = useMemo(() => {
    if (!buf) return { result: null, err: '', expected: {}, stale: {} }
    try {
      // expected timestamps + stale flags are captured with the very data the preview is computed from
      const result = parseWorkbook(buf, data, { page })
      return { result, err: '', expected: expectedMap(SECTION_KEYS, meta), stale: staleSections(result.stamp, meta) }
    } catch (e) {
      console.error('parse failed', e)
      return { result: null, err: 'อ่านไฟล์ไม่สำเร็จ ตรวจสอบว่าเป็นไฟล์ .xlsx', expected: {}, stale: {} }
    }
  }, [buf, data, meta, page])
  const { result, stale } = parsed

  const reset = () => { setFile(null); setBuf(null); setPicked({}); setStatus(null); setReadErr(''); if (fileRef.current) fileRef.current.value = '' }
  const getTemplate = () => downloadTemplate(data, { page, meta }).catch((e) => setReadErr(`สร้าง template ไม่สำเร็จ: ${e.message}`))

  async function handleFile(f) {
    if (!f || loading) return
    setStatus(null); setReadErr('')
    try {
      setBuf(await f.arrayBuffer())
      setFile({ name: f.name, size: f.size })
      setPicked({})
    } catch (e) {
      console.error('read failed', e)
      setFile(null); setBuf(null)
      setReadErr('อ่านไฟล์ไม่สำเร็จ ตรวจสอบว่าเป็นไฟล์ .xlsx')
    }
  }

  const isOn = (k) => picked[k] ?? defaultPicked(k, result.sections, stale)
  const chosen = result ? Object.keys(result.sections).filter((k) => isOn(k) && hasChanges(result.sections[k])) : []
  const busy = status?.kind === 'busy'

  async function doImport() {
    // snapshot what the preview was built from: the live data may re-parse while we save
    const { expected } = parsed
    const sections = result.sections
    const picks = chosen
    setStatus({ kind: 'busy', text: '' })
    try {
      const r = await runImport({
        chosen: picks, sections, expected, save: saveSection,
        onProgress: (sec, i, n) => setStatus({ kind: 'busy', text: `กำลังบันทึก ${SECTION_LABEL[sec]} (${i}/${n})` }),
      })
      const parts = []
      if (r.done.length) parts.push(`นำเข้าสำเร็จ ${r.done.length} section`)
      if (r.stale.length) parts.push(`${r.stale.map((x) => SECTION_LABEL[x]).join(', ')}: ${STALE_MESSAGE} (ยังไม่ได้นำเข้า)`)
      if (r.failed) {
        console.error('import failed', r.failed.error)
        parts.push(`บันทึกไม่สำเร็จที่ ${SECTION_LABEL[r.failed.section]}: ${r.failed.error?.message || r.failed.error}`)
      }
      setStatus({ kind: r.failed || r.stale.length ? 'err' : 'ok', text: parts.join(' · ') })
      setPicked((p) => ({ ...p, ...Object.fromEntries(r.done.map((x) => [x, false])) }))
      if (r.done.length) onDone?.(r.done)
    } catch (e) {
      console.error('import failed', e)
      setStatus({ kind: 'err', text: `บันทึกไม่สำเร็จ: ${e.message || e}` })
    }
  }

  const blockedSections = result?.blocked || []
  const errorsBySection = (s) => result.errors.filter((e) => SECTION_OF[e.sheet] === s)
  const touched = result?.touched || []
  const untouched = SECTION_KEYS.filter((k) => !touched.includes(k))

  return (
    <>
      <input ref={fileRef} type="file" accept=".xlsx" hidden onChange={(e) => handleFile(e.target.files[0])} />
      {!result && (
        <div
          className={`tmo-imp-drop${over ? ' over' : ''}`}
          onDragOver={(e) => { e.preventDefault(); setOver(true) }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); if (!loading) handleFile(e.dataTransfer.files[0]) }}
        >
          <p><b>ลากไฟล์ .xlsx มาวางที่นี่</b></p>
          {pg && <p>อ่านเฉพาะ sheet {pg.sheets.join(', ')}</p>}
          <button type="button" className="tmo-imp-btn" disabled={loading} onClick={() => fileRef.current?.click()}>เลือกไฟล์</button>
          {loading && <p className="tmo-imp-msg">กำลังโหลดข้อมูลปัจจุบัน...</p>}
          {(readErr || parsed.err) && <p className="tmo-imp-msg err">{readErr || parsed.err}</p>}
        </div>
      )}
      {result && (
        <>
          <div className="tmo-imp-panel">
            <div className="tmo-imp-row">
              <div className="tmo-imp-ic" />
              <div className="tmo-imp-file"><b>{file.name}</b><div className="tmo-imp-meta">{(file.size / 1024).toFixed(0)} KB</div></div>
              <div className="tmo-imp-grow" />
              <button type="button" className="tmo-imp-btn link" onClick={reset}>เปลี่ยนไฟล์</button>
            </div>
            <div className="tmo-imp-scope">
              <p><b>จะอัปเดต:</b> {touched.length ? touched.map((k) => SECTION_LABEL[k]).join(', ') : '-'}</p>
              {!pg && <p><b>ไม่แตะ:</b> {untouched.length ? untouched.map((k) => SECTION_LABEL[k]).join(', ') : '-'}</p>}
              {result.ignored.length > 0 && <p><b>ไม่ได้ใช้ในหน้านี้:</b> {result.ignored.join(', ')}</p>}
            </div>
            {result.notices.length > 0 && (
              <div className="tmo-imp-notice" role="alert">
                {result.notices.map((n, i) => <p key={i} className={n.level}>{n.message}</p>)}
                <button type="button" className="tmo-imp-btn" disabled={loading} onClick={getTemplate}>Download Template</button>
              </div>
            )}
            {result.errors.length > 0 && (
              <div className="tmo-imp-issue">
                <b>{blockedSections.map((s) => SECTION_LABEL[s]).join(', ')} จะไม่ถูกนำเข้า</b> เพราะมีข้อผิดพลาด
                <ul>
                  {result.errors.slice(0, 50).map((e, i) => <li key={i}>sheet {e.sheet} แถว {e.row}: {e.message}</li>)}
                  {result.errors.length > 50 && <li>และอีก {result.errors.length - 50} รายการ</li>}
                </ul>
              </div>
            )}
          </div>
          {Object.entries(result.sections).map(([key, s]) => {
            const warns = result.warnings.filter((w) => SECTION_OF[w.sheet] === key)
            return (
              <div key={key} className="tmo-imp-panel">
                <label className={`tmo-imp-head${hasChanges(s) ? '' : ' off'}`}>
                  <input type="checkbox" checked={isOn(key)} disabled={busy || !hasChanges(s)}
                    onChange={(e) => setPicked((p) => ({ ...p, [key]: e.target.checked }))} />
                  <b>{SECTION_LABEL[key]}</b>
                  <span className="tmo-imp-cnt">{hasChanges(s) ? counts(s) : 'ไม่มีการเปลี่ยนแปลง'}</span>
                </label>
                {stale[key] && <div className="tmo-imp-stale" role="alert">{staleMessage(stale[key])}</div>}
                <Rows kind="add" k="+" items={s.added} />
                <Rows kind="mod" k="~" items={s.changed} />
                <Rows kind="del" k={'−'} items={s.removed} />
                {Math.max(s.added.length, s.changed.length, s.removed.length) > MAX_ROWS && <div className="tmo-imp-more">แสดงแต่ละกลุ่มไม่เกิน {MAX_ROWS} รายการ</div>}
                {s.removed.length > 0 && <div className="tmo-imp-warn">รายการที่ถูกลบจะไม่แสดงอีก และรูปของรายการเหล่านั้นจะไม่ถูกผูกกับข้อมูลอีก (ต้องติ๊กเลือกเองก่อนนำเข้า)</div>}
                {warns.map((w, i) => <div key={i} className="tmo-imp-warn">{w.message}</div>)}
              </div>
            )
          })}
          {blockedSections.map((s) => (
            <div key={s} className="tmo-imp-panel">
              <div className="tmo-imp-head off"><input type="checkbox" disabled /><b>{SECTION_LABEL[s]}</b><span className="tmo-imp-cnt">มีข้อผิดพลาด {errorsBySection(s).length} รายการ</span></div>
            </div>
          ))}
          <div className="tmo-imp-actions">
            <span className={`tmo-imp-msg ${status?.kind === 'err' ? 'err' : status?.kind === 'ok' ? 'ok' : ''}`}>{status?.text}</span>
            <div className="tmo-imp-grow" />
            <button type="button" className="tmo-imp-btn" onClick={onCancel || reset} disabled={busy}>{onCancel ? 'ปิด' : 'ยกเลิก'}</button>
            <button type="button" className="tmo-imp-btn pri" disabled={busy || chosen.length === 0} onClick={doImport}>นำเข้า {chosen.length} section</button>
          </div>
        </>
      )}
      {!result && onCancel && <div className="tmo-imp-actions"><div className="tmo-imp-grow" /><button type="button" className="tmo-imp-btn" onClick={onCancel}>ปิด</button></div>}
    </>
  )
}

export default function ImportPage() {
  const { role, loading: roleLoading } = useAuthRole()
  if (roleLoading) return <div className="tmo-page tmo-imp"><p className="tmo-imp-lede">กำลังโหลด...</p></div>
  if (!roleAtLeast(role, 'editor')) {
    return <div className="tmo-page tmo-imp"><h1>Import Excel</h1><p className="tmo-imp-lede">เฉพาะผู้ใช้สิทธิ์ editor ขึ้นไปเท่านั้นที่นำเข้าข้อมูลได้</p></div>
  }
  return (
    <div className="tmo-page tmo-imp">
      <h1>Import Excel</h1>
      <p className="tmo-imp-lede">รับทั้งไฟล์รวมทุกหน้าและไฟล์ของแต่ละหน้า ตรวจรายการที่จะเปลี่ยนก่อนบันทึก เลือกได้ว่าจะนำเข้า section ไหน</p>
      <ImportPanel />
    </div>
  )
}
