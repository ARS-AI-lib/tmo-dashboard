import EmptyState from '../components/EmptyState.jsx'

export default function Placeholder({ title, text = 'เร็วๆ นี้' }) {
  return <div className="tmo-pg"><EmptyState title={title}>{text}</EmptyState></div>
}
