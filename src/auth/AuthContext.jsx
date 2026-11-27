import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { getIdTokenResult, onAuthStateChanged, reload } from 'firebase/auth'
import { doc, getDoc } from 'firebase/firestore'
import { auth, db, firebaseConfigured } from '../firebase.js'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(firebaseConfigured)
  const [profileError, setProfileError] = useState(null)

  useEffect(() => {
    if (!auth || !db) return undefined

    let active = true
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setLoading(true)
      setProfileError(null)
      setUser(nextUser)

      if (!nextUser) {
        setProfile(null)
        setIsAdmin(false)
        setLoading(false)
        return
      }

      try {
        const [token, profileSnapshot] = await Promise.all([
          getIdTokenResult(nextUser),
          getDoc(doc(db, 'users', nextUser.uid)),
        ])
        if (!active) return
        setIsAdmin(token.claims.role === 'admin')
        setProfile(profileSnapshot.exists() ? profileSnapshot.data() : null)
      } catch (error) {
        if (!active) return
        setProfileError(error)
        setProfile(null)
        setIsAdmin(false)
      } finally {
        if (active) setLoading(false)
      }
    })

    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  const refreshSession = useCallback(async () => {
    if (!auth?.currentUser) return false
    const currentUser = auth.currentUser
    setLoading(true)
    try {
      await reload(currentUser)
      const [token, profileSnapshot] = await Promise.all([
        getIdTokenResult(currentUser, true),
        getDoc(doc(db, 'users', currentUser.uid)),
      ])
      setUser(currentUser)
      setIsAdmin(token.claims.role === 'admin')
      setProfile(profileSnapshot.exists() ? profileSnapshot.data() : null)
      setProfileError(null)
      return currentUser.emailVerified
    } catch (error) {
      setProfileError(error)
      throw error
    } finally {
      setLoading(false)
    }
  }, [])

  const value = useMemo(() => ({
    user,
    profile,
    isAdmin,
    loading,
    profileError,
    configured: firebaseConfigured,
    refreshSession,
  }), [user, profile, isAdmin, loading, profileError, refreshSession])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// Kept with the provider to ensure consumers share this context instance.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
