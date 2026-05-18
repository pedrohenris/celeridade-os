import { useEffect, useState, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { loadGIS, requestToken, clearToken, getTokenStatus, getStoredToken } from '../lib/googleCalendar.js'

// Ícone Google simples (SVG inline)
function IconGoogle({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  )
}

/**
 * Botão de conexão com Google Calendar.
 * Props:
 *   onTokenChange(token: string | null) — chamado quando o token muda
 */
export default function GoogleCalendarButton({ onTokenChange }) {
  const [status, setStatus] = useState('disconnected') // disconnected | connected | expired | loading
  const [email, setEmail]   = useState(null)

  // Pré-carregar GIS no mount para que o click seja síncrono
  const [gisReady, setGisReady] = useState(false)

  useEffect(() => {
    loadGIS().then(() => setGisReady(true)).catch(() => {})

    const st = getTokenStatus()
    setStatus(st)
    if (st === 'connected') {
      const token = getStoredToken()
      onTokenChange?.(token)
      fetchEmail(token)
    } else {
      onTokenChange?.(null)
    }
  }, [])

  async function fetchEmail(token) {
    try {
      const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setEmail(data.email ?? null)
      }
    } catch { /* silencioso */ }
  }

  const handleConnect = useCallback(() => {
    // NÃO pode ser async aqui — o requestAccessToken precisa de gesto síncrono
    setStatus('loading')
    requestToken(async (token) => {
      if (!token) {
        setStatus('disconnected')
        onTokenChange?.(null)
        return
      }
      // Persistir no Supabase
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        await supabase.from('google_tokens').upsert({
          user_id:      user.id,
          access_token: token,
          expires_at:   new Date(Date.now() + 3540_000).toISOString(),
          updated_at:   new Date().toISOString(),
        })
      }
      setStatus('connected')
      onTokenChange?.(token)
      fetchEmail(token)
    })
  }, [onTokenChange])

  const handleDisconnect = useCallback(async () => {
    clearToken()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      await supabase.from('google_tokens').delete().eq('user_id', user.id)
    }
    setStatus('disconnected')
    setEmail(null)
    onTokenChange?.(null)
  }, [onTokenChange])

  // ── Renderização por estado ──────────────────────────────────────────────

  if (status === 'loading') {
    return (
      <div className="flex items-center gap-2 text-[12px] text-gray">
        <span className="animate-spin inline-block w-3 h-3 border border-gray border-t-blue rounded-full" />
        Conectando…
      </div>
    )
  }

  if (status === 'connected') {
    return (
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1.5 bg-green/10 border border-green/30 rounded-full px-2.5 py-1">
          <span className="w-1.5 h-1.5 rounded-full bg-green inline-block" />
          <span className="text-[11px] text-green font-medium">
            Google Agenda{email ? ` · ${email}` : ''}
          </span>
        </div>
        <button
          onClick={handleDisconnect}
          className="text-[11px] text-gray hover:text-red transition-colors"
          title="Desconectar Google Calendar"
        >
          ✕ Desconectar
        </button>
      </div>
    )
  }

  if (status === 'expired') {
    return (
      <div className="flex items-center gap-2">
        <div className="bg-yellow/10 border border-yellow/40 rounded-full px-2.5 py-1">
          <span className="text-[11px] text-yellow">⚠ Sessão do Google expirada</span>
        </div>
        <button
          onClick={handleConnect}
          className="text-[11px] text-blue-light hover:underline"
        >
          Reconectar
        </button>
        <button
          onClick={handleDisconnect}
          className="text-[11px] text-gray hover:text-red transition-colors"
        >
          ✕
        </button>
      </div>
    )
  }

  // disconnected
  return (
    <button
      onClick={handleConnect}
      className="flex items-center gap-1.5 text-[12px] bg-surface-2 border border-border hover:border-blue/50 hover:bg-blue/5 text-gray hover:text-white transition-all rounded-full px-3 py-1.5"
    >
      <IconGoogle size={13} />
      Conectar Google Agenda
    </button>
  )
}
