import EmptyState from '../components/EmptyState.jsx'

// Shared loading / missing-section handling. Returns an element to render instead of the page, or null.
export function gate({ loading, view, section, isSnapshot, name, emptyText, hasData }) {
  if (loading && !view?.[section]) return <p className="tmo-loading">กำลังโหลด</p>
  if (!view) return <EmptyState title="ยังไม่มี snapshot ในงวดนี้">เลือกงวดอื่นหรือกลับไปที่ล่าสุด</EmptyState>
  if (!view[section] || (hasData && !hasData(view[section]))) {
    return isSnapshot
      ? <EmptyState title={`Snapshot นี้ไม่มีข้อมูล ${name}`}>snapshot ที่บันทึกก่อนเพิ่มส่วนนี้จะไม่มีข้อมูลดังกล่าว</EmptyState>
      : <EmptyState title={`ยังไม่มีข้อมูล ${name}`}>{emptyText}</EmptyState>
  }
  return null
}

export const diff = (a, b) => (typeof a === 'number' && typeof b === 'number' ? a - b : null)
