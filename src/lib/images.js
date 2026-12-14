// ONE place for the upload limits (storage.rules enforces the same: image/(png|jpeg|webp), < 10 MB).
export const IMAGE_TYPES = [['image/png', 'PNG'], ['image/jpeg', 'JPG'], ['image/webp', 'WebP']]
export const IMAGE_MAX_MB = 10
const OK_TYPES = IMAGE_TYPES.map(([t]) => t)
const MAX = IMAGE_MAX_MB * 1024 * 1024
const TYPE_NAMES = IMAGE_TYPES.map(([, n]) => n).join(', ')
export const IMAGE_ACCEPT = OK_TYPES.join(',')
export const IMAGE_RULE_TEXT = `รองรับ ${TYPE_NAMES} · ไม่เกิน ${IMAGE_MAX_MB} MB`

export function validateImage(file) {
  if (!file || !OK_TYPES.includes(file.type)) return `รองรับเฉพาะไฟล์ ${TYPE_NAMES}`
  if (file.size > MAX) return `ไฟล์ต้องไม่เกิน ${IMAGE_MAX_MB} MB`
  return null
}

// Thai message for a failed upload / URL lookup; the Firebase code stays visible so a real cause
// (rules, bucket, network) can be reported instead of a silent blank image.
export function uploadErrorText(e) {
  const code = typeof e?.code === 'string' && e.code.startsWith('storage/') ? e.code : null
  if (!code) return e?.message || 'อัปโหลดไม่สำเร็จ'
  if (code === 'storage/unauthorized' || code === 'storage/unauthenticated') return `ไม่มีสิทธิ์อัปโหลด/อ่านรูป (${code})`
  if (code === 'storage/object-not-found') return `ไม่พบไฟล์รูป (${code})`
  return `อัปโหลดไม่สำเร็จ (${code})`
}

// Pure: insert -<id> before the extension of the last path segment (or append if none).
export function uniqueStoragePath(path, id) {
  const slash = path.lastIndexOf('/')
  const dot = path.lastIndexOf('.')
  return dot > slash + 1 ? `${path.slice(0, dot)}-${id}${path.slice(dot)}` : `${path}-${id}`
}

const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }
// Pure: add an extension from the MIME type when the stem has none (certs/holders/x/photo -> photo.png).
export function withExtension(path, type) {
  const slash = path.lastIndexOf('/')
  const dot = path.lastIndexOf('.')
  return dot > slash + 1 || !EXT[type] ? path : `${path}.${EXT[type]}`
}

// `path` is a stem: a unique suffix is added so re-uploads never overwrite objects
// that older snapshots still reference. The returned Image has the ACTUAL storagePath.
export async function uploadImage(path, file) {
  const err = validateImage(file)
  if (err) throw new Error(err)
  const [{ ref, uploadBytes }, { storage, auth }] = await Promise.all([
    import('firebase/storage'),
    import('./firebase.js'),
  ])
  const full = uniqueStoragePath(withExtension(path, file.type), crypto.randomUUID().replace(/-/g, '').slice(0, 8))
  await uploadBytes(ref(storage, full), file, { contentType: file.type })
  return { storagePath: full, uploadedAt: new Date().toISOString(), uploadedBy: auth.currentUser?.email ?? null }
}

export async function getImageUrl(path) {
  const [{ ref, getDownloadURL }, { storage }] = await Promise.all([import('firebase/storage'), import('./firebase.js')])
  return getDownloadURL(ref(storage, path))
}

async function defaultDeleteObject(path) {
  const [{ ref, deleteObject }, { storage }] = await Promise.all([import('firebase/storage'), import('./firebase.js')])
  return deleteObject(ref(storage, path))
}

function references(node, path) {
  if (node == null) return false
  if (typeof node === 'string') return node === path
  if (Array.isArray(node)) return node.some((n) => references(n, path))
  if (typeof node === 'object') {
    if (node.storagePath === path) return true
    return Object.values(node).some((n) => references(n, path))
  }
  return false
}

// deleteFn receives the storage path. Returns false (no delete) if any snapshot references it.
export async function safeDeleteImage(storagePath, snapshots, deleteFn = defaultDeleteObject) {
  if ((snapshots || []).some((s) => references(s?.data, storagePath))) return false
  try {
    await deleteFn(storagePath)
  } catch (e) {
    if (e?.code === 'storage/object-not-found') return true
    throw e
  }
  return true
}
