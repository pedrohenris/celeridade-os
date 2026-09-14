/**
 * Comecar.jsx — wizard de onboarding do admin, logo depois do pagamento.
 *
 * O Stripe redireciona para /comecar?session_id=... O servidor confere a
 * sessão contra a API do Stripe antes de criar qualquer coisa; aqui a gente só
 * coleta o que o pagamento não sabe: nome, senha, empresa e a equipe.
 *
 * Pré-login: sem sidebar, sem RoleRoute.
 */
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import {
  verificarPagamento, criarConta, marcarEtapa, criarColaborador, PAPEIS,
} from '../lib/comecar.js'

const LOGO = '/celeridade-logo.png'
const PASSOS = ['Seu acesso', 'Sua empresa', 'Sua equipe']

const rotulo = { display: 'block', fontSize: 11, fontWeight: 600, color: '#72758A', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 6 }
const campo = { width: '100%', padding: '10px 14px', boxSizing: 'border-box', border: '2px solid #E3E9F3', borderRadius: 12, background: '#F4F6FA', fontSize: 14, color: '#11121A', outline: 'none', fontFamily: 'Inter, sans-serif' }
const primario = (ocupado) => ({ padding: '11px 22px', background: ocupado ? '#93C5FD' : '#2222FF', color: '#fff', border: 'none', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: ocupado ? 'not-allowed' : 'pointer' })
const secundario = { padding: '11px 18px', background: '#fff', color: '#3A3458', border: '1px solid #E3E9F3', borderRadius: 10, fontSize: 14, fontWeight: 600, cursor: 'pointer' }

export default function Comecar() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { signIn } = useAuth()
  const sessionId = params.get('session_id') || ''

  const [estado, setEstado] = useState('conferindo')
  const [erroFatal, setErroFatal] = useState('')
  const [email, setEmail] = useState('')
  const [passo, setPasso] = useState(0)

  const [nome, setNome] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [ocupado, setOcupado] = useState(false)

  const [pessoas, setPessoas] = useState([])
  const [nova, setNova] = useState({ nome: '', email: '', cargo: '', papel: 'vendedor' })

  useEffect(() => {
    if (!sessionId) { setErroFatal('Link incompleto. Abra o link que apareceu depois do pagamento.'); setEstado('erro'); return }
    verificarPagamento(sessionId)
      .then(r => {
        setEmail(r.email)
        if (r.ja_criada) { setEstado('ja_existe'); return }
        setEstado('ok')
      })
      .catch(e => { setErroFatal(e.message); setEstado('erro') })
  }, [sessionId])

  async function criar(e) {
    e.preventDefault()
    setErro('')
    if (senha.length < 8) return setErro('A senha precisa de pelo menos 8 caracteres.')
    setOcupado(true)
    try {
      await criarConta({ session_id: sessionId, nome, empresa, senha })
      // Entra na hora: os próximos passos precisam de sessão de admin.
      const { error } = await signIn(email, senha)
      if (error) throw new Error('Conta criada, mas o login falhou. Entre em /login com ' + email)
      setPasso(2)
      marcarEtapa(sessionId, 'equipe').catch(() => {})
    } catch (err) { setErro(err.message) }
    finally { setOcupado(false) }
  }

  async function adicionar(e) {
    e.preventDefault()
    setErro('')
    setOcupado(true)
    try {
      const r = await criarColaborador(nova)
      setPessoas(p => [...p, { ...nova, id: r.id }])
      setNova({ nome: '', email: '', cargo: '', papel: nova.papel })
      toast.success(`${r.nome} cadastrado. Ele cria a senha em "Primeira vez aqui" no login.`)
    } catch (err) { setErro(err.message) }
    finally { setOcupado(false) }
  }

  function concluir() {
    marcarEtapa(sessionId, 'pronto').catch(() => {})
    navigate('/dashboard')
  }

  if (estado === 'conferindo') return <Moldura><p style={{ color: '#72758A' }}>Conferindo seu pagamento…</p></Moldura>

  if (estado === 'erro') return (
    <Moldura>
      <h1 style={{ fontSize: 21, fontWeight: 700, marginBottom: 8 }}>Não consegui abrir seu acesso</h1>
      <p style={{ fontSize: 13.5, color: '#72758A', lineHeight: 1.6, marginBottom: 20 }}>{erroFatal}</p>
      <a href="https://wa.me/5511930128462" style={{ ...primario(false), textDecoration: 'none', display: 'inline-block' }}>Falar com a AI Start</a>
    </Moldura>
  )

  if (estado === 'ja_existe') return (
    <Moldura>
      <h1 style={{ fontSize: 21, fontWeight: 700, marginBottom: 8 }}>Sua conta já está criada</h1>
      <p style={{ fontSize: 13.5, color: '#72758A', lineHeight: 1.6, marginBottom: 20 }}>
        Esse pagamento já gerou o acesso de <b style={{ color: '#11121A' }}>{email}</b>. É só entrar.
      </p>
      <Link to="/login" style={{ ...primario(false), textDecoration: 'none', display: 'inline-block' }}>Ir para o login</Link>
    </Moldura>
  )

  return (
    <Moldura largo={passo === 2}>
      <Trilha atual={passo} />

      {passo === 0 && (
        <>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Pagamento confirmado</h1>
          <p style={{ fontSize: 13.5, color: '#72758A', marginBottom: 22, lineHeight: 1.6 }}>
            Vamos criar seu acesso de administrador para <b style={{ color: '#11121A' }}>{email}</b>.
          </p>
          <div style={{ marginBottom: 16 }}>
            <label style={rotulo}>Seu nome</label>
            <input style={campo} autoFocus value={nome} onChange={e => setNome(e.target.value)} placeholder="Como você quer ser chamado" />
          </div>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button style={primario(false)} disabled={nome.trim().length < 2} onClick={() => setPasso(1)}>Continuar</button>
          </div>
        </>
      )}

      {passo === 1 && (
        <form onSubmit={criar}>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Sua empresa</h1>
          <p style={{ fontSize: 13.5, color: '#72758A', marginBottom: 22 }}>
            É o nome que sua equipe vai ver dentro do Celeridade OS.
          </p>
          <div style={{ marginBottom: 16 }}>
            <label style={rotulo}>Nome da empresa</label>
            <input style={campo} autoFocus value={empresa} onChange={e => setEmpresa(e.target.value)} placeholder="Minha Empresa Ltda" />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={rotulo}>Sua senha</label>
            <input style={campo} type="password" autoComplete="new-password" value={senha}
                   onChange={e => setSenha(e.target.value)} placeholder="pelo menos 8 caracteres" />
          </div>
          {erro && <Erro texto={erro} />}
          <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between' }}>
            <button type="button" style={secundario} onClick={() => setPasso(0)}>Voltar</button>
            <button type="submit" style={primario(ocupado)} disabled={ocupado || empresa.trim().length < 2}>
              {ocupado ? 'Criando…' : 'Criar minha conta'}
            </button>
          </div>
        </form>
      )}

      {passo === 2 && (
        <>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>Sua equipe</h1>
          <p style={{ fontSize: 13.5, color: '#72758A', marginBottom: 20, lineHeight: 1.6 }}>
            Cadastre quem vai usar. <b style={{ color: '#11121A' }}>Você não define a senha deles</b> — cada
            um cria a sua entrando em "Primeira vez aqui" na tela de login, dentro de 48 horas.
          </p>

          <form onSubmit={adicionar} style={{ padding: 16, background: '#F4F6FA', border: '1px solid #E3E9F3', borderRadius: 14, marginBottom: 18 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
              <div>
                <label style={rotulo}>Nome</label>
                <input style={campo} required value={nova.nome} onChange={e => setNova({ ...nova, nome: e.target.value })} />
              </div>
              <div>
                <label style={rotulo}>E-mail</label>
                <input style={campo} type="email" required value={nova.email} onChange={e => setNova({ ...nova, email: e.target.value })} />
              </div>
              <div>
                <label style={rotulo}>Cargo (opcional)</label>
                <input style={campo} value={nova.cargo} onChange={e => setNova({ ...nova, cargo: e.target.value })} placeholder="Vendedora" />
              </div>
              <div>
                <label style={rotulo}>Função no sistema</label>
                <select style={campo} value={nova.papel} onChange={e => setNova({ ...nova, papel: e.target.value })}>
                  {PAPEIS.map(p => <option key={p.valor} value={p.valor}>{p.label}</option>)}
                </select>
              </div>
            </div>
            <p style={{ fontSize: 11.5, color: '#8A86A0', marginBottom: 12 }}>
              {PAPEIS.find(p => p.valor === nova.papel)?.desc}
            </p>
            {erro && <Erro texto={erro} />}
            <button type="submit" style={{ ...primario(ocupado), width: '100%' }} disabled={ocupado}>
              {ocupado ? 'Cadastrando…' : 'Adicionar à equipe'}
            </button>
          </form>

          {pessoas.length > 0 && (
            <div style={{ marginBottom: 20 }}>
              <div style={{ ...rotulo, marginBottom: 10 }}>{pessoas.length} cadastrado(s)</div>
              {pessoas.map(p => (
                <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: '1px solid #EEF0F8' }}>
                  <span style={{ width: 30, height: 30, borderRadius: '50%', background: '#2222FF14', color: '#2222FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>
                    {p.nome.trim()[0]?.toUpperCase()}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#11121A' }}>{p.nome}</div>
                    <div style={{ fontSize: 11.5, color: '#8A86A0' }}>{p.email}</div>
                  </div>
                  <span style={{ fontSize: 11, color: '#72758A' }}>{PAPEIS.find(x => x.valor === p.papel)?.label}</span>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button style={secundario} onClick={concluir}>
              {pessoas.length ? 'Terminei' : 'Faço isso depois'}
            </button>
            {pessoas.length > 0 && <button style={primario(false)} onClick={concluir}>Ir para o Celeridade OS</button>}
          </div>
        </>
      )}
    </Moldura>
  )
}

function Moldura({ children, largo }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'var(--app-bg, #EAF0FA)' }}>
      <div style={{ background: '#fff', borderRadius: 20, padding: '38px 34px', width: '100%', maxWidth: largo ? 620 : 460, border: '1px solid #E3E9F3', boxShadow: 'var(--glass-shadow)' }}>
        <div style={{ textAlign: 'center', marginBottom: 26 }}>
          <img src={LOGO} alt="Celeridade OS" style={{ height: 30, objectFit: 'contain' }}
               onError={e => { e.target.style.display = 'none' }} />
        </div>
        {children}
      </div>
    </div>
  )
}

function Trilha({ atual }) {
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
      {PASSOS.map((p, i) => (
        <div key={p} style={{ flex: 1 }}>
          <div style={{ height: 3, borderRadius: 3, background: i <= atual ? '#2222FF' : '#E3E9F3', marginBottom: 7 }} />
          <div style={{ fontSize: 10.5, fontWeight: 600, letterSpacing: '.06em', textTransform: 'uppercase', color: i <= atual ? '#2222FF' : '#B6BACB' }}>{p}</div>
        </div>
      ))}
    </div>
  )
}

function Erro({ texto }) {
  return <div style={{ padding: '10px 14px', marginBottom: 14, background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 10, fontSize: 12.5, color: '#B91C1C', lineHeight: 1.5 }}>{texto}</div>
}
