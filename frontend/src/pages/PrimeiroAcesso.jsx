/**
 * PrimeiroAcesso.jsx — quem foi cadastrado pelo admin cria a própria senha.
 *
 * Dois passos: o e-mail identifica a pessoa, e aí ela define a senha.
 * A janela é de 48h; passou disso, o admin precisa liberar de novo.
 */
import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import { verificarPrimeiroAcesso, definirPrimeiraSenha } from '../lib/comecar.js'

const LOGO = '/celeridade-logo.png'
const LOGO_AISTART = '/aistart.png'

const rotulo = {
  display: 'block', fontSize: 11, fontWeight: 600, color: '#72758A',
  textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 6,
}
const campo = {
  width: '100%', padding: '10px 14px', boxSizing: 'border-box',
  border: '2px solid #E3E9F3', borderRadius: 12, backgroundColor: '#F4F6FA',
  fontSize: 14, color: '#11121A', outline: 'none', fontFamily: 'Inter, sans-serif',
}
const botao = (ocupado) => ({
  width: '100%', padding: '11px 20px', marginTop: 4,
  backgroundColor: ocupado ? '#93C5FD' : '#2222FF', color: '#fff',
  border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600,
  cursor: ocupado ? 'not-allowed' : 'pointer', fontFamily: 'Inter, sans-serif',
})

export default function PrimeiroAcesso() {
  const navigate = useNavigate()
  const { signIn } = useAuth()

  const [passo, setPasso] = useState('email')
  const [email, setEmail] = useState('')
  const [nome, setNome] = useState('')
  const [senha, setSenha] = useState('')
  const [repetir, setRepetir] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  async function identificar(e) {
    e.preventDefault()
    setErro(''); setOcupado(true)
    try {
      const r = await verificarPrimeiroAcesso(email.trim())
      setNome(r.nome || '')
      setPasso('senha')
    } catch (err) { setErro(err.message) }
    finally { setOcupado(false) }
  }

  async function salvar(e) {
    e.preventDefault()
    setErro('')
    if (senha.length < 8) return setErro('A senha precisa de pelo menos 8 caracteres.')
    if (senha !== repetir) return setErro('As duas senhas não são iguais.')

    setOcupado(true)
    try {
      await definirPrimeiraSenha(email.trim(), senha)
      // Já entra, para a pessoa não digitar tudo de novo na tela ao lado.
      const { error } = await signIn(email.trim(), senha)
      if (error) { navigate('/login'); return }
      navigate('/dashboard')
    } catch (err) { setErro(err.message); setOcupado(false) }
  }

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20, background: 'var(--app-bg, #EAF0FA)',
    }}>
      <div style={{
        background: '#fff', borderRadius: 20, padding: '40px 36px',
        width: '100%', maxWidth: 420, border: '1px solid #E3E9F3',
        boxShadow: 'var(--glass-shadow)',
      }}>
        <div style={{ marginBottom: 30, textAlign: 'center' }}>
          {/* A logo da Celeridade já é colorida e o cartão é claro, então vai
              sem filtro. O brightness(0) daqui existia por causa da arte branca do cwide. */}
          <img src={LOGO} alt="Celeridade OS" style={{ height: 32, objectFit: 'contain' }}
               onError={e => { e.target.style.display = 'none' }} />
          <div style={{ fontSize: 11, color: '#94A3B8', fontWeight: 500, letterSpacing: '0.05em', marginTop: 8 }}>
            by AI Start
          </div>
        </div>

        {passo === 'email' ? (
          <>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: '#11121A', marginBottom: 6 }}>
              Criar minha senha
            </h1>
            <p style={{ fontSize: 13, color: '#72758A', marginBottom: 24 }}>
              Digite o e-mail que a sua empresa cadastrou.
            </p>
            <form onSubmit={identificar}>
              <div style={{ marginBottom: 16 }}>
                <label style={rotulo}>E-mail</label>
                <input type="email" required autoFocus autoComplete="email" style={campo}
                       placeholder="voce@suaempresa.com.br"
                       value={email} onChange={e => setEmail(e.target.value)}
                       onFocus={e => e.target.style.borderColor = '#2222FF'}
                       onBlur={e => e.target.style.borderColor = '#E3E9F3'} />
              </div>
              {erro && <Erro texto={erro} />}
              <button type="submit" disabled={ocupado} style={botao(ocupado)}>
                {ocupado ? 'Procurando…' : 'Continuar'}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 style={{ fontSize: 22, fontWeight: 700, color: '#11121A', marginBottom: 6 }}>
              {nome ? `Oi, ${nome.split(' ')[0]}!` : 'Quase lá'}
            </h1>
            <p style={{ fontSize: 13, color: '#72758A', marginBottom: 24 }}>
              Escolha uma senha para <b style={{ color: '#11121A' }}>{email}</b>.
            </p>
            <form onSubmit={salvar}>
              <div style={{ marginBottom: 16 }}>
                <label style={rotulo}>Nova senha</label>
                <input type="password" required autoFocus autoComplete="new-password" style={campo}
                       placeholder="pelo menos 8 caracteres"
                       value={senha} onChange={e => setSenha(e.target.value)}
                       onFocus={e => e.target.style.borderColor = '#2222FF'}
                       onBlur={e => e.target.style.borderColor = '#E3E9F3'} />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={rotulo}>Repita a senha</label>
                <input type="password" required autoComplete="new-password" style={campo}
                       value={repetir} onChange={e => setRepetir(e.target.value)}
                       onFocus={e => e.target.style.borderColor = '#2222FF'}
                       onBlur={e => e.target.style.borderColor = '#E3E9F3'} />
              </div>
              {erro && <Erro texto={erro} />}
              <button type="submit" disabled={ocupado} style={botao(ocupado)}>
                {ocupado ? 'Criando…' : 'Criar senha e entrar'}
              </button>
            </form>
          </>
        )}

        <p style={{ marginTop: 22, textAlign: 'center', fontSize: 12.5, color: '#72758A' }}>
          Já tem senha? <Link to="/login" style={{ color: '#2222FF', fontWeight: 600, textDecoration: 'none' }}>Entrar</Link>
        </p>

        <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid #E3E9F3', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <span style={{ fontSize: 11, color: '#CBD5E1' }}>powered by</span>
          <img src={LOGO_AISTART} alt="AI Start" style={{ height: 14, opacity: 0.5 }} onError={e => e.target.style.display = 'none'} />
        </div>
      </div>
    </div>
  )
}

function Erro({ texto }) {
  return (
    <div style={{
      padding: '10px 14px', marginBottom: 14, background: '#FEF2F2',
      border: '1px solid #FECACA', borderRadius: 10, fontSize: 12.5, color: '#B91C1C', lineHeight: 1.5,
    }}>{texto}</div>
  )
}
