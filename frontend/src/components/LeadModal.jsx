import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import ConfirmModal from './ConfirmModal.jsx'
import AgendarFollowupModal from './AgendarFollowupModal.jsx'
import LeadTimeline from './LeadTimeline.jsx'
import ComentarioThread from './ComentarioThread.jsx'
import IAVendasPanel from './IAVendasPanel.jsx'
import CadenciaModal from './CadenciaModal.jsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { calcLeadScore, scoreColor, scoreLabel, formatWhatsAppUrl } from '../lib/leadScore.js'

const STATUS_OPCOES = [
  { v: 'novo', l: 'Novo' },
  { v: 'contato', l: 'Contato' },
  { v: 'proposta', l: 'Proposta' },
  { v: 'negociacao', l: 'Negociação' },
  { v: 'fechado', l: 'Fechado' },
  { v: 'perdido', l: 'Perdido' },
]

const PRODUTOS = ['GROWTH TECH', 'CELERIDADE OS', 'EDU']

// Modal de criação/edição de lead + upsert do deal associado
// Props: open, onClose, onSaved, lead (opcional), deal (opcional), initialOwner (UUID), pipeline (string)
export default function LeadModal({ open, onClose, onSaved, lead, deal, initialOwner, pipeline = 'Principal', vendedores = [] }) {
  const isEdit = Boolean(lead?.id)
  const { isAdmin, isSocio, isDiretora } = useAuth()
  const podeAtribuir = isAdmin || isSocio || isDiretora
  const [activeTab, setActiveTab] = useState('dados') // 'dados' | 'atividades' | 'comentarios'
  const [cadenciaOpen, setCadenciaOpen] = useState(false)

  // Score calculado a partir do lead atual
  const score = isEdit ? calcLeadScore(lead, deal) : null
  const scoreCol = score !== null ? scoreColor(score) : null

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
    owner_id: '',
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
        owner_id: lead.owner_id ?? '',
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
        owner_id: initialOwner ?? '',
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

      // Atribuição de responsável (admin/sócio/diretora) → owner_id
      if (podeAtribuir && form.owner_id) {
        leadPayload.owner_id = form.owner_id
      }
      // Ao criar: pipeline + fallback de owner
      if (!isEdit) {
        if (!leadPayload.owner_id && initialOwner) leadPayload.owner_id = initialOwner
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

  const waUrl = formatWhatsAppUrl(form.telefone)
  const assignList = vendedores.length ? vendedores : profiles

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2 flex-wrap">
          <span>{isEdit ? 'Editar lead' : 'Novo lead'}</span>
          {score !== null && (
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-full"
              style={{ background: `${scoreCol}22`, color: scoreCol, border: `1px solid ${scoreCol}44` }}
            >
              Score {score} · {scoreLabel(score)}
            </span>
          )}
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
              style={{ background: '#25D36615', color: '#25D366', border: '1px solid #25D36644' }}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.549 4.118 1.51 5.853L.057 23.37a.75.75 0 00.927.928l5.517-1.454A11.95 11.95 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.75a9.727 9.727 0 01-4.963-1.362l-.353-.21-3.676.968.984-3.595-.23-.37A9.72 9.72 0 012.25 12C2.25 6.614 6.614 2.25 12 2.25S21.75 6.614 21.75 12 17.386 21.75 12 21.75z"/>
              </svg>
              WhatsApp
            </a>
          )}
        </div>
      }
      size="xl"
    >
      {/* Tabs (só na edição) */}
      {isEdit && (
        <div className="flex gap-1 mb-5 border-b border-border pb-3">
          {[
            { key: 'dados', label: '📋 Dados' },
            { key: 'atividades', label: '📅 Atividades' },
            { key: 'comentarios', label: '💬 Comentários' },
          ].map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={[
                'px-3 py-1.5 rounded-input text-[12px] font-semibold transition-all border',
                activeTab === t.key
                  ? 'bg-blue text-white border-blue'
                  : 'bg-surface-2 text-gray border-border hover:text-white',
              ].join(' ')}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {/* Aba Atividades */}
      {isEdit && activeTab === 'atividades' ? (
        <LeadTimeline lead={lead} />
      ) : isEdit && activeTab === 'comentarios' ? (
        <ComentarioThread entidadeTipo="lead" entidadeId={lead?.id} />
      ) : (
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Painel de IA de Vendas — só na edição */}
        {isEdit && (
          <IAVendasPanel
            lead={lead}
            deal={deal}
            followups={followups}
            onIniciarCadencia={() => setCadenciaOpen(true)}
          />
        )}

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

        {/* Responsável pelo lead (ITEM-05) — admin / sócio / diretora */}
        {podeAtribuir && (assignList.length > 0) && (
          <div>
            <label className="label-uppercase block mb-2">Responsável</label>
            <select className="input" value={form.owner_id} onChange={set('owner_id')}>
              <option value="">— sem responsável —</option>
              {assignList.map((v) => (
                <option key={v.id} value={v.id}>{v.nome}</option>
              ))}
            </select>
          </div>
        )}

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
      )} {/* fim do condicional aba dados/atividades */}

      {/* Modal aninhado de follow-up */}
      <AgendarFollowupModal
        open={followupOpen}
        onClose={() => setFollowupOpen(false)}
        onSaved={onFollowupSaved}
        lead={lead}
        profiles={profiles}
      />

      {/* Modal de cadência */}
      <CadenciaModal
        open={cadenciaOpen}
        onClose={() => setCadenciaOpen(false)}
        lead={lead}
        onAplicada={() => { setCadenciaOpen(false); onSaved?.({ lead, deal }) }}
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
