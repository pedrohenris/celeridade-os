/**
 * MetaConnectButton.jsx
 * Único ponto de conexão do Instagram no ERP.
 * Salva o token em localStorage + tabela meta_accounts (lida pelo tab Instagram).
 */

import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import {
  requestFBLogin,
  resolveIGAccount,
  getMetaTokenStatus,
  getStoredMetaAccount,
  saveMetaAccount,
  clearMetaAccount,
  rehydrateMetaAccount,
} from '../lib/metaGraph'

export default function MetaConnectButton({ onAccountChange }) {
  const { user } = useAuth()
  const [status,  setStatus]  = useState('loading')
  const [account, setAccount] = useState(null)
  const [working, setWorking] = useState(false)
  const [error,   setError]   = useState('')

  useEffect(() => {
    let cancel = false
    ;(async () => {
      let stored = getStoredMetaAccount()
      let st     = getMetaTokenStatus()

      // Sessão vazia (navegador foi fechado) → tenta reidratar do Supabase
      if (st !== 'connected' && user?.id) {
        try {
          const acc = await rehydrateMetaAccount(supabase, user.id)
          if (acc) { stored = acc; st = 'connected' }
        } catch { /* segue com status atual */ }
      }
      if (cancel) return

      if (st === 'connected' && stored) {
        setAccount(stored)
        setStatus('connected')
        onAccountChange?.(stored)
      } else if (st === 'expired') {
        setStatus('expired')
      } else {
        setStatus('disconnected')
      }
    })()
    return () => { cancel = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  async function handleConnect() {
    setWorking(true)
    setError('')
    try {
      const userToken = await requestFBLogin()
      const acc = await resolveIGAccount(userToken)

      // Salva localStorage (header button)
      saveMetaAccount({
        pageToken:  acc.pageToken,
        igUserId:   acc.igUserId,
        igUsername: acc.igUsername,
        pageId:     acc.pageId,
        pageName:   acc.pageName,
      })

      // Salva meta_accounts (tab Instagram)
      if (user?.id) {
        await supabase.from('meta_accounts').upsert({
          user_id:    user.id,
          ig_user_id: acc.igUserId,
          ig_name:    acc.igUsername,
          page_token: acc.pageToken,
          expires_at: new Date(Date.now() + 55 * 24 * 60 * 60 * 1000).toISOString(),
          is_active:  true,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,ig_user_id' })
      }

      setAccount(acc)
      setStatus('connected')
      onAccountChange?.(acc)
    } catch (err) {
      setError(err.message ?? 'Erro ao conectar')
    } finally {
      setWorking(false)
    }
  }

  async function handleDisconnect() {
    clearMetaAccount()
    if (user?.id) {
      await supabase.from('meta_accounts')
        .update({ is_active: false })
        .eq('user_id', user.id)
    }
    setAccount(null)
    setStatus('disconnected')
    setError('')
    onAccountChange?.(null)
  }

  if (status === 'connected' && account) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 7,
          padding: '6px 12px', borderRadius: 8,
          border: '1px solid #BBF7D0', backgroundColor: '#F0FDF4', fontSize: 12,
        }}>
          <span style={{ fontSize: 14 }}>📸</span>
          <span style={{ color: '#15803D', fontWeight: 600 }}>@{account.igUsername}</span>
        </div>
        <button
          onClick={handleDisconnect}
          style={{
            fontSize: 11, color: '#94A3B8', padding: '4px 8px',
            borderRadius: 6, border: '1px solid #E8E9F2',
            background: 'transparent', cursor: 'pointer',
          }}
        >
          Desconectar
        </button>
      </div>
    )
  }

  if (status === 'expired') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '6px 12px', borderRadius: 8,
          border: '1px solid #FDE68A', backgroundColor: '#FFFBEB',
          fontSize: 12, color: '#92400E',
        }}>
          <span>⚠️</span><span>Sessão expirada</span>
        </div>
        <button onClick={handleConnect} disabled={working} style={{
          fontSize: 12, color: '#D97706', fontWeight: 600,
          padding: '6px 12px', borderRadius: 8,
          border: '1px solid #FCD34D', background: '#FFFBEB',
          cursor: working ? 'not-allowed' : 'pointer',
        }}>
          {working ? 'Reconectando…' : 'Reconectar'}
        </button>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
      <button
        onClick={handleConnect}
        disabled={working}
        style={{
          display: 'flex', alignItems: 'center', gap: 7,
          padding: '7px 14px', borderRadius: 8,
          border: '1px solid #E3E9F3', background: '#F4F6FA', backdropFilter: 'blur(18px)',
          fontSize: 12, fontWeight: 600, color: '#11121A',
          cursor: working ? 'not-allowed' : 'pointer',
          opacity: working ? 0.7 : 1,
          fontFamily: 'Inter, sans-serif',
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <defs>
            <linearGradient id="ig-grad-btn" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F58529"/>
              <stop offset="50%" stopColor="#DD2A7B"/>
              <stop offset="100%" stopColor="#8134AF"/>
            </linearGradient>
          </defs>
          <rect x="2" y="2" width="20" height="20" rx="5" stroke="url(#ig-grad-btn)" strokeWidth="2"/>
          <circle cx="12" cy="12" r="4" stroke="url(#ig-grad-btn)" strokeWidth="2"/>
          <circle cx="17.5" cy="6.5" r="1.2" fill="#DD2A7B"/>
        </svg>
        {working ? 'Conectando…' : 'Conectar Instagram'}
      </button>
      {error && (
        <div style={{
          fontSize: 11, color: '#FF4D6D', backgroundColor: '#FEF2F2',
          border: '1px solid #FCA5A5', borderRadius: 6,
          padding: '4px 10px', maxWidth: 340, textAlign: 'right',
          whiteSpace: 'pre-line',
        }}>
          {error}
        </div>
      )}
    </div>
  )
}
