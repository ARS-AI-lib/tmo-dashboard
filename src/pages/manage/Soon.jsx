export default function Soon({ title, text = 'เร็วๆ นี้' }) {
  return (
    <div>
      <h1 className="tmo-mh1">{title}</h1>
      <div className="tmo-notice"><p>{text}</p></div>
    </div>
  )
}
