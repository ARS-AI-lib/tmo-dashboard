import { useEffect, useRef, useState } from 'react'
import { getImageUrl, uploadImage, validateImage } from '../lib/images.js'
import '../styles/report.css'

export default function ImageSlot({ image, path, onChange, editable = false, aspect = '16 / 9', alt = '', className = '' }) {
  const [url, setUrl] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const input = useRef(null)
  const sp = image?.storagePath

  useEffect(() => {
    let alive = true
    setUrl(null)
    if (sp) getImageUrl(sp).then((u) => alive && setUrl(u)).catch(() => alive && setErr('โหลดรูปไม่สำเร็จ'))
    return () => { alive = false }
  }, [sp])

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const v = validateImage(file)
    if (v) return setErr(v)
    setErr(null); setBusy(true)
    try { onChange?.(await uploadImage(path, file)) }
    catch (ex) { setErr(ex.message || 'อัปโหลดไม่สำเร็จ') }
    finally { setBusy(false) }
  }

  return (
    <div className={`tmo-img ${className}`.trim()} style={{ aspectRatio: aspect }}>
      {sp && url ? <img src={url} alt={alt} /> : <span>{sp ? 'กำลังโหลดรูป' : 'ยังไม่มีรูป'}</span>}
      {editable && (
        <>
          <button type="button" className="tmo-img-up" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? 'กำลังอัปโหลด' : sp ? 'แทนที่รูป' : 'อัปโหลด'}
          </button>
          <input ref={input} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={pick} />
        </>
      )}
      {err && <span role="alert" className="tmo-img-err">{err}</span>}
    </div>
  )
}
