// PPTX export: pure deck builder (pptxgenjs is loaded lazily so it stays out of the main bundle).
// Design: docs/mockups/pptx-v2-mockup.html (10 slides for a full export).
import { certVM } from '../lib/viewModels8b.js'
import { bangkokDate } from '../import/stamp.js'
import { thaiShortBE } from '../lib/thaiDate.js'
import { coverSlide } from './slides/cover.js'
import { contentsSlide } from './slides/contents.js'
import { overviewSlide } from './slides/overview.js'
import { pilotSlide } from './slides/pilot.js'
import { contributionPageCount, contributionSlides, hasContribution } from './slides/contribution.js'
import { coachSlideCount, hasOverviewSlide, overallSlideCount, trainingAgileCoachSlides, trainingOverallSlides } from './slides/training.js'
import { techCaptureCount, techCoachSlides } from './slides/techCoach.js'
import { wolfyPageCount, wolfySlides } from './slides/wolfy.js'
import { roadmapSlide } from './slides/roadmap.js'
import { certificatesSlides, packCertificates } from './slides/certificates.js'
import { programsOfCoach } from '../lib/coach.js'
import { numberSlides } from './theme.js'

export const SLIDE_IDS = ['cover', 'contents', 'overview', 'pilot', 'contribution', 'training-overall', 'training-agile', 'training-tech', 'wolfy', 'roadmap', 'certificates']
export const SLIDE_LABEL = {
  cover: 'หน้าปก', contents: 'สารบัญ',
  overview: 'AI - SDLC ภาพรวม', pilot: 'AI Package', contribution: 'Contribution',
  'training-overall': 'Training · ภาพรวม', 'training-agile': 'Training · Agile coach', 'training-tech': 'Training · Tech coach',
  wolfy: 'Wolfy Roadmap', roadmap: 'TMO Roadmap', certificates: 'AI Certificate',
}

export const sortedPrograms = (view) => [...(view?.training?.programs || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

// {ok:true} or {ok:false, reason} for a slide id given the report view.
export function slideAvailability(view, id) {
  if (!view) return { ok: false, reason: 'ไม่มีข้อมูลในงวดนี้' }
  switch (id) {
    case 'cover':
    case 'contents': return { ok: true }
    case 'overview': return view.aiSdlc ? { ok: true } : { ok: false, reason: 'ไม่มีข้อมูล AI-SDLC' }
    case 'contribution': return hasContribution(view.contribution) ? { ok: true } : { ok: false, reason: 'ไม่มีข้อมูล Contribution' }
    case 'pilot': return view.pilot?.teams?.length ? { ok: true } : { ok: false, reason: 'ไม่มีข้อมูล Pilot' }
    case 'training-overall': return view.training?.programs?.length ? { ok: true } : { ok: false, reason: 'ไม่มีข้อมูล Training' }
    case 'training-agile': return programsOfCoach(view.training?.programs, 'agile').length ? { ok: true } : { ok: false, reason: 'ไม่มี program ของ Agile coach' }
    case 'training-tech': return { ok: true } // the external learning-plan page is the source; captured at export time
    case 'wolfy': return view.wolfy?.features?.length || view.wolfy?.currentVersion ? { ok: true } : { ok: false, reason: 'ไม่มีข้อมูล Wolfy Roadmap' }
    case 'roadmap': return view.tmoRoadmap?.image?.storagePath ? { ok: true } : { ok: false, reason: 'ยังไม่มีรูป roadmap' }
    case 'certificates': return view.certificates?.holders?.length && certVM(view.certificates).groups.length ? { ok: true } : { ok: false, reason: 'ไม่มีข้อมูล Certificate' }
    default: return { ok: false, reason: 'ไม่รู้จักสไลด์' }
  }
}

// Storage paths needed by the selected slides only (journey step pictures are no longer drawn: the design uses numbered steps).
export function collectImagePaths(view, slides = SLIDE_IDS) {
  const out = new Set()
  const add = (img) => { if (img?.storagePath) out.add(img.storagePath) }
  if (!view) return []
  if (slides.includes('roadmap')) add(view.tmoRoadmap?.image)
  if (slides.includes('training-agile')) for (const p of programsOfCoach(sortedPrograms(view), 'agile')) if (hasOverviewSlide(p)) add(p.cover)
  if (slides.includes('certificates')) {
    for (const g of certVM(view.certificates).groups) { add(g.type.logo); g.holders.forEach((h) => add(h.photo)) }
  }
  return [...out]
}

const NAME_BAD = /[\\/:*?"<>|\u0000-\u001f]/g
export function slugLabel(title) {
  return String(title ?? '').replace(NAME_BAD, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^[-.]+|[-.]+$/g, '').slice(0, 60)
}
export function exportFileName(title, now = new Date()) {
  // local Asia/Bangkok calendar date (en-CA formats as YYYY-MM-DD)
  const d = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
  const slug = slugLabel(title)
  return `TMO-Dashboard-${slug ? `${slug}-` : ''}${d}.pptx`
}

// How many slides each requested id produces, in order: [{id, count, reason?}] (count 0 = skipped, reason says why).
// images (optional): the loaded image map; with it a roadmap whose picture did not load counts 0.
// techCapture (optional): the result of tmoCaptureTechCoach; without it training-tech counts 0.
export function planSlides(view, slides = SLIDE_IDS, images, techCapture) {
  const plan = []
  for (const id of slides) {
    if (!SLIDE_IDS.includes(id)) continue
    const av = slideAvailability(view, id)
    if (!av.ok) { plan.push({ id, count: 0, reason: av.reason }); continue }
    let count = 1
    if (id === 'contribution') count = contributionPageCount(view.contribution)
    else if (id === 'training-overall') count = overallSlideCount(view.training)
    else if (id === 'training-agile') count = coachSlideCount(view.training, 'agile')
    else if (id === 'training-tech') { count = techCaptureCount(techCapture); if (!count) { plan.push({ id, count: 0, reason: 'ไม่มีภาพแผนอบรม Tech coach' }); continue } }
    else if (id === 'wolfy') count = wolfyPageCount(view.wolfy)
    else if (id === 'certificates') count = packCertificates(certVM(view.certificates).groups).length
    else if (id === 'roadmap' && images && !images[view.tmoRoadmap.image.storagePath]) { plan.push({ id, count: 0, reason: 'โหลดรูป roadmap ไม่สำเร็จ' }); continue }
    if (id === 'contents') { plan.push({ id, count: 1 }); continue }
    if (!count) plan.push({ id, count: 0, reason: 'ยังไม่มีตารางเรียน' })
    else plan.push({ id, count })
  }
  // contents only makes sense when it has something to list
  const listed = plan.filter((x) => x.count > 0 && x.id !== 'cover' && x.id !== 'contents')
  for (const x of plan) if (x.id === 'contents' && !listed.length) { x.count = 0; x.reason = 'ไม่มีหัวข้อให้แสดงในสารบัญ' }
  return plan
}

// '2026-12-14T10:31:00Z' -> '14 ธ.ค. 2569 17:31 น.' (Asia/Bangkok fixed UTC+7, Buddhist year; independent of the machine time zone). null when invalid.
export function thaiDateTimeBE(iso) {
  const t = typeof iso === 'string' || iso instanceof Date ? new Date(iso).getTime() : typeof iso?.seconds === 'number' ? iso.seconds * 1000 : NaN
  if (!Number.isFinite(t)) return null
  const b = new Date(t + 7 * 3600 * 1000)
  const pad = (n) => String(n).padStart(2, '0')
  return `${thaiShortBE(`${b.getUTCFullYear()}-${pad(b.getUTCMonth() + 1)}-${pad(b.getUTCDate())}`)} ${pad(b.getUTCHours())}:${pad(b.getUTCMinutes())} น.`
}

const asOfDate = (asOf, now) => (typeof asOf === 'string' && /^\d{4}-\d{2}-\d{2}/.test(asOf) ? asOf.slice(0, 10) : bangkokDate(asOf instanceof Date ? asOf : now))

// Builds the deck. images = {[storagePath]: dataUrl}. asOf = data date (Date or 'yyyy-mm-dd', default today in Bangkok).
// Returns {pptx, skipped:[{id,reason}]}.
export async function buildDeck({ view, prev = null, title = '', slides = SLIDE_IDS, images = {}, cmpLabel = null, asOf, now = new Date(), techCapture = null, PptxGenJS } = {}) {
  const Ctor = PptxGenJS || (await import('pptxgenjs')).default
  const pptx = new Ctor()
  pptx.layout = 'LAYOUT_WIDE'
  pptx.title = `TMO Performance Report ${title}`.trim()
  pptx.author = 'TMO'
  const skipped = []
  const asOfText = thaiShortBE(asOfDate(asOf, now))
  const footer = `TMO Performance Report · ข้อมูล ณ ${asOfText}`
  const aiStamp = thaiDateTimeBE(view?.aiSdlc?.asOf)
  const aiSdlcFooter = aiStamp ? `TMO Performance Report · ข้อมูล AI Library ณ ${aiStamp}` : undefined
  const techStamp = thaiDateTimeBE(techCapture?.capturedAt)
  const techFooter = `ภาพจากแผนอบรม AI for Business${techStamp ? ` ณ ${techStamp}` : ''}`
  const ctx = { view, prev, title, cmpLabel, images, footer, aiSdlcFooter, techCapture, techFooter, asOfText, now, pages: [] }
  const skip = (id, reason) => skipped.push({ id, reason })
  const plan = planSlides(view, slides, images, techCapture)
  const listed = plan.filter((x) => x.count > 0 && x.id !== 'cover' && x.id !== 'contents').map((x) => x.id)

  for (const { id, count, reason } of plan) {
    if (!count) { skip(id, reason); continue }
    if (id === 'cover') coverSlide(pptx, ctx)
    else if (id === 'contents') contentsSlide(pptx, ctx, listed)
    else if (id === 'overview') overviewSlide(pptx, ctx)
    else if (id === 'pilot') pilotSlide(pptx, ctx)
    else if (id === 'contribution') contributionSlides(pptx, ctx)
    else if (id === 'training-overall') trainingOverallSlides(pptx, ctx)
    else if (id === 'training-agile') trainingAgileCoachSlides(pptx, ctx)
    else if (id === 'training-tech') techCoachSlides(pptx, ctx)
    else if (id === 'wolfy') wolfySlides(pptx, ctx)
    else if (id === 'roadmap') roadmapSlide(pptx, ctx)
    else if (id === 'certificates') certificatesSlides(pptx, ctx)
  }
  numberSlides(pptx, ctx)
  return { pptx, skipped }
}

// ---- images ----
export async function defaultGetUrl(path) {
  const { getImageUrl } = await import('../lib/images.js')
  return getImageUrl(path)
}

function bufferToBase64(buf) {
  const bytes = new Uint8Array(buf)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}
export async function blobToDataUrl(blob) {
  const type = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/png'
  return `data:${type};base64,${bufferToBase64(await blob.arrayBuffer())}`
}

// Never throws: failures are reported in `failed` and the slides render without those images.
export async function loadImages(paths, { getUrl = defaultGetUrl, fetchFn = (u) => fetch(u), concurrency = 4, onProgress } = {}) {
  const list = [...new Set(paths)]
  const images = {}
  const failed = []
  let next = 0, done = 0
  const worker = async () => {
    while (next < list.length) {
      const path = list[next++]
      try {
        const url = await getUrl(path)
        const res = await fetchFn(url)
        if (res.ok === false) throw new Error(`HTTP ${res.status}`)
        images[path] = await blobToDataUrl(await res.blob())
      } catch (e) {
        failed.push({ path, error: e?.message || String(e) })
      }
      onProgress?.(++done, list.length)
    }
  }
  await Promise.all(Array.from({ length: Math.min(Math.max(1, concurrency), list.length) }, worker))
  return { images, failed }
}

export async function defaultFetchTechCapture() {
  const [{ httpsCallable }, { functions }] = await Promise.all([import('firebase/functions'), import('../lib/firebase.js')])
  const r = await httpsCallable(functions, 'tmoCaptureTechCoach', { timeout: 150000 })()
  return r.data
}

export async function defaultFetchAiSdlc() {
  const [{ httpsCallable }, { functions }] = await Promise.all([import('firebase/functions'), import('../lib/firebase.js')])
  const r = await httpsCallable(functions, 'tmoAiSdlcSummary')()
  return r.data
}

const PPTX_MIME = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
// Browser download of the finished file (temporary <a download>, object URL revoked afterwards).
export async function downloadBytes(bytes, fileName) {
  const url = URL.createObjectURL(new Blob([bytes], { type: PPTX_MIME }))
  try {
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    document.body.appendChild(a)
    a.click()
    a.remove()
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10000)
  }
}

// Full export: load images -> build -> embed Google Sans -> download. onStatus('images'|'build'|'done').
// embed / writer are injectable for tests. If embedding fails the plain deck is still saved (fontEmbedded:false).
export async function exportDeck({ view: inView, prev, title, slides = SLIDE_IDS, cmpLabel, asOf, onStatus, now = new Date(), loader = loadImages, embed, writer = downloadBytes, live = false, fetchAiSdlc = defaultFetchAiSdlc, fetchTechCapture = defaultFetchTechCapture } = {}) {
  // live report: the AI-SDLC numbers come straight from AI Library, so fetch them fresh right before building (never mutate the input view)
  let view = inView
  let aiSdlcStale = false
  if (live && inView && slides.includes('overview')) {
    onStatus?.('aiSdlc')
    try {
      const fresh = await fetchAiSdlc()
      if (!fresh || typeof fresh !== 'object') throw new Error('empty AI-SDLC result')
      view = { ...inView, aiSdlc: fresh }
    } catch (e) {
      console.error('fresh AI-SDLC fetch failed', e)
      aiSdlcStale = true
    }
  }
  // Tech coach: screenshots of the external learning-plan page, taken server-side now (can take ~20s); on failure the deck is built without them
  let techCapture = null
  let techCaptureFailed = false
  if (slides.includes('training-tech')) {
    onStatus?.('techCapture')
    try {
      techCapture = await fetchTechCapture()
      if (!techCaptureCount(techCapture)) throw new Error('empty Tech coach capture')
    } catch (e) {
      console.error('Tech coach capture failed', e)
      techCapture = null
      techCaptureFailed = true
    }
  }
  onStatus?.('images')
  const { images, failed } = await loader(collectImagePaths(view, slides))
  onStatus?.('build')
  const { pptx, skipped } = await buildDeck({ view, prev, title, slides, images, cmpLabel, asOf, now, techCapture })
  const fileName = exportFileName(title, now)
  let data = await pptx.write({ outputType: 'uint8array' })
  let fontEmbedded = false
  try {
    const doEmbed = embed || (await import('./embedFonts.js')).embedFonts
    data = await doEmbed(data)
    fontEmbedded = true
  } catch (e) {
    console.error('font embedding failed', e)
  }
  await writer(data, fileName)
  onStatus?.('done')
  return { fileName, failed, skipped, fontEmbedded, aiSdlcStale, techCaptureFailed }
}

// Number of slides the selection will produce (mirrors buildDeck without rendering). images: see planSlides.
export function countSlides(view, slides = SLIDE_IDS, images, techCapture) {
  return planSlides(view, slides, images, techCapture).reduce((a, x) => a + x.count, 0)
}
