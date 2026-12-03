export default function StaleBanner({ onReload }) {
  return (
    <div className="tmo-stale" role="alert">
      <span>ข้อมูลถูกแก้ไขโดยผู้อื่นแล้ว กรุณาโหลดใหม่ก่อนบันทึก</span>
      <button type="button" className="tmo-mb" onClick={onReload}>โหลดข้อมูลล่าสุด</button>
    </div>
  )
}
