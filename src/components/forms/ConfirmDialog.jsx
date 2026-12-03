import { useEffect, useRef, useState } from 'react'

// const { ask, dialog } = useConfirm(); if (await ask({title, text, confirmLabel, danger})) ...; render {dialog}.
export function useConfirm() {
  const ref = useRef(null)
  const [st, setSt] = useState(null)
  const ask = (opts) => new Promise((res) => setSt({ ...opts, res }))
  useEffect(() => { if (st && ref.current && !ref.current.open) ref.current.showModal() }, [st])
  const close = (v) => { ref.current?.close(); st?.res(v); setSt(null) }
  const dialog = st ? (
    <dialog ref={ref} className="tmo-dlg" onCancel={(e) => { e.preventDefault(); close(false) }}>
      <h3>{st.title}</h3>
      {st.text && <p>{st.text}</p>}
      <div className="tmo-dlg-bar">
        <button type="button" className="tmo-mb" onClick={() => close(false)}>ยกเลิก</button>
        <button type="button" className={`tmo-mb ${st.danger ? 'danger' : 'pri'}`} onClick={() => close(true)}>{st.confirmLabel || 'ยืนยัน'}</button>
      </div>
    </dialog>
  ) : null
  return { ask, dialog }
}
