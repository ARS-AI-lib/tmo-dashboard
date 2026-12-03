export default function EmptyState({ title, children, action }) {
  return (
    <div className="tmo-empty" role="status">
      <div className="t">{title}</div>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}
