// Change vs the compared report. Renders nothing for null/0.
export default function Delta({ value, unit = '' }) {
  if (value == null || value === 0 || !Number.isFinite(value)) return null
  const up = value > 0
  const n = Math.abs(Math.round(value * 10) / 10)
  return (
    <span className={`tmo-delta ${up ? 'up' : 'dn'}`} aria-label={`${up ? 'เพิ่มขึ้น' : 'ลดลง'} ${n}${unit}`}>
      {up ? '+' : '−'}{n}{unit}
    </span>
  )
}
