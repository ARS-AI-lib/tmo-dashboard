import { lazy, Suspense, useState } from 'react'
import { signInWithPopup, signInWithEmailAndPassword, signOut } from 'firebase/auth'
import { auth, googleProvider, USING_EMULATOR } from './lib/firebase.js'
import { useAuthRole } from './hooks/useAuthRole.js'
import AppNav from './components/AppNav.jsx'
import { ReportProvider } from './report/ReportContext.jsx'
import ReportBar from './report/ReportBar.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
const ExportModal = lazy(() => import('./export/ExportModal.jsx'))
import { useHashRoute } from './lib/route.js'
import OverviewPage from './pages/OverviewPage.jsx'
import PilotPage from './pages/PilotPage.jsx'
import ContributionPage from './pages/ContributionPage.jsx'
import TrainingPage from './pages/TrainingPage.jsx'
import WolfyPage from './pages/WolfyPage.jsx'
import TmoRoadmapPage from './pages/TmoRoadmapPage.jsx'
import CertificatesPage from './pages/CertificatesPage.jsx'
import ManageLayout from './pages/manage/ManageLayout.jsx'
import './styles/pages.css'

function Page({ route, role }) {
  switch (route.page) {
    case 'aiSdlc': return <OverviewPage />
    case 'pilot': return <PilotPage />
    case 'contribution': return <ContributionPage />
    case 'manage': return <ManageLayout sub={route.sub} role={role} />
    case 'training': return <TrainingPage sub={route.sub} />
    case 'wolfy': return <WolfyPage />
    case 'tmoRoadmap': return <TmoRoadmapPage />
    case 'certificates': return <CertificatesPage />
    default: return null
  }
}

const IGNORED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request']
const DENIED_MSG = {
  domain: 'ใช้อีเมล @arise.tech หรือ @infinitaskt.com เท่านั้น',
  unverified: 'กรุณายืนยันอีเมลก่อน',
}

// Dev-only (emulator): Google popup is unusable against the Auth emulator. Tree-shaken from prod builds.
function DevLogin() {
  const [email, setEmail] = useState('editor@arise.tech')
  const [pw, setPw] = useState('')
  const go = (e) => { e.preventDefault(); signInWithEmailAndPassword(auth, email, pw).catch((x) => console.error(x)) }
  return (
    <form onSubmit={go} style={{ display: 'flex', gap: 8 }}>
      <input aria-label="dev email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <input aria-label="dev password" type="password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <button className="tmo-btn" type="submit">Dev sign in</button>
    </form>
  )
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
      {USING_EMULATOR && <DevLogin />}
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
  return <Shell user={user} role={role} />
}

function Shell({ user, role }) {
  const route = useHashRoute()
  const showBar = route.page !== 'manage'
  const [exporting, setExporting] = useState(false)
  return (
    <ReportProvider role={role}>
      <div className="tmo-shell">
        <AppNav active={route.page} role={role} email={user.email} onSignOut={() => signOut(auth)} />
        <div className="tmo-main-col">
          {showBar && <ReportBar onExport={() => setExporting(true)} />}
          {exporting && (
            <ErrorBoundary onClose={() => setExporting(false)}>
              <Suspense fallback={<div className="tmo-center"><p>กำลังโหลด</p></div>}><ExportModal onClose={() => setExporting(false)} /></Suspense>
            </ErrorBoundary>
          )}
          <main className="tmo-page"><Page route={route} role={role} /></main>
        </div>
      </div>
    </ReportProvider>
  )
}
