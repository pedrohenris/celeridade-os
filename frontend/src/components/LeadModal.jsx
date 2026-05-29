import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import ConfirmModal from './ConfirmModal.jsx'
import AgendarFollowupModal from './AgendarFollowupModal.jsx'
import { supabase } from '../lib/supabase'

const STATUS_OPCOES = [
  { v: 'novo', l: 'Novo' },
  { v: 'contato', l: 'Contato' },
  { v: 'proposta', l: 'Proposta' },
  { v: 'negociacao', l: 'Negociação' },
  { v: 'fechado', l: 'Fechado' },
  { v: 'perdido', l: 'Perdido' },
]

const PRODUTOS = ['SHIFT', 'IGNITE', 'OS', 'EDU']

// Modal de criação/edição de lead + upsert do deal associado
// Props: open, onClose, onSaved, lead (opcional), deal (opcional), initialOwner (UUID), pipeline (string)
export default function LeadModal({ open, onClose, onSaved, lead, deal, initialOwner, pipeline = 'Principal' }) {
  const isEdit = Boolean(lead?.id)

  const [form, setForm] = useState({
    nome: '',
    empresa: '',
    email: '',
    telefone: '',
    website: '',
    instagram: '',
    linkedin: '',
    origem: '',
    temperatura: 'frio',
    status: 'novo',
    produto: '',
    valor: '',
  })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [error, setError] = useState('')
  const [followupOpen, setFollowupOpen] = useState(false)
  const [followups, setFollowups] = useState([])
  const [profiles, setProfiles] = useState([])

  useEffect(() => {
    if (isEdit) {
      setForm({
        nome: lead.nome ?? '',
        empresa: lead.empresa ?? '',
        email: lead.email ?? '',
        telefone: lead.telefone ?? '',
        website: lead.website ?? '',
        instagram: lead.instagram ?? '',
        linkedin: lead.linkedin ?? '',
        origem: lead.origem ?? '',
        temperatura: lead.temperatura ?? 'frio',
        status: lead.status ?? 'novo',
        produto: deal?.produto ?? '',
        valor: deal?.valor != null ? String(deal.valor) : '',
      })
    } else {
      setForm({
        nome: '',
        empresa: '',
        email: '',
        telefone: '',
        website: '',
        instagram: '',
        linkedin: '',
        origem: '',
        temperatura: 'frio',
        status: 'novo',
        produto: '',
        valor: '',
      })
    }
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead, deal, open])

  // Carrega follow-ups do lead quando edita
  useEffect(() => {
    if (!isEdit || !open) return
    let cancel = false
    ;(async () => {
      const [t, p] = await Promise.all([
        supabase.from('tasks').select('*').eq('lead_id', lead.id).eq('tipo', 'crm_followup').order('data_vencimento', { ascending: true }),
        supabase.from('profiles').select('id, nome, email'),
      ])
      if (cancel) return
      setFollowups(t.data ?? [])
      setProfiles(p.data ?? [])
    })()
    return () => { cancel = true }
  }, [lead, isEdit, open])

  async function toggleFollowup(fup) {
    const novoStatus = fup.status === 'concluido' ? 'pendente' : 'concluido'
    setFollowups(prev => prev.map(f => f.id === fup.id ? { ...f, status: novoStatus } : f))
    await supabase.from('tasks')
      .update({ status: novoStatus, data_conclusao: novoStatus === 'concluido' ? new Date().toISOString() : null })
      .eq('id', fup.id)
  }

  function onFollowupSaved(novo) {
    setFollowups(prev => [...prev, novo].sort((a, b) =>
      (a.data_vencimento ?? '').localeCompare(b.data_vencimento ?? '')
    ))
  }

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')

    try {
      // 1. Upsert do lead
      const leadPayload = {
        nome: form.nome,
        empresa: form.empresa || null,
        email: form.email || null,
        telefone: form.telefone || null,
        website: form.website || null,
        instagram: form.instagram || null,
        linkedin: form.linkedin || null,
        origem: form.origem || null,
        temperatura: form.temperatura,
        status: form.status,
        updated_at: new Date().toISOString(),
      }

      // Ao criar: anexar owner_id e pipeline
      if (!isEdit) {
        if (initialOwner) leadPayload.owner_id = initialOwner
        leadPayload.pipeline = pipeline ?? 'Principal'
      }

      const leadQuery = isEdit
        ? supabase.from('leads').update(leadPayload).eq('id', lead.id).select().single()
        : supabase.from('leads').insert(leadPayload).select().single()

      const { data: leadSaved, error: leadErr } = await leadQuery
      if (leadErr) throw new Error(leadErr.message)

      // 2. Upsert do deal associado (se produto ou valor preenchido)
      const temProduto = form.produto.trim() !== ''
      const temValor = form.valor !== '' && !Number.isNaN(Number(form.valor))

      let dealSaved = deal ?? null

      if (temProduto || temValor) {
        const dealPayload = {
          lead_id: leadSaved.id,
          titulo: `${form.produto || 'Interesse'} — ${form.empresa || form.nome}`,
          produto: form.produto || null,
          valor: temValor ? Number(form.valor) : null,
          status: deal?.status ?? 'aberto',
        }

        const dealQuery = deal?.id
          ? supabase.from('deals').update(dealPayload).eq('id', deal.id).select().single()
          : supabase.from('deals').insert(dealPayload).select().single()

        const { data, error: dealErr } = await dealQuery
        if (dealErr) throw new Error(dealErr.message)
        dealSaved = data
      }

      onSaved?.({ lead: leadSaved, deal: dealSaved })
      onClose?.()
    } catch (e) {
      setError(e.message || 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!isEdit) return
    setDeleteConfirmOpen(false)
    setDeleting(true)
    try {
      // Apaga o deal associado primeiro (FK ON DELETE SET NULL, então poderia ficar, mas limpamos)
      if (deal?.id) {
        await supabase.from('deals').delete().eq('id', deal.id)
      }
      const { error } = await supabase.from('leads').delete().eq('id', lead.id)
      if (error) throw new Error(error.message)
      onSaved?.({ lead: { ...lead, _deleted: true }, deal: null })
      onClose?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Editar lead' : 'Novo lead'} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Nome*</label>
            <input
              required
              className="input"
              value={form.nome}
              onChange={set('nome')}
              placeholder="Ex.: Ana Silva"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Empresa</label>
            <input
              className="input"
              value={form.empresa}
              onChange={set('empresa')}
              placeholder="Ex.: Acme Ltda"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">E-mail</label>
            <input
              type="email"
              className="input"
              value={form.email}
              onChange={set('email')}
              placeholder="contato@acme.com"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Telefone</label>
            <input
              className="input"
              value={form.telefone}
              onChange={set('telefone')}
              placeholder="(11) 99999-0000"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Site</label>
            <input
              className="input"
              value={form.website}
              onChange={set('website')}
              placeholder="https://empresa.com"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Instagram</label>
            <input
              className="input"
              value={form.instagram}
              onChange={set('instagram')}
              placeholder="@empresa ou URL"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">LinkedIn</label>
            <input
              className="input"
              value={form.linkedin}
              onChange={set('linkedin')}
              placeholder="URL do perfil/empresa"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Origem</label>
            <input
              className="input"
              value={form.origem}
              onChange={set('origem')}
              placeholder="Indicação, LinkedIn…"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Temperatura</label>
            <select className="input" value={form.temperatura} onChange={set('temperatura')}>
              <option value="frio">Frio</option>
              <option value="morno">Morno</option>
              <option value="quente">Quente</option>
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Status</label>
            <select className="input" value={form.status} onChange={set('status')}>
              {STATUS_OPCOES.map((s) => (
                <option key={s.v} value={s.v}>
                  {s.l}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Bloco de interesse (deal) */}
        <div className="border-t border-border pt-4">
          <div className="label-uppercase mb-3">Interesse</div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-uppercase block mb-2">Produto</label>
              <select className="input" value={form.produto} onChange={set('produto')}>
                <option value="">— selecione —</option>
                {PRODUTOS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-uppercase block mb-2">Valor estimado (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                className="input"
                value={form.valor}
                onChange={set('valor')}
                placeholder="25000"
              />
            </div>
          </div>
          <p className="text-[11px] text-gray mt-2">
            Opcional. Se preenchido, cria/atualiza o deal vinculado. Valor final é definido no
            fechamento.
          </p>
        </div>

        {/* Follow-ups (só na edição) */}
        {isEdit && (
          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between mb-2">
              <div className="label-uppercase">📞 Follow-ups</div>
              <button
                type="button"
                onClick={() => setFollowupOpen(true)}
                className="text-[11px] font-semibold text-[#10B981] hover:underline"
              >
                + Agendar novo
              </button>
            </div>
            {followups.length === 0 ? (
              <div className="text-[12px] text-gray bg-surface-2 rounded-input p-3 text-center">
                Nenhum follow-up agendado para este lead.
                <br />
                <button
                  type="button"
                  onClick={() => setFollowupOpen(true)}
                  className="text-[#10B981] font-semibold hover:underline mt-1"
                >
                  Agendar o primeiro follow-up
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                {followups.map(f => {
                  const concluido = f.status === 'concluido'
                  const hoje = new Date().toISOString().slice(0,10)
                  const atrasado = !concluido && f.data_vencimento && f.data_vencimento < hoje
                  return (
                    <div
                      key={f.id}
                      className={[
                        'flex items-center gap-2 p-2 rounded-input border text-[12px]',
                        concluido ? 'opacity-50 line-through' : '',
                        atrasado ? 'border-red/40 bg-red/5' : 'border-border bg-surface-2',
                      ].join(' ')}
                    >
                      <button
                        type="button"
                        onClick={() => toggleFollowup(f)}
                        className={[
                          'w-4 h-4 rounded border-2 shrink-0 flex items-center justify-center',
                          concluido ? 'bg-[#10B981] border-[#10B981]' : 'border-border hover:border-[#10B981]',
                        ].join(' ')}
                      >
                        {concluido && (
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                        )}
                      </button>
                      <span className={[
                        'shrink-0 font-semibold',
                        atrasado ? 'text-red' : 'text-white',
                      ].join(' ')}>
                        {f.data_vencimento ? new Date(`${f.data_vencimento}T00:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) : '—'}
                      </span>
                      <span className="flex-1 truncate text-white">{f.titulo}</span>
                      {atrasado && <span className="text-[10px] text-red font-bold">ATRASADO</span>}
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-2">
          <div>
            {isEdit && (
              <button
                type="button"
                className="text-sm text-red hover:underline"
                onClick={() => setDeleteConfirmOpen(true)}
                disabled={deleting}
              >
                {deleting ? 'Excluindo…' : 'Excluir lead'}
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>

      {/* Modal aninhado de follow-up */}
      <AgendarFollowupModal
        open={followupOpen}
        onClose={() => setFollowupOpen(false)}
        onSaved={onFollowupSaved}
        lead={lead}
        profiles={profiles}
      />

      {/* Confirmação de exclusão */}
      <ConfirmModal
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleDelete}
        title="Excluir lead"
        message={`Tem certeza que deseja excluir "${lead?.nome}"? O deal associado também será removido. Essa ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        cancelLabel="Cancelar"
        danger
        loading={deleting}
      />
    </Modal>
  )
}
