// ตัวเลขหลัก + ตัวเลขรอง (เช่น จำนวน · เปอร์เซ็นต์) คั่นด้วยจุดกลางเล็ก ตัวรองสีจางและเล็กกว่า
// label = ข้อความที่ screen reader อ่าน (ถ้าไม่ส่ง จะอ่านเป็น "main, sub")
export default function NumPair({ main, sub, label, size = 'md', className = '' }) {
  const hasSub = sub != null && sub !== ''
  return (
    <span className={`tmo-np tmo-np-${size}${className ? ` ${className}` : ''}`} role="text" aria-label={label || (hasSub ? `${main}, ${sub}` : String(main))}>
      <span className="tmo-np-main" aria-hidden="true">{main}</span>
      {hasSub && <span className="tmo-np-sep" aria-hidden="true">·</span>}
      {hasSub && <span className="tmo-np-sub" aria-hidden="true">{sub}</span>}
    </span>
  )
}
