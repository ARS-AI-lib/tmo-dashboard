import { Component } from 'react'

export const LOAD_ERROR_MESSAGE = 'โหลดส่วนนี้ไม่สำเร็จ กรุณารีเฟรชหน้า (หากเพิ่งมีการอัปเดตระบบ ให้โหลดหน้าใหม่)'

// Catches render/lazy-chunk errors below it and shows a short Thai message instead of a blank page.
export default class ErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error) { console.error('boundary caught', error) }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="tmo-center" role="alert">
        <p>{this.props.message || LOAD_ERROR_MESSAGE}</p>
        <button className="tmo-btn" onClick={() => this.props.onClose?.()}>ปิด</button>
        <button className="tmo-btn" onClick={() => window.location.reload()}>โหลดหน้าใหม่</button>
      </div>
    )
  }
}
