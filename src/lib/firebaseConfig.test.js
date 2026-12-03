import { readFileSync } from 'node:fs'
import { describe, it, expect } from 'vitest'

// Guards the SHARED GCP project: a future edit must not unscope the deploy or drop the headers.
const cfg = JSON.parse(readFileSync(new URL('../../firebase.json', import.meta.url), 'utf8'))
const hdr = (source) => Object.fromEntries((cfg.hosting[0].headers.find((h) => h.source === source)?.headers || []).map((h) => [h.key, h.value]))

describe('firebase.json scoping', () => {
  it('targets only this app', () => {
    expect(cfg.hosting).toHaveLength(1)
    expect(cfg.hosting[0].target).toBe('tmo')
    expect(cfg.firestore).toEqual([{ database: 'tmo-dashboard', rules: 'firestore.rules' }])
    expect(cfg.storage).toEqual([{ target: 'assets', rules: 'storage.rules' }])
    expect(cfg.functions).toHaveLength(1)
    expect(cfg.functions[0].codebase).toBe('tmo')
  })
  it('keeps the SPA rewrite', () => {
    expect(cfg.hosting[0].rewrites).toEqual([{ source: '**', destination: '/index.html' }])
  })
})

describe('firebase.json hosting headers', () => {
  it('never caches the html shell, caches hashed assets forever', () => {
    expect(hdr('/index.html')['Cache-Control']).toBe('no-cache')
    expect(hdr('/')['Cache-Control']).toBe('no-cache')
    expect(hdr('/assets/**')['Cache-Control']).toBe('public, max-age=31536000, immutable')
  })
  it('sends security headers on every path', () => {
    expect(hdr('**')).toMatchObject({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'DENY',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    })
  })
  it('does not ship a half-tested CSP', () => {
    expect(JSON.stringify(cfg)).not.toMatch(/Content-Security-Policy/i)
  })
})
