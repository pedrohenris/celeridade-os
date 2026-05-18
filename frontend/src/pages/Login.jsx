import { useState } from 'react'
import { useNavigate, Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'

const LOGO_CELERIDADE = 'https://magenta-panther-881806.hostingersite.com/hcgi/platform/api/files/pbc_1380797434/6tfyuqbiia81hob/logotipo_celeridade_jhek0afvbq.png'
const LOGO_AISTART    = 'https://magenta-panther-881806.hostingersite.com/hcgi/platform/api/files/pbc_1380797434/zif407h0oz4u0tc/logo_i6vv2me98n.png'

export default function Login() {
  const { signIn, user } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  if (user) return <Navigate to="/dashboard" replace />

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    const { error } = await signIn(email, password)
    setLoading(false)
    if (error) { setError(error.message || 'Falha ao autenticar'); return }
    navigate('/dashboard', { replace: true })
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      backgroundColor: '#F1F5F9', padding: 24,
      fontFamily: 'Inter, sans-serif',
      background: 'linear-gradient(135deg, #EFF6FF 0%, #F5F3FF 50%, #F0FDFA 100%)',
    }}>
      {/* Card principal */}
      <div style={{
        backgroundColor: '#FFFFFF', borderRadius: 16, padding: 40,
        width: '100%', maxWidth: 420,
        boxShadow: '0 4px 24px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.04)',
        border: '1px solid #E2E8F0',
      }}>

        {/* Logos */}
        <div style={{ marginBottom: 32, textAlign: 'center' }}>
          <img
            src={LOGO_CELERIDADE}
            alt="Celeridade OS"
            style={{ height: 40, width: 'auto', objectFit: 'contain', marginBottom: 8 }}
            onError={e => { e.target.style.display = 'none' }}
          />
          <div style={{ fontSize: 11, color: '#94A3B8', fontWeight: 500, letterSpacing: '0.05em' }}>
            Executive OS by AI Start
          </div>
        </div>

        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#0F172A', marginBottom: 6 }}>
          Bem-vindo de volta
        </h1>
        <p style={{ fontSize: 13, color: '#64748B', marginBottom: 24 }}>
          Entre com o e-mail corporativo autorizado.
        </p>

        <form onSubmit={handleSubmit}>
          {/* Email */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
              E-mail
            </label>
            <input
              type="email"
              required
              autoComplete="email"
              placeholder="voce@celeridade.com.br"
              value={email}
              onChange={e => setEmail(e.target.value)}
              style={{
                width: '100%', padding: '10px 14px', boxSizing: 'border-box',
                border: '2px solid #E2E8F0', borderRadius: 8,
                fontSize: 14, color: '#0F172A', outline: 'none',
                fontFamily: 'Inter, sans-serif', transition: 'border-color 0.15s',
              }}
              onFocus={e => e.target.style.borderColor = '#3B82F6'}
              onBlur={e => e.target.style.borderColor = '#E2E8F0'}
            />
          </div>

          {/* Senha */}
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
              Senha
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={e => setPassword(e.target.value)}
              style={{
                width: '100%', padding: '10px 14px', boxSizing: 'border-box',
                border: '2px solid #E2E8F0', borderRadius: 8,
                fontSize: 14, color: '#0F172A', outline: 'none',
                fontFamily: 'Inter, sans-serif', transition: 'border-color 0.15s',
              }}
              onFocus={e => e.target.style.borderColor = '#3B82F6'}
              onBlur={e => e.target.style.borderColor = '#E2E8F0'}
            />
          </div>

          {/* Erro */}
          {error && (
            <div style={{
              fontSize: 13, color: '#E2445C', backgroundColor: '#FEF2F2',
              border: '1px solid #FCA5A5', borderRadius: 8, padding: '10px 14px', marginBottom: 16,
            }}>
              {error}
            </div>
          )}

          {/* Botão */}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%', padding: '11px 20px',
              backgroundColor: loading ? '#93C5FD' : '#3B82F6',
              color: '#FFFFFF', border: 'none', borderRadius: 8,
              fontSize: 14, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
              fontFamily: 'Inter, sans-serif', transition: 'all 0.15s',
              boxShadow: '0 1px 2px rgba(59,130,246,0.3)',
            }}
            onMouseEnter={e => { if (!loading) { e.currentTarget.style.backgroundColor = '#2563EB'; e.currentTarget.style.transform = 'translateY(-1px)' }}}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = loading ? '#93C5FD' : '#3B82F6'; e.currentTarget.style.transform = 'none' }}
          >
            {loading ? 'Entrando…' : 'Entrar na plataforma'}
          </button>
        </form>

        <p style={{ marginTop: 24, textAlign: 'center', fontSize: 12, color: '#94A3B8' }}>
          Problemas para acessar? Fale com o administrador.
        </p>

        {/* Footer */}
        <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid #F1F5F9', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, color: '#CBD5E1' }}>powered by</span>
          <img src={LOGO_AISTART} alt="AI Start" style={{ height: 14, opacity: 0.5, objectFit: 'contain' }} onError={e => e.target.style.display = 'none'} />
        </div>
      </div>
    </div>
  )
}
