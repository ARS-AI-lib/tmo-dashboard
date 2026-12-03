import StaleBanner from '../../components/forms/StaleBanner.jsx'
import { useConfirm } from '../../components/forms/ConfirmDialog.jsx'

// Shared page chrome for section forms: title, loading, stale banner (reload asks to confirm when dirty).
export default function FormFrame({ title, lede, form, actions, children }) {
  const { ask, dialog } = useConfirm()
  if (!form.ready) return <p className="tmo-loading">กำลังโหลด</p>
  const reload = async () => {
    if (form.dirty && !(await ask({ title: 'โหลดข้อมูลล่าสุด', text: 'การแก้ไขที่ยังไม่ได้บันทึกจะหายไป', confirmLabel: 'โหลดใหม่', danger: true }))) return
    form.reload()
  }
  return (
    <div>
      <div className="tmo-mh">
        <div>
          <h1 className="tmo-mh1">{title}</h1>
          {lede && <p className="tmo-mlede">{lede}</p>}
        </div>
        <div className="tmo-sp" />
        {actions}
      </div>
      {form.stale && <StaleBanner onReload={reload} />}
      {children}
      {dialog}
    </div>
  )
}
