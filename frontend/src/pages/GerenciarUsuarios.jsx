import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import Modal from '../components/Modal.jsx'
import { IconPlus } from '../components/Icons.jsx'

const ROLE_OPT = ['admin', 'socio', 'diretora_comercial', 'vendedor', 'social_media']
const ROLE_CLS = {
  admin:              'bg-blue/20 text-blue-light',
  socio:              'bg-yellow/20 text-yellow',
  diretora_comercial: 'bg-orange-100 text-orange-600',
  vendedor:           'bg-green/20 text-green',
  social_media:       'bg-pink-100 text-pink-600',
}
const ROLE_LABEL = {
  admin:              'Admin',
  socio:              'Sócio',
  diretora_comercial: 'Diretora Comercial',
  vendedor:           'Vendedor',
  social_media:       'Mídias Sociais',
}

export default function GerenciarUsuarios() {
  const [profiles, setProfiles] = useState([])
  const [loading, setLoading]   = useState(true)
  const [editModal, setEditModal] = useState({ open: false, profile: null })
  const [inviteModal, setInviteModal] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('profiles').select('*').order('created_at')
    setLoading(false)
    setProfiles(data ?? [])
  }

  async function toggleAtivo(p) {
    await supabase.from('profiles').update({ ativo: !p.ativo }).eq('id', p.id)
    setProfiles(prev => prev.map(x => x.id === p.id ? { ...x, ativo: !p.ativo } : x))
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display font-bold text-xl">⚙️ Gerenciar Usuários</h2>
          <p className="text-sm text-gray">Gerencie acessos, roles e perfis de todos os usuários.</p>
        </div>
        <button className="btn-primary" onClick={() => setInviteModal(true)}>
          <IconPlus width={14} height={14} /> Criar usuário
        </button>
      </div>

      {loading ? (
        <div className="card h-40 animate-pulse" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
          <table className="w-full text-[13px] min-w-[600px]">
            <thead className="bg-surface-2 text-gray">
              <tr>
                <th className="text-left px-4 py-3 label-uppercase font-normal">Usuário</th>
                <th className="text-left px-4 py-3 label-uppercase font-normal">Cargo</th>
                <th className="text-left px-4 py-3 label-uppercase font-normal">Role</th>
                <th className="text-left px-4 py-3 label-uppercase font-normal">Status</th>
                <th className="text-right px-4 py-3 label-uppercase font-normal">Ações</th>
              </tr>
            </thead>
            <tbody>
              {profiles.map(p => (
                <tr key={p.id} className="border-t border-border hover:bg-surface-2/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {p.avatar_url ? (
                        <img src={p.avatar_url} className="w-8 h-8 rounded-full object-cover" alt={p.nome} />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-yellow text-black flex items-center justify-center font-display font-bold text-xs">
                          {(p.nome ?? p.email ?? 'U').slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div className="font-medium text-white">{p.nome ?? '—'}</div>
                        <div className="text-[11px] text-gray">{p.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray">{p.cargo ?? '—'}</td>
                  <td className="px-4 py-3">
                    <span className={`badge text-[11px] ${ROLE_CLS[p.role] ?? ''}`}>
                      {ROLE_LABEL[p.role] ?? p.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`badge text-[11px] ${p.ativo ? 'bg-green/15 text-green' : 'bg-red/15 text-red'}`}>
                      {p.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center gap-3 justify-end">
                      <button onClick={() => setEditModal({ open: true, profile: p })}
                        className="text-[12px] text-blue-light hover:underline">Editar</button>
                      <button onClick={() => toggleAtivo(p)}
                        className={`text-[12px] hover:underline ${p.ativo ? 'text-red' : 'text-green'}`}>
                        {p.ativo ? 'Desativar' : 'Ativar'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      )}

      <EditModal
        open={editModal.open}
        profile={editModal.profile}
        onClose={() => setEditModal({ open: false, profile: null })}
        onSaved={load}
      />
      <InviteModal
        open={inviteModal}
        onClose={() => setInviteModal(false)}
        onSaved={load}
      />
    </div>
  )
}

// ── Modal de edição ──────────────────────────────────────────────────────────
function EditModal({ open, profile, onClose, onSaved }) {
  const [form, setForm]   = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open && profile) {
      setForm({
        nome:        profile.nome ?? '',
        cargo:       profile.cargo ?? '',
        role:        profile.role ?? 'vendedor',
        bio:         profile.bio ?? '',
        atribuicoes: profile.atribuicoes ?? '',
        metas:       JSON.stringify(profile.metas ?? {}, null, 2),
      })
    }
  }, [open, profile?.id])

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    let metas = {}
    try { metas = JSON.parse(form.metas || '{}') } catch { metas = {} }
    await supabase.from('profiles').update({
      nome: form.nome, cargo: form.cargo, role: form.role,
      bio: form.bio, atribuicoes: form.atribuicoes, metas,
    }).eq('id', profile.id)
    setSaving(false)
    onSaved?.()
    onClose?.()
  }

  return (
    <Modal open={open} onClose={onClose} title={`Editar — ${profile?.nome ?? ''}`} size="lg">
      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Nome</label>
            <input className="input" value={form.nome ?? ''} onChange={set('nome')} />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Cargo</label>
            <input className="input" value={form.cargo ?? ''} onChange={set('cargo')} />
          </div>
        </div>
        <div>
          <label className="label-uppercase block mb-2">Role</label>
          <select className="input" value={form.role ?? 'vendedor'} onChange={set('role')}>
            {ROLE_OPT.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </div>
        <div>
          <label className="label-uppercase block mb-2">Atribuições</label>
          <textarea className="input min-h-[80px]" value={form.atribuicoes ?? ''} onChange={set('atribuicoes')} />
        </div>
        <div>
          <label className="label-uppercase block mb-1">Metas (JSON)</label>
          <p className="text-[10px] text-gray mb-2">Ex: {`{"shift_meta":4,"shift_atual":1,"shift_unidade":"vendas"}`}</p>
          <textarea className="input min-h-[80px] font-mono text-[11px]" value={form.metas ?? '{}'} onChange={set('metas')} />
        </div>
        <div className="flex gap-2 justify-end">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  )
}

// ── Modal de criação de usuário (email + senha direta) ───────────────────────
function InviteModal({ open, onClose, onSaved }) {
  const [form, setForm]     = useState({ email: '', password: '', nome: '', cargo: '', role: 'vendedor' })
  const [saving, setSaving] = useState(false)
  const [msg, setMsg]       = useState('')
  const [showPass, setShowPass] = useState(false)

  useEffect(() => {
    if (open) { setForm({ email: '', password: '', nome: '', cargo: '', role: 'vendedor' }); setMsg('') }
  }, [open])

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  async function handleCreate(e) {
    e.preventDefault()
    if (!form.email || !form.password) { setMsg('Erro: e-mail e senha são obrigatórios'); return }
    if (form.password.length < 6) { setMsg('Erro: a senha precisa ter no mínimo 6 caracteres'); return }
    setSaving(true)
    setMsg('')
    try {
      const { data, error } = await supabase.functions.invoke('create-user', {
        body: { email: form.email, password: form.password, nome: form.nome, cargo: form.cargo, role: form.role },
      })
      setSaving(false)
      // error.context tem o body real quando a função retorna não-2xx
      if (error) {
        let detail = error.message
        try {
          const body = await error.context?.json?.()
          if (body?.error) detail = body.error
        } catch { /* usa a mensagem padrão */ }
        setMsg(`Erro: ${detail}`)
        return
      }
      if (data?.error) {
        setMsg(`Erro: ${data.error}`)
        return
      }
      setMsg('✓ Usuário criado com sucesso!')
      onSaved?.()
      setTimeout(() => { setMsg(''); onClose?.() }, 1800)
    } catch (ex) {
      setSaving(false)
      setMsg(`Erro inesperado: ${ex.message}`)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Criar novo usuário" size="md">
      <form onSubmit={handleCreate} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <label className="label-uppercase block mb-2">E-mail *</label>
            <input required type="email" className="input" value={form.email} onChange={set('email')} placeholder="usuario@empresa.com" />
          </div>
          <div className="col-span-2">
            <label className="label-uppercase block mb-2">Senha *</label>
            <div className="relative">
              <input
                required
                type={showPass ? 'text' : 'password'}
                className="input pr-10"
                value={form.password}
                onChange={set('password')}
                placeholder="Mínimo 6 caracteres"
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowPass(s => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray hover:text-white text-[11px]"
              >
                {showPass ? 'ocultar' : 'mostrar'}
              </button>
            </div>
          </div>
        </div>
        <div>
          <label className="label-uppercase block mb-2">Nome completo</label>
          <input className="input" value={form.nome} onChange={set('nome')} placeholder="Nome do usuário" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Cargo</label>
            <input className="input" value={form.cargo} onChange={set('cargo')} placeholder="Ex: Vendedora" />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Role</label>
            <select className="input" value={form.role} onChange={set('role')}>
              {ROLE_OPT.map(r => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
          </div>
        </div>
        {msg && (
          <div className={`text-[12px] px-3 py-2 rounded-input border ${msg.startsWith('✓') ? 'text-green border-green/30 bg-green/10' : 'text-red border-red/30 bg-red/10'}`}>
            {msg}
          </div>
        )}
        <div className="flex gap-2 justify-end">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Criando…' : 'Criar usuário'}</button>
        </div>
      </form>
    </Modal>
  )
}
