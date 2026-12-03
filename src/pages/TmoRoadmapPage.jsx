import { useReport } from '../report/ReportContext.jsx'
import { gate } from './gate.jsx'
import { thaiShort } from '../lib/thaiDate.js'
import StoredImage from '../components/StoredImage.jsx'
import EmptyState from '../components/EmptyState.jsx'
import '../styles/pages.css'
import '../styles/training.css'

export default function TmoRoadmapPage() {
  const { view, loading, canEdit, isSnapshot } = useReport()
  if (loading && !view?.tmoRoadmap) return <p className="tmo-loading">กำลังโหลด</p>
  if (!view) return <EmptyState title="ยังไม่มี snapshot ในงวดนี้">เลือกงวดอื่นหรือกลับไปที่ล่าสุด</EmptyState>
  const img = view.tmoRoadmap?.image
  if (!img?.storagePath) {
    return (
      <div className="tmo-pg">
        <EmptyState title="ยังไม่มีรูป roadmap" action={canEdit ? <a className="tmo-link" href="#/manage/tmoRoadmap">แก้ไข</a> : null}>
          {isSnapshot ? 'Snapshot นี้ไม่มีรูป roadmap' : 'เมื่ออัปโหลดรูปแล้ว จะแสดงที่นี่'}
        </EmptyState>
      </div>
    )
  }
  const file = img.storagePath.split('/').pop()
  const when = typeof img.uploadedAt === 'string' ? thaiShort(img.uploadedAt.slice(0, 10)) : ''
  const who = img.uploadedBy ? String(img.uploadedBy).split('@')[0] : ''
  return (
    <div className="tmo-pg wide">
      <div className="tmo-rmhead">
        <h1 className="tmo-h1">TMO Roadmap</h1>
        <div className="tmo-sp" />
        {canEdit && <a className="tmo-link" href="#/manage/tmoRoadmap">แก้ไข</a>}
      </div>
      <figure className="tmo-rmfig">
        <StoredImage image={img} alt={img.caption || 'TMO Roadmap'} fallback={<p className="tmo-loading">กำลังโหลดรูป</p>} />
        {img.caption && <figcaption>{img.caption}</figcaption>}
      </figure>
      <div className="tmo-foot">{file}{when ? ` · อัปโหลด ${when}` : ''}{who ? ` โดย ${who}` : ''}</div>
    </div>
  )
}
