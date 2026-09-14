/**
 * MetaStatusPill.jsx — indicador (somente leitura) do Instagram nas telas de
 * marketing. Reidrata a conta para alimentar a publicação/insights, mas a
 * conexão em si agora é gerida em Integrações (Meu Perfil). Clicar leva lá.
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { getStoredMetaAccount, getMetaTokenStatus, rehydrateMetaAccount } from '../lib/metaGraph'

export default function MetaStatusPill({ onAccountChange }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [account, setAccount] = useState(null)
  const [status, setStatus]   = useState('loading')

  useEffect(() => {
    let cancel = false
    ;(async () => {
      let stored = getStoredMetaAccount()
      let st     = getMetaTokenStatus()
      if (st !== 'connected' && user?.id) {
        try { const acc = await rehydrateMetaAccount(supabase, user.id); if (acc) { stored = acc; st = 'connected' } } catch { /* noop */ }
      }
      if (cancel) return
      if (st === 'connected' && stored) { setAccount(stored); setStatus('connected'); onAccountChange?.(stored) }
      else { setStatus(st === 'expired' ? 'expired' : 'disconnected'); onAccountChange?.(null) }
    })()
    return () => { cancel = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const igIcon = (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
      <defs><linearGradient id="ig-pill" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stopColor="#F58529"/><stop offset="50%" stopColor="#DD2A7B"/><stop offset="100%" stopColor="#8134AF"/></linearGradient></defs>
      <rect x="2" y="2" width="20" height="20" rx="5" stroke="url(#ig-pill)" strokeWidth="2"/>
      <circle cx="12" cy="12" r="4" stroke="url(#ig-pill)" strokeWidth="2"/>
      <circle cx="17.5" cy="6.5" r="1.2" fill="#DD2A7B"/>
    </svg>
  )

  const base = { display: 'flex', alignItems: 'center', gap: 7, padding: '6px 12px', borderRadius: 8, fontSize: 12, cursor: 'pointer', fontFamily: 'Inter, sans-serif' }

  if (status === 'connected' && account) {
    return (
      <button onClick={() => navigate('/perfil')} title="Gerir conexão em Integrações"
        style={{ ...base, border: '1px solid #BBF7D0', background: '#F0FDF4', color: '#15803D', fontWeight: 600 }}>
        {igIcon}<span>@{account.igUsername}</span>
      </button>
    )
  }
  if (status === 'expired') {
    return (
      <button onClick={() => navigate('/perfil')} title="Reconectar em Integrações"
        style={{ ...base, border: '1px solid #FDE68A', background: '#FFFBEB', color: '#92400E', fontWeight: 600 }}>
        {igIcon}<span>Instagram expirado — reconectar</span>
      </button>
    )
  }
  return (
    <button onClick={() => navigate('/perfil')} title="Conectar em Integrações"
      style={{ ...base, border: '1px solid #E3E9F3', background: '#F4F6FA', backdropFilter: 'blur(18px)', color: '#0F1B2D', fontWeight: 600 }}>
      {igIcon}<span>Conectar Instagram</span>
    </button>
  )
}
