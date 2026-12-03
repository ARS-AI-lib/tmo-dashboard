import { useState } from 'react'
import { signInWithPopup, signOut } from 'firebase/auth'
import { auth, googleProvider } from './lib/firebase.js'
import { useAuthRole } from './hooks/useAuthRole.js'
import AppNav from './components/AppNav.jsx'
import { ReportProvider } from './report/ReportContext.jsx'
import ReportBar from './report/ReportBar.jsx'

const IGNORED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']
const DENIED_MSG = {
  domain: 'ใช้อีเมล @arise.tech หรือ @infinitaskt.com เท่านั้น',
  unverified: 'กรุณายืนยันอีเมลก่อน',
}

function Login({ denied }) {
  const [err, setErr] = useState(null)
  const signIn = async () => {
    setErr(null)
    try {
      await signInWithPopup(auth, googleProvider)
    } catch (e) {
      if (!IGNORED.includes(e?.code)) setErr('เข้าสู่ระบบไม่สำเร็จ กรุณาลองอีกครั้ง')
    }
  }
  const msg = err || DENIED_MSG[denied]
  return (
    <div className="tmo-center">
      <h1>TMO Performance Dashboard</h1>
      <p>เข้าสู่ระบบด้วยบัญชีองค์กร</p>
      <button className="tmo-btn" onClick={signIn}>
        Sign in with Google
      </button>
      {msg && <p role="alert">{msg}</p>}
    </div>
  )
}

function NoAccess({ email, error }) {
  return (
    <div className="tmo-center">
      <h1>ไม่มีสิทธิ์</h1>
      <p>ติดต่อทีม TMO{email ? ` (${email})` : ''}</p>
      {error && <p role="alert">โหลดสิทธิ์ไม่สำเร็จ กรุณาลองใหม่</p>}
      <button className="tmo-btn" onClick={() => signOut(auth)}>ออกจากระบบ</button>
    </div>
  )
}

export default function App() {
  const { user, role, loading, denied, error } = useAuthRole()
  if (loading) return <div className="tmo-center"><p>กำลังโหลด</p></div>
  if (!user) return <Login denied={denied} />
  if (!role) return <NoAccess email={user.email} error={error} />
  return (
    <ReportProvider role={role}>
      <AppNav active="aiSdlc" role={role} email={user.email} onSignOut={() => signOut(auth)} />
      <ReportBar />
      <main className="tmo-page" />
    </ReportProvider>
  )
}
