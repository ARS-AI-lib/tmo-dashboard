const OK_TYPES = ['image/png', 'image/jpeg', 'image/webp']
const MAX = 10 * 1024 * 1024

export function validateImage(file) {
  if (!file || !OK_TYPES.includes(file.type)) return 'รองรับเฉพาะไฟล์ PNG, JPG, WebP'
  if (file.size > MAX) return 'ไฟล์ต้องไม่เกิน 10 MB'
  return null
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
