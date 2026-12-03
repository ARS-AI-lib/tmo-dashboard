import { signInWithPopup, signOut } from 'firebase/auth'
import { auth, googleProvider } from './lib/firebase.js'
import { useAuthRole } from './hooks/useAuthRole.js'
import AppNav from './components/AppNav.jsx'

function Login() {
  return (
    <div className="tmo-center">
      <h1>TMO Performance Dashboard</h1>
      <p>เข้าสู่ระบบด้วยบัญชีองค์กร</p>
      <button className="tmo-btn" onClick={() => signInWithPopup(auth, googleProvider)}>
        Sign in with Google
      </button>
    </div>
  )
}

function NoAccess({ email }) {
  return (
    <div className="tmo-center">
      <h1>ไม่มีสิทธิ์</h1>
      <p>ติดต่อทีม TMO{email ? ` (${email})` : ''}</p>
      <button className="tmo-btn" onClick={() => signOut(auth)}>ออกจากระบบ</button>
    </div>
  )
}

export default function App() {
  const { user, role, loading } = useAuthRole()
  if (loading) return <div className="tmo-center"><p>กำลังโหลด</p></div>
  if (!user) return <Login />
  if (!role) return <NoAccess email={user.email} />
  return (
    <>
      <AppNav active="aiSdlc" role={role} email={user.email} onSignOut={() => signOut(auth)} />
      <main className="tmo-page" />
    </>
  )
}
