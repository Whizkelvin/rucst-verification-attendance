import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AuthContext } from './authContext'
import { supabase } from '../lib/supabase'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [profileError, setProfileError] = useState('')
  const activeUserId = useRef(null)

  const loadProfile = useCallback(async (userId) => {
    if (!supabase || !userId) {
      setProfile(null)
      return null
    }

    const { data, error } = await supabase
      .from('users')
      .select('id, surname, other_names, email, role, must_change_password, is_active')
      .eq('id', userId)
      .maybeSingle()

    if (error) {
      setProfileError(error.message)
      setProfile(null)
      return null
    }
    setProfileError('')
    setProfile(data)
    return data
  }, [])

  useEffect(() => {
    if (!supabase) return undefined

    let active = true
    supabase.auth.getSession().then(async ({ data, error }) => {
      if (error) setProfileError(error.message)
      if (!active) return
      setSession(data.session)
      activeUserId.current = data.session?.user.id || null
      if (data.session?.user) await loadProfile(data.session.user.id)
      if (active) setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const nextUserId = nextSession?.user.id || null
      if (nextUserId !== activeUserId.current) setLoading(Boolean(nextSession))
      activeUserId.current = nextUserId
      setSession(nextSession)
      if (!nextSession) {
        setProfile(null)
        setProfileError('')
        setLoading(false)
        return
      }
      queueMicrotask(() => {
        loadProfile(nextSession.user.id).finally(() => setLoading(false))
      })
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [loadProfile])

  const value = useMemo(() => ({
    session,
    profile,
    loading,
    profileError,
    refreshProfile: () => session?.user ? loadProfile(session.user.id) : Promise.resolve(null),
  }), [session, profile, loading, profileError, loadProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
