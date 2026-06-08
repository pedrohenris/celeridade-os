import { useEffect, useState, useMemo, useCallback, createContext, useContext } from 'react'
import { supabase } from '../lib/supabase'
import { setEmpresaId as cacheEmpresaId } from '../lib/tenant'

// Contexto de autenticação — expõe user, session, profile, role, loading e helpers
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession]   = useState(null)
  const [profile, setProfile]   = useState(null)
  const [loading, setLoading]   = useState(true)

  useEffect(() => {
    // Carrega sessão inicial
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      if (data.session?.user) {
        loadProfile(data.session.user.id)
      } else {
        setLoading(false)
      }
    })

    // Escuta mudanças de auth
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess)
      if (sess?.user) {
        loadProfile(sess.user.id)
      } else {
        setProfile(null)
        setLoading(false)
      }
    })

    return () => sub.subscription.unsubscribe()
  }, [])

  async function loadProfile(userId) {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
    setProfile(data ?? null)
    cacheEmpresaId(data?.empresa_id ?? null)
    setLoading(false)
  }

  const refreshProfile = useCallback(() => {
    if (session?.user) loadProfile(session.user.id)
  }, [session?.user?.id])

  const signIn = useCallback((email, password) =>
    supabase.auth.signInWithPassword({ email, password }), [])

  const signOut = useCallback(() => supabase.auth.signOut(), [])

  const user = session?.user ?? null
  const role         = profile?.role ?? null
  const empresaId    = profile?.empresa_id ?? null
  const isSuperAdmin = !!profile?.super_admin
  const isAdmin      = role === 'admin'
  const isSocio      = role === 'socio'
  const isVendedor   = role === 'vendedor'
  const isDiretora   = role === 'diretora_comercial'
  // Privileged = can see all leads/boards
  const isPrivileged = isAdmin || isSocio || isDiretora

  const value = useMemo(() => ({
    session,
    user,
    profile,
    role,
    empresaId,
    isSuperAdmin,
    isAdmin,
    isSocio,
    isVendedor,
    isDiretora,
    isPrivileged,
    loading,
    signIn,
    signOut,
    refreshProfile,
  }), [session, user, profile, role, empresaId, isSuperAdmin, isAdmin, isSocio, isVendedor, isDiretora, isPrivileged, loading, signIn, signOut, refreshProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>')
  return ctx
}
