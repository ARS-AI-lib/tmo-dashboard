import { describe, it, expect } from 'vitest'
import ErrorBoundary, { LOAD_ERROR_MESSAGE } from './ErrorBoundary.jsx'

// No DOM library in this repo: test the boundary's state logic directly.
describe('ErrorBoundary', () => {
  it('flips to the failed state on an error', () => {
    expect(ErrorBoundary.getDerivedStateFromError(new Error('chunk'))).toEqual({ failed: true })
  })
  it('renders children until it fails, then the Thai fallback', () => {
    const b = new ErrorBoundary({ children: 'KIDS' })
    expect(b.render()).toBe('KIDS')
    b.state = { failed: true }
    const out = b.render()
    expect(JSON.stringify(out)).toContain(LOAD_ERROR_MESSAGE)
  })
  it('fallback message mentions reload', () => { expect(LOAD_ERROR_MESSAGE).toMatch(/รีเฟรช|โหลดหน้าใหม่/) })
})
