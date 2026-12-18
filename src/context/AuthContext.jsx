import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [yukleniyor, setYukleniyor] = useState(true)
  const [profileYukleniyor, setProfileYukleniyor] = useState(true)
  const aktifUserIdRef = useRef(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const userId = data.session?.user?.id ?? null
      aktifUserIdRef.current = userId
      if (userId) {
        setProfileYukleniyor(true)
      } else {
        setProfileYukleniyor(false)
      }
      setSession(data.session)
      setYukleniyor(false)
    })

    const { data: dinleyici } = supabase.auth.onAuthStateChange((_event, yeniSession) => {
      const yeniUserId = yeniSession?.user?.id ?? null
      if (yeniUserId && aktifUserIdRef.current !== yeniUserId) {
        setProfileYukleniyor(true)
      }
      aktifUserIdRef.current = yeniUserId
      setSession(yeniSession)
      if (!yeniSession) {
        setProfile(null)
        setProfileYukleniyor(false)
      }
    })

    return () => dinleyici.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (yukleniyor) return
    if (!session) {
      setProfile(null)
      setProfileYukleniyor(false)
      return
    }
    let iptal = false
    setProfileYukleniyor(true)
    supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
      .then(
        ({ data }) => {
          if (!iptal) {
            setProfile(data)
            setProfileYukleniyor(false)
          }
        },
        () => {
          if (!iptal) setProfileYukleniyor(false)
        }
      )
    return () => {
      iptal = true
    }
  }, [yukleniyor, session?.user?.id])

  const cikisYap = () => supabase.auth.signOut()

  return (
    <AuthContext.Provider value={{ session, profile, yukleniyor, profileYukleniyor, cikisYap }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
