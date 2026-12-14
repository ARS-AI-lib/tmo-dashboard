import { useEffect, useRef, useState } from 'react'
import { getImageUrl, uploadImage, validateImage, uploadErrorText, IMAGE_ACCEPT, IMAGE_RULE_TEXT } from '../lib/images.js'
import '../styles/report.css'

// Editable slots show the upload rules and any error BELOW the picture (never inside the clipped box,
// where a long message used to be hidden in small slots such as the 6rem holder photo).
export default function ImageSlot({ image, path, onChange, editable = false, aspect = '16 / 9', alt = '', className = '' }) {
  const [url, setUrl] = useState(null)
  const [loadErr, setLoadErr] = useState(null)
  const [upErr, setUpErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const input = useRef(null)
  const sp = image?.storagePath

  useEffect(() => {
    let alive = true
    setUrl(null); setLoadErr(null)
    if (sp) {
      getImageUrl(sp).then((u) => alive && setUrl(u)).catch((e) => {
        console.error('image url failed', sp, e)
        if (alive) setLoadErr(`โหลดรูปไม่สำเร็จ · ${uploadErrorText(e)}`)
      })
    }
    return () => { alive = false }
  }, [sp])

  const pick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const v = validateImage(file)
    if (v) return setUpErr(v)
    setUpErr(null); setBusy(true)
    try { onChange?.(await uploadImage(path, file)) }
    catch (ex) { console.error('image upload failed', path, ex); setUpErr(uploadErrorText(ex)) }
    finally { setBusy(false) }
  }

  const err = upErr || loadErr
  const imgEl = sp && url
    ? <img src={url} alt={alt} onError={() => setLoadErr('แสดงรูปไม่สำเร็จ (ไฟล์อาจเสียหรือถูกลบ)')} />
    : <span>{sp ? (loadErr ? 'แสดงรูปไม่ได้' : 'กำลังโหลดรูป') : 'ยังไม่มีรูป'}</span>

  if (!editable) {
    return (
      <div className={`tmo-img ${className}`.trim()} style={{ aspectRatio: aspect }}>
        {imgEl}
        {err && <span role="alert" className="tmo-img-err">{err}</span>}
      </div>
    )
  }
  return (
    <div className="tmo-imgwrap">
      <div className={`tmo-img ${className}`.trim()} style={{ aspectRatio: aspect }}>
        {imgEl}
        <button type="button" className="tmo-img-up" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'กำลังอัปโหลด' : sp ? 'แทนที่รูป' : 'อัปโหลด'}
        </button>
        <input ref={input} type="file" accept={IMAGE_ACCEPT} hidden onChange={pick} />
      </div>
      <span className="tmo-img-rule">{IMAGE_RULE_TEXT}</span>
      {err && <span role="alert" className="tmo-ferr">{err}</span>}
    </div>
  )
}
