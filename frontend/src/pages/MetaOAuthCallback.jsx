/**
 * MetaOAuthCallback.jsx
 * Callback para Instagram Login com PKCE.
 *
 * Instagram redireciona para /oauth/meta?code=CODE&state=CODE_VERIFIER
 * Esta página troca o código pelo token via POST api.instagram.com/oauth/access_token
 * e envia o token de volta para a janela principal via postMessage.
 */

import { useEffect, useState } from 'react'

export default function MetaOAuthCallback() {
  const [status,  setStatus]  = useState('Autorizando…')
  const [isError, setIsError] = useState(false)

  useEffect(() => { handleCallback() }, [])

  async function handleCallback() {
    try {
      const search   = new URLSearchParams(window.location.search)
      const code     = search.get('code')
      const verifier = search.get('state')   // code_verifier passado no state
      const err      = search.get('error_description') ?? search.get('error')

      if (err) throw new Error(decodeURIComponent(err))

      if (code && verifier) {
        setStatus('Trocando código por token…')

        const igAppId     = import.meta.env.VITE_META_IG_APP_ID
        const redirectUri = `${window.location.origin}/oauth/meta`

        const body = new URLSearchParams({
          client_id:     igAppId,
          code,
          grant_type:    'authorization_code',
          redirect_uri:  redirectUri,
          code_verifier: verifier,
        })

        const res  = await fetch('https://api.instagram.com/oauth/access_token', {
          method:  'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body:    body.toString(),
        })
        const data = await res.json()

        if (data.access_token) {
          setStatus('✅ Autorizado! Fechando…')
          notify({ type: 'META_OAUTH_TOKEN', token: data.access_token })
          window.close()
          return
        }

        throw new Error(data.error_message ?? data.error_description ?? JSON.stringify(data))
      }

      // Fallback: fluxo hash (implicit)
      const hash      = window.location.hash.slice(1)
      const hashParams = new URLSearchParams(hash)
      const token     = hashParams.get('access_token')
      const hashErr   = hashParams.get('error_description') ?? hashParams.get('error')

      if (hashErr) throw new Error(decodeURIComponent(hashErr))

      if (token) {
        setStatus('✅ Autorizado! Fechando…')
        notify({ type: 'META_OAUTH_TOKEN', token })
        window.close()
        return
      }

      throw new Error('Resposta inesperada do servidor. Feche e tente novamente.')

    } catch (err) {
      setIsError(true)
      setStatus(err.message)
      notify({ type: 'META_OAUTH_ERROR', error: err.message })
      setTimeout(() => window.close(), 5000)
    }
  }

  function notify(msg) {
    if (window.opener) window.opener.postMessage(msg, window.location.origin)
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: 'Inter, sans-serif', background: '#F8FAFC', flexDirection: 'column', gap: 16,
    }}>
      <div style={{ fontSize: 40 }}>📸</div>
      <div style={{
        fontSize: 15, fontWeight: 600,
        color: isError ? '#DC2626' : '#0F172A',
        maxWidth: 360, textAlign: 'center', lineHeight: 1.6, padding: '0 24px',
      }}>
        {status}
      </div>
      <div style={{ fontSize: 12, color: '#94A3B8' }}>
        Esta janela fechará automaticamente.
      </div>
    </div>
  )
}
