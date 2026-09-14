import { useState } from 'react'
import { useNavigate, Navigate, Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'

// Servidas pelo próprio app (public/) — antes vinham de um host externo que caiu (503).
const LOGO_CELERIDADE = '/celeridade-logo.png'
const LOGO_AISTART    = '/aistart.png'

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
      padding: 24,
      fontFamily: 'Inter, sans-serif',

    }}>
      {/* Card principal */}
      <div style={{
        backgroundColor: '#F4F6FA', borderRadius: 24, padding: 40,
        backdropFilter: 'var(--glass-blur-forte)', WebkitBackdropFilter: 'var(--glass-blur-forte)',
        width: '100%', maxWidth: 420,
        boxShadow: 'var(--glass-shadow)',
        border: '1px solid #E3E9F3',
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

        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#11121A', marginBottom: 6 }}>
          Bem-vindo de volta
        </h1>
        <p style={{ fontSize: 13, color: '#72758A', marginBottom: 24 }}>
          Entre com o e-mail corporativo autorizado.
        </p>

        <form onSubmit={handleSubmit}>
          {/* Email */}
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#72758A', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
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
                border: '2px solid #E3E9F3', borderRadius: 12, backgroundColor: '#F4F6FA',
                fontSize: 14, color: '#11121A', outline: 'none',
                fontFamily: 'Inter, sans-serif', transition: 'border-color 0.15s',
              }}
              onFocus={e => e.target.style.borderColor = '#2222FF'}
              onBlur={e => e.target.style.borderColor = '#E3E9F3'}
            />
          </div>

          {/* Senha */}
          <div style={{ marginBottom: 20 }}>
            <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: '#72758A', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6 }}>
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
                border: '2px solid #E3E9F3', borderRadius: 12, backgroundColor: '#F4F6FA',
                fontSize: 14, color: '#11121A', outline: 'none',
                fontFamily: 'Inter, sans-serif', transition: 'border-color 0.15s',
              }}
              onFocus={e => e.target.style.borderColor = '#2222FF'}
              onBlur={e => e.target.style.borderColor = '#E3E9F3'}
            />
          </div>

          {/* Erro */}
          {error && (
            <div style={{
              fontSize: 13, color: '#FF4D6D', backgroundColor: '#FEF2F2',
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
              backgroundColor: loading ? '#93C5FD' : '#2222FF',
              color: '#FFFFFF', border: 'none', borderRadius: 8,
              fontSize: 14, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
              fontFamily: 'Inter, sans-serif', transition: 'all 0.15s',
              boxShadow: '0 1px 2px rgba(34,34,255,0.3)',
            }}
            onMouseEnter={e => { if (!loading) { e.currentTarget.style.backgroundColor = '#0707A9'; e.currentTarget.style.transform = 'translateY(-1px)' }}}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = loading ? '#93C5FD' : '#2222FF'; e.currentTarget.style.transform = 'none' }}
          >
            {loading ? 'Entrando…' : 'Entrar na plataforma'}
          </button>
        </form>

        {/* Quem foi cadastrado pelo admin chega aqui sem senha nenhuma. */}
        <p style={{ marginTop: 20, textAlign: 'center', fontSize: 13, color: '#72758A' }}>
          Primeira vez aqui?{' '}
          <Link
            to="/primeiro-acesso"
            style={{ color: '#2222FF', fontWeight: 600, textDecoration: 'none' }}
            onMouseEnter={e => e.currentTarget.style.textDecoration = 'underline'}
            onMouseLeave={e => e.currentTarget.style.textDecoration = 'none'}
          >
            Criar minha senha
          </Link>
        </p>

        <p style={{ marginTop: 14, textAlign: 'center', fontSize: 12, color: '#94A3B8' }}>
          Problemas para acessar? Fale com o administrador.
        </p>

        {/* Footer */}
        <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid #E3E9F3', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, color: '#CBD5E1' }}>powered by</span>
          <img src={LOGO_AISTART} alt="AI Start" style={{ height: 14, opacity: 0.5, objectFit: 'contain' }} onError={e => e.target.style.display = 'none'} />
        </div>
      </div>
    </div>
  )
}
