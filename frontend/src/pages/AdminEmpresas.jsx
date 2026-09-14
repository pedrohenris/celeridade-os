/**
 * AdminEmpresas.jsx — Painel de super-admin (AI Start) para provisionar tenants.
 * Lista empresas e cria nova empresa + convida o dono (Edge Function provisionar-empresa).
 */
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import Modal from '../components/Modal.jsx'
import { IconPlus } from '../components/Icons.jsx'
import { trocarPara } from '../components/TrocarEmpresa.jsx'

const PLANO_LABEL = { trial: 'Trial', essencial: 'Essencial', growth: 'Growth', enterprise: 'Enterprise', nd: 'ND (parceria Nathalia)' }
const STATUS_BADGE = {
  ativa: 'bg-green/15 text-green', trial: 'bg-yellow/15 text-yellow', suspensa: 'bg-red/15 text-red',
}

export default function AdminEmpresas() {
  const { isSuperAdmin } = useAuth()
  const [empresas, setEmpresas] = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal] = useState(false)
  const [form, setForm] = useState({ empresa_nome: '', owner_nome: '', owner_email: '', plano: 'growth' })
  const [saving, setSaving] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    // Vem tudo da RPC. Contar usuários com um select em `profiles` parou de
    // funcionar quando a tabela passou a ser isolada por tenant: só voltariam
    // os perfis da empresa ativa, e as outras apareceriam com zero usuário.
    const { data, error } = await supabase.rpc('empresas_disponiveis')
    if (error) toast.error('Falha ao carregar empresas: ' + error.message)
    setEmpresas(data ?? [])
    setLoading(false)
  }

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  async function provisionar() {
    if (!form.empresa_nome.trim() || !form.owner_email.trim()) {
      toast.error('Informe o nome da empresa e o e-mail do dono.'); return
    }
    setSaving(true)
    try {
      const { data, error } = await supabase.functions.invoke('provisionar-empresa', {
        body: {
          empresa_nome: form.empresa_nome.trim(),
          owner_nome: form.owner_nome.trim(),
          owner_email: form.owner_email.trim(),
          plano: form.plano,
        },
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      toast.success(`Empresa criada! Convite enviado para ${form.owner_email}.`)
      setModal(false)
      setForm({ empresa_nome: '', owner_nome: '', owner_email: '', plano: 'growth' })
      load()
    } catch (e) {
      toast.error('Falha ao provisionar: ' + (e.message ?? e))
    } finally {
      setSaving(false)
    }
  }

  if (!isSuperAdmin) {
    return <div className="card p-8 text-center text-gray">Acesso restrito ao super-admin.</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl">Empresas (tenants)</h2>
          <p className="text-sm text-gray">
            Provisione novas empresas-cliente e escolha em qual delas você está trabalhando.
            O sistema inteiro passa a mostrar só os dados da empresa em que você entrou.
          </p>
        </div>
        <button className="btn-primary" onClick={() => setModal(true)}>
          <IconPlus width={14} height={14} /> Nova empresa
        </button>
      </div>

      {loading ? (
        <div className="card h-48 animate-pulse" />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-[13px] min-w-[640px]">
              <thead className="bg-surface-2 text-gray">
                <tr>
                  <th className="text-left px-4 py-2.5 label-uppercase font-normal">Empresa</th>
                  <th className="text-left px-4 py-2.5 label-uppercase font-normal">Plano</th>
                  <th className="text-center px-4 py-2.5 label-uppercase font-normal">Status</th>
                  <th className="text-center px-4 py-2.5 label-uppercase font-normal">Usuários</th>
                  <th className="text-right px-4 py-2.5 label-uppercase font-normal">Criada em</th>
                  <th className="text-right px-4 py-2.5 label-uppercase font-normal">Contexto</th>
                </tr>
              </thead>
              <tbody>
                {empresas.map(e => (
                  <tr key={e.id} className="border-t border-border hover:bg-surface-2/50">
                    <td className="px-4 py-3 font-semibold">{e.nome}</td>
                    <td className="px-4 py-3 text-gray">{PLANO_LABEL[e.plano] ?? e.plano}</td>
                    <td className="px-4 py-3 text-center"><span className={`badge ${STATUS_BADGE[e.status] ?? 'bg-surface-2 text-gray'}`}>{e.status}</span></td>
                    <td className="px-4 py-3 text-center">{e.usuarios ?? 0}</td>
                    <td className="px-4 py-3 text-right text-gray">{e.created_at ? new Date(e.created_at).toLocaleDateString('pt-BR') : '—'}</td>
                    <td className="px-4 py-3 text-right">
                      {e.ativa ? (
                        <span className="badge bg-blue/12 text-blue">você está aqui</span>
                      ) : (
                        <button className="text-[12.5px] text-blue hover:underline"
                                onClick={() => trocarPara(e.id, e.nome)}>entrar →</button>
                      )}
                    </td>
                  </tr>
                ))}
                {empresas.length === 0 && (
                  <tr><td colSpan="6" className="px-4 py-10 text-center text-gray">Nenhuma empresa ainda.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title="Nova empresa (provisionar tenant)" size="md">
        <div className="space-y-4">
          <div>
            <label className="label-uppercase block mb-2">Nome da empresa*</label>
            <input className="input" value={form.empresa_nome} onChange={set('empresa_nome')} placeholder="Ex.: Acme Ltda" autoFocus />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-uppercase block mb-2">Nome do dono</label>
              <input className="input" value={form.owner_nome} onChange={set('owner_nome')} placeholder="Ex.: João Silva" />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Plano</label>
              <select className="input" value={form.plano} onChange={set('plano')}>
                <option value="nd">ND — parceria Nathalia</option>
                <option value="trial">Trial</option>
                <option value="essencial">Essencial</option>
                <option value="growth">Growth</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
          </div>
          <div>
            <label className="label-uppercase block mb-2">E-mail do dono (admin)*</label>
            <input type="email" className="input" value={form.owner_email} onChange={set('owner_email')} placeholder="dono@acme.com" />
            <p className="text-[11px] text-gray mt-1">Um convite será enviado para esse e-mail. Ao aceitar, ele vira admin da empresa.</p>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button className="btn-secondary" onClick={() => setModal(false)}>Cancelar</button>
            <button className="btn-primary" onClick={provisionar} disabled={saving}>{saving ? 'Provisionando…' : 'Criar e convidar'}</button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
