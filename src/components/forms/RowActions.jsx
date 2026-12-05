// ปุ่มไอคอนท้ายแถวรายการ: เลื่อนขึ้น / เลื่อนลง / ลบ (ตัวอักษร ↑ ↓ × ไม่ใช่ไอคอนวาดมือ)
// aria-label และ title เป็นข้อความเดียวกัน; subject ใช้ระบุรายการเมื่อมีหลายแถว เช่น 'ขั้น 2'
const VERB = { up: 'เลื่อนขึ้น', down: 'เลื่อนลง', del: 'ลบ' }

function Ib({ kind, subject, glyph, danger, ...rest }) {
  const label = subject ? `${VERB[kind]} ${subject}` : VERB[kind]
  return (
    <button type="button" className={`tmo-ib${danger ? ' danger' : ''}`} aria-label={label} title={label} {...rest}>
      <span aria-hidden="true">{glyph}</span>
    </button>
  )
}

export default function RowActions({ subject, onUp, onDown, onDelete, upDisabled, downDisabled, deleteDisabled, className = '' }) {
  return (
    <div className={`tmo-rowact ${className}`.trim()}>
      {onUp && <Ib kind="up" glyph={'↑'} subject={subject} disabled={upDisabled} onClick={onUp} />}
      {onDown && <Ib kind="down" glyph={'↓'} subject={subject} disabled={downDisabled} onClick={onDown} />}
      {onDelete && <Ib kind="del" glyph={'×'} danger subject={subject} disabled={deleteDisabled} onClick={onDelete} />}
    </div>
  )
}
