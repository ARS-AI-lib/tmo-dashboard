import { initializeApp } from 'firebase/app'
import { getAuth, GoogleAuthProvider, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'
import { getFunctions, connectFunctionsEmulator } from 'firebase/functions'
import { getStorage, connectStorageEmulator } from 'firebase/storage'

// Config comes from VITE_FIREBASE_* (see .env.example). No secrets in git.
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'wolfy-481609.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'wolfy-481609',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'wolfy-tmo-assets',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

export const FUNCTIONS_REGION = 'asia-southeast1'
export const FIRESTORE_DB_ID = import.meta.env.VITE_FIRESTORE_DB_ID || 'tmo-dashboard'

export const app = initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const googleProvider = new GoogleAuthProvider()
// Named (non-default) database: must pass the id explicitly.
export const db = getFirestore(app, FIRESTORE_DB_ID)
export const storage = getStorage(app, 'gs://wolfy-tmo-assets')
export const functions = getFunctions(app, FUNCTIONS_REGION)

export const USING_EMULATOR = import.meta.env.DEV && import.meta.env.VITE_USE_EMULATOR === '1'
if (USING_EMULATOR) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectFunctionsEmulator(functions, '127.0.0.1', 5001)
  connectStorageEmulator(storage, '127.0.0.1', 9199)
}
