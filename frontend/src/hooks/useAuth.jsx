import { useEffect, useRef, useState, useMemo, useCallback, createContext, useContext } from 'react'
import { supabase } from '../lib/supabase'
import { setEmpresaId as cacheEmpresaId } from '../lib/tenant'

// Contexto de autenticação — expõe user, session, profile, role, loading e helpers
const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession]   = useState(null)
  const [profile, setProfile]   = useState(null)
  // Plano da EMPRESA, não da pessoa. O menu passa a ser a interseção entre o que
  // o PAPEL permite e o que a EMPRESA comprou — ver PLANO_MODULOS em RoleRoute.
  const [plano, setPlano]       = useState(null)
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
        perfilCarregado.current = null
        setProfile(null)
        setPlano(null)
        setLoading(false)
      }
    })

    return () => sub.subscription.unsubscribe()
  }, [])

  // getSession() e onAuthStateChange('INITIAL_SESSION') disparam quase juntos e
  // pediam o MESMO perfil duas vezes a cada carregamento. Com o Supabase em
  // us-west-2 (time no BR), cada round-trip custa caro — então guardamos qual
  // usuário já está carregado/carregando e ignoramos o pedido repetido.
  const perfilCarregado = useRef(null)

  async function loadProfile(userId, { force = false } = {}) {
    if (!force && perfilCarregado.current === userId) return
    perfilCarregado.current = userId

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()
    setProfile(data ?? null)
    cacheEmpresaId(data?.empresa_id ?? null)

    // Uma consulta a mais por carregamento, e só quando existe empresa. Sem o
    // plano o menu não sabe o que a empresa comprou e cai no comportamento
    // antigo (papel decide tudo), que é o que faria um cliente entrar vendo o
    // ERP inteiro — Financeiro, RH, Marketing — em módulos que não comprou.
    if (data?.empresa_id) {
      const { data: emp } = await supabase
        .from('empresas').select('plano').eq('id', data.empresa_id).maybeSingle()
      setPlano(emp?.plano ?? null)
    } else {
      setPlano(null)
    }
    setLoading(false)
  }

  const refreshProfile = useCallback(() => {
    if (session?.user) loadProfile(session.user.id, { force: true })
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
    plano,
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
  }), [session, user, profile, role, empresaId, plano, isSuperAdmin, isAdmin, isSocio, isVendedor, isDiretora, isPrivileged, loading, signIn, signOut, refreshProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve ser usado dentro de <AuthProvider>')
  return ctx
}
