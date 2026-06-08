/**
 * AceitarConvite.jsx — tela pública onde o usuário convidado define a senha.
 * O link do convite (Supabase) já cria a sessão; aqui só definimos a senha + nome.
 * O empresa_id/role já vêm do convite (metadata → trigger handle_new_user).
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

export default function AceitarConvite() {
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [temSessao, setTemSessao] = useState(false)
  const [nome, setNome] = useState('')
  const [senha, setSenha] = useState('')
  const [senha2, setSenha2] = useState('')
  const [saving, setSaving] = useState(false)
  const [erro, setErro] = useState('')
  const [ok, setOk] = useState(false)

  useEffect(() => {
    // O supabase-js detecta a sessão do convite na URL automaticamente
    const t = setTimeout(async () => {
      const { data } = await supabase.auth.getSession()
      if (data.session?.user) {
        setTemSessao(true)
        setNome(data.session.user.user_metadata?.nome ?? '')
      }
      setReady(true)
    }, 400)
    return () => clearTimeout(t)
  }, [])

  async function definir(e) {
    e.preventDefault()
    setErro('')
    if (senha.length < 8) { setErro('A senha deve ter ao menos 8 caracteres.'); return }
    if (senha !== senha2) { setErro('As senhas não conferem.'); return }
    setSaving(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: senha, data: { nome } })
      if (error) throw error
      const { data: u } = await supabase.auth.getUser()
      if (u?.user && nome.trim()) {
        await supabase.from('profiles').update({ nome: nome.trim() }).eq('id', u.user.id)
      }
      setOk(true)
      setTimeout(() => navigate('/'), 1200)
    } catch (e) {
      setErro(e.message ?? 'Falha ao definir a senha.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'linear-gradient(180deg,#f8faff,#eef3ff)' }}>
      <div className="w-full max-w-md bg-white border border-border rounded-2xl shadow-xl p-7" style={{ color: '#11121A' }}>
        <h1 className="font-display font-extrabold text-2xl mb-1">Bem-vindo ao Celeridade OS</h1>
        <p className="text-sm text-gray mb-5">Defina sua senha para ativar seu acesso.</p>

        {!ready ? (
          <div className="h-24 animate-pulse rounded-lg bg-surface-2" />
        ) : !temSessao ? (
          <div className="text-sm text-red">
            Convite inválido ou expirado. Abra o link mais recente do e-mail de convite, ou peça um novo convite ao administrador.
          </div>
        ) : ok ? (
          <div className="text-sm text-green font-semibold">Senha definida! Entrando…</div>
        ) : (
          <form onSubmit={definir} className="space-y-4">
            <div>
              <label className="label-uppercase block mb-2">Seu nome</label>
              <input className="input" value={nome} onChange={e => setNome(e.target.value)} placeholder="Ex.: João Silva" />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Senha*</label>
              <input type="password" className="input" value={senha} onChange={e => setSenha(e.target.value)} placeholder="Mínimo 8 caracteres" autoFocus />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Confirmar senha*</label>
              <input type="password" className="input" value={senha2} onChange={e => setSenha2(e.target.value)} />
            </div>
            {erro && <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">{erro}</div>}
            <button type="submit" className="btn-primary w-full" disabled={saving}>{saving ? 'Salvando…' : 'Ativar acesso'}</button>
          </form>
        )}
      </div>
    </div>
  )
}
