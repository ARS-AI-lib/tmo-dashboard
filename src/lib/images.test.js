import { describe, it, expect, vi } from 'vitest'
import { validateImage, safeDeleteImage, IMAGE_RULE_TEXT, uploadErrorText } from './images.js'

const P = 'tmo/a.png'
describe('validateImage', () => {
  it('rejects pdf', () => expect(validateImage({ type: 'application/pdf', size: 10 })).toBe('รองรับเฉพาะไฟล์ PNG, JPG, WebP'))
  it('rejects 11MB', () => expect(validateImage({ type: 'image/png', size: 11 * 1024 * 1024 })).toBe('ไฟล์ต้องไม่เกิน 10 MB'))
  it('accepts small png', () => expect(validateImage({ type: 'image/png', size: 1024 })).toBeNull())
})
describe('upload rules text (shown next to every upload control)', () => {
  it('is built from the same limits validateImage enforces', () => {
    expect(IMAGE_RULE_TEXT).toBe('รองรับ PNG, JPG, WebP · ไม่เกิน 10 MB')
  })
  it('turns Firebase Storage errors into Thai with the code kept for support', () => {
    expect(uploadErrorText({ code: 'storage/unauthorized', message: 'x' })).toBe('ไม่มีสิทธิ์อัปโหลด/อ่านรูป (storage/unauthorized)')
    expect(uploadErrorText({ code: 'storage/unknown' })).toBe('อัปโหลดไม่สำเร็จ (storage/unknown)')
    expect(uploadErrorText(new Error('ไฟล์ต้องไม่เกิน 10 MB'))).toBe('ไฟล์ต้องไม่เกิน 10 MB')
  })
})
describe('safeDeleteImage', () => {
  it('refuses when referenced deep (incl. arrays)', async () => {
    const del = vi.fn()
    const snaps = [{ data: { pilot: { teams: [{ shots: [{ storagePath: P }] }] } } }]
    expect(await safeDeleteImage(P, snaps, del)).toBe(false)
    const snaps2 = [{ data: { x: [[P]] } }]
    expect(await safeDeleteImage(P, snaps2, del)).toBe(false)
    expect(del).not.toHaveBeenCalled()
  })
  it('deletes when unreferenced', async () => {
    const del = vi.fn().mockResolvedValue()
    expect(await safeDeleteImage(P, [{ data: { a: 'other' } }], del)).toBe(true)
    expect(del).toHaveBeenCalledWith(P)
  })
  it('not-found counts as success', async () => {
    const del = vi.fn().mockRejectedValue({ code: 'storage/object-not-found' })
    expect(await safeDeleteImage(P, [], del)).toBe(true)
  })
  it('other errors propagate', async () => {
    const del = vi.fn().mockRejectedValue({ code: 'storage/unauthorized' })
    await expect(safeDeleteImage(P, [], del)).rejects.toBeTruthy()
  })
})

import { uniqueStoragePath } from './images.js'
describe('uniqueStoragePath', () => {
  it('inserts id before extension', () => expect(uniqueStoragePath('training/p1/cover.png', 'a1b2c3d4')).toBe('training/p1/cover-a1b2c3d4.png'))
  it('appends when no extension', () => expect(uniqueStoragePath('a/b/cover', 'x1')).toBe('a/b/cover-x1'))
  it('ignores dots in directories', () => expect(uniqueStoragePath('v1.2/cover', 'x1')).toBe('v1.2/cover-x1'))
  it('different ids differ', () => expect(uniqueStoragePath('a/c.png', 'one')).not.toBe(uniqueStoragePath('a/c.png', 'two')))
})

import { withExtension } from './images.js'
describe('withExtension', () => {
  it('adds ext from MIME type only when the stem has none', () => {
    expect(withExtension('roadmap/image', 'image/png')).toBe('roadmap/image.png')
    expect(withExtension('certs/holders/a.b/photo', 'image/jpeg')).toBe('certs/holders/a.b/photo.jpg')
    expect(withExtension('roadmap/image.png', 'image/webp')).toBe('roadmap/image.png')
    expect(withExtension('x/y', 'text/plain')).toBe('x/y')
  })
})
