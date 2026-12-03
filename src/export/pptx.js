// PPTX export: pure deck builder (pptxgenjs is loaded lazily so it stays out of the main bundle).
import { certVM, trainingVM } from '../lib/viewModels8b.js'
import { overviewSlide } from './slides/overview.js'
import { pilotSlide } from './slides/pilot.js'
import { trainingAllSlide, trainingOverviewSlide, trainingScheduleSlides } from './slides/training.js'
import { wolfySlide } from './slides/wolfy.js'
import { roadmapSlide } from './slides/roadmap.js'
import { certificatesSlides, packCertificates } from './slides/certificates.js'

export const SLIDE_IDS = ['overview', 'pilot', 'training-all', 'training-overview', 'training-schedule', 'wolfy', 'roadmap', 'certificates']
export const SLIDE_LABEL = {
  overview: 'AI - SDLC ภาพรวม', pilot: 'Pilot ตามทีม', 'training-all': 'Training ทุก program',
  'training-overview': 'Training ภาพรวม program', 'training-schedule': 'Training ตารางเรียน',
  wolfy: 'Wolfy Roadmap', roadmap: 'TMO Roadmap', certificates: 'AI Certificate',
}
const TRAINING_PER_PROGRAM = new Set(['training-overview', 'training-schedule'])

export const sortedPrograms = (view) => [...(view?.training?.programs || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

// Programs to export: the ids given (in program order) or the first program by default.
export function selectPrograms(view, programIds) {
  const all = sortedPrograms(view)
  if (programIds?.length) return all.filter((p) => programIds.includes(p.id))
  return all.slice(0, 1)
}

// {ok:true} or {ok:false, reason} for a slide id given the report view.
export function slideAvailability(view, id) {
  if (!view) return { ok: false, reason: 'ไม่มีข้อมูลในงวดนี้' }
  switch (id) {
    case 'overview': return view.aiSdlc ? { ok: true } : { ok: false, reason: 'ไม่มีข้อมูล AI-SDLC' }
    case 'pilot': return view.pilot?.teams?.length ? { ok: true } : { ok: false, reason: 'ไม่มีข้อมูล Pilot' }
    case 'training-all':
    case 'training-overview':
    case 'training-schedule': return view.training?.programs?.length ? { ok: true } : { ok: false, reason: 'ไม่มีข้อมูล Training' }
    case 'wolfy': return view.wolfy?.features?.length || view.wolfy?.currentVersion ? { ok: true } : { ok: false, reason: 'ไม่มีข้อมูล Wolfy Roadmap' }
    case 'roadmap': return view.tmoRoadmap?.image?.storagePath ? { ok: true } : { ok: false, reason: 'ยังไม่มีรูป roadmap' }
    case 'certificates': return view.certificates?.holders?.length && certVM(view.certificates).groups.length ? { ok: true } : { ok: false, reason: 'ไม่มีข้อมูล Certificate' }
    default: return { ok: false, reason: 'ไม่รู้จักสไลด์' }
  }
}

// Storage paths needed by the selected slides only.
export function collectImagePaths(view, slides = SLIDE_IDS, programIds) {
  const out = new Set()
  const add = (img) => { if (img?.storagePath) out.add(img.storagePath) }
  if (!view) return []
  if (slides.includes('roadmap')) add(view.tmoRoadmap?.image)
  if (slides.includes('training-overview')) {
    for (const p of selectPrograms(view, programIds)) {
      add(p.cover)
      const j = trainingVM(p, view.training?.globalHolidays).journey.slice(0, 8)
      if (j.length <= 4) j.forEach((x) => add(x.image)) // step images are only drawn on a single row of boxes
    }
  }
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

// Builds the deck. images = {[storagePath]: dataUrl}. Returns {pptx, skipped:[{id,reason}]}.
export async function buildDeck({ view, prev = null, title = '', slides = SLIDE_IDS, images = {}, programIds, cmpLabel = null, PptxGenJS } = {}) {
  const Ctor = PptxGenJS || (await import('pptxgenjs')).default
  const pptx = new Ctor()
  pptx.layout = 'LAYOUT_WIDE'
  pptx.title = `TMO Performance Dashboard ${title}`.trim()
  pptx.author = 'TMO'
  const skipped = []
  const footer = `TMO Performance Dashboard · ${title}`
  const ctx = { view, prev, title, cmpLabel, images, footer }
  const skip = (id, reason) => skipped.push({ id, reason })
  const programs = selectPrograms(view, programIds)

  for (const id of slides) {
    if (!SLIDE_IDS.includes(id)) continue
    const av = slideAvailability(view, id)
    if (!av.ok) { skip(id, av.reason); continue }
    if (id === 'overview') overviewSlide(pptx, ctx)
    else if (id === 'pilot') pilotSlide(pptx, ctx)
    else if (id === 'training-all') trainingAllSlide(pptx, ctx)
    else if (TRAINING_PER_PROGRAM.has(id)) {
      if (!programs.length) { skip(id, 'ไม่ได้เลือก program'); continue }
      for (const program of programs) {
        const prevProgram = (prev?.training?.programs || []).find((p) => p.id === program.id) || null
        const pctx = { ...ctx, program, prevProgram, globalHolidays: view.training.globalHolidays }
        if (id === 'training-overview') trainingOverviewSlide(pptx, pctx)
        else if (!trainingScheduleSlides(pptx, pctx).length) skip(id, `${program.name}: ยังไม่มีตารางเรียน`)
      }
    } else if (id === 'wolfy') wolfySlide(pptx, ctx)
    else if (id === 'roadmap') {
      if (!images[view.tmoRoadmap.image.storagePath]) { skip(id, 'โหลดรูป roadmap ไม่สำเร็จ'); continue }
      roadmapSlide(pptx, ctx)
    } else if (id === 'certificates') certificatesSlides(pptx, ctx)
  }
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

// Full export: load images -> build -> download. onStatus('images'|'build'|'done').
export async function exportDeck({ view, prev, title, slides = SLIDE_IDS, programIds, cmpLabel, onStatus, now = new Date(), loader = loadImages } = {}) {
  onStatus?.('images')
  const { images, failed } = await loader(collectImagePaths(view, slides, programIds))
  onStatus?.('build')
  const { pptx, skipped } = await buildDeck({ view, prev, title, slides, images, programIds, cmpLabel })
  const fileName = exportFileName(title, now)
  await pptx.writeFile({ fileName })
  onStatus?.('done')
  return { fileName, failed, skipped }
}

// Number of slides the selection will produce (mirrors buildDeck without rendering).
export function countSlides(view, slides = SLIDE_IDS, programIds) {
  const programs = selectPrograms(view, programIds)
  let n = 0
  for (const id of slides) {
    if (!slideAvailability(view, id).ok) continue
    if (id === 'training-overview') n += programs.length
    else if (id === 'training-schedule') n += programs.reduce((a, p) => a + trainingVM(p, view.training.globalHolidays).pages.length, 0)
    else if (id === 'certificates') n += packCertificates(certVM(view.certificates).groups).length
    else n += 1
  }
  return n
}
