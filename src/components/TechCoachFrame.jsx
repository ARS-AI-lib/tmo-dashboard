import { TECH_COACH_URL } from '../lib/techCoach.js'
import '../styles/techcoach.css'

// The Tech coach learning plan lives on an external page. Only its content is shown: the page's own header is
// cropped off by shifting the frame up inside an overflow-hidden wrapper (cross-origin, so no way to restyle it).
export default function TechCoachFrame() {
  return (
    <div className="tmo-tcf" role="region" aria-label="แผนอบรม Tech coach (AI for Business)">
      <iframe className="tmo-tcf-frame" src={TECH_COACH_URL} title="แผนอบรม AI for Business" loading="lazy" referrerPolicy="no-referrer" />
    </div>
  )
}
