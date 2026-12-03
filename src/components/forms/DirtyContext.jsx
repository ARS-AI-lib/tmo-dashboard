import { createContext, useContext, useEffect } from 'react'

// ManageLayout provides { current: { dirty, discard } }; the active form registers itself.
export const DirtyContext = createContext(null)

export function useRegisterDirty(dirty, discard) {
  const ref = useContext(DirtyContext)
  useEffect(() => {
    if (!ref) return undefined
    ref.current = { dirty, discard }
    return undefined
  })
  useEffect(() => () => { if (ref) ref.current = { dirty: false, discard: null } }, [ref])
}
