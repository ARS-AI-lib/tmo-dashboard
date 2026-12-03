import { HttpsError } from 'firebase-functions/v2/https'

// Keep in sync with firestore.rules signedIn() and agent-library functions/index.js.
const ALLOWED_EMAIL_DOMAINS = ['arise.tech', 'infinitaskt.com']
const ROLE_ORDER = ['viewer', 'editor', 'admin']

export function roleAtLeast(role, min) {
  const r = ROLE_ORDER.indexOf(role)
  const m = ROLE_ORDER.indexOf(min)
  return r >= 0 && m >= 0 && r >= m
}

// `db` = tmo-dashboard Firestore (injected so the guard is testable).
export async function requireRole(request, min, db) {
  const token = request?.auth?.token
  if (!token) throw new HttpsError('unauthenticated', 'Sign-in required.')
  const email = String(token.email || '').toLowerCase()
  const domain = email.split('@')[1]
  if (token.email_verified !== true || !ALLOWED_EMAIL_DOMAINS.includes(domain)) {
    throw new HttpsError('permission-denied', 'Company account required.')
  }
  const snap = await db.collection('users').doc(email).get()
  if (!snap.exists) throw new HttpsError('permission-denied', 'No access.')
  const role = snap.data()?.role
  if (!roleAtLeast(role, min)) throw new HttpsError('permission-denied', 'Insufficient role.')
  return { email, role }
}
