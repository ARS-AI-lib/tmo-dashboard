// Pure auth helpers. Domain list must match firestore.rules and functions.
export const ALLOWED_EMAIL_DOMAINS = ['arise.tech', 'infinitaskt.com']
export const ROLES = ['viewer', 'editor', 'admin']

export function isAllowedEmail(email) {
  if (!email) return false
  const domain = email.split('@')[1]?.toLowerCase()
  return ALLOWED_EMAIL_DOMAINS.includes(domain)
}

// Allowed domain AND verified email (same standard as rules + functions).
export function isAllowedUser(user) {
  return !!user && user.emailVerified === true && isAllowedEmail(user.email)
}

export function roleAtLeast(role, min) {
  const have = ROLES.indexOf(role)
  const need = ROLES.indexOf(min)
  return have >= 0 && need >= 0 && have >= need
}

// Why a signed-in user is rejected by the client gate (null = allowed/no user).
export function deniedReason(user) {
  if (!user) return null
  if (!isAllowedEmail(user.email)) return 'domain'
  if (user.emailVerified !== true) return 'unverified'
  return null
}
