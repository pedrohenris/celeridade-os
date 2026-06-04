/**
 * AgendarFollowupModal.jsx
 * Modal especializado para agendar follow-up com um lead do CRM.
 * Cria uma tarefa tipo='crm_followup' com lead_id e responsável.
 */

import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'

const ATALHOS_DATA = [
  { label: 'Amanhã',       offset: 1 },
  { label: 'Em 3 dias',    offset: 3 },
  { label: 'Próx. semana', offset: 7 },
  { label: 'Em 15 dias',   offset: 15 },
]

const SUGESTOES = [
  '📞 Ligar para checar interesse',
  '📧 Enviar proposta',
  '📅 Agendar reunião de fechamento',
  '💬 Enviar mensagem de acompanhamento',
  '📄 Revisar contrato',
  '🎯 Apresentar solução',
]

function dataOffset(dias) {
  const d = new Date()
  d.setDate(d.getDate() + dias)
  return d.toISOString().slice(0, 10)
}

export default function AgendarFollowupModal({ open, onClose, onSaved, lead, profiles = [] }) {
  const { user } = useAuth()
  const [form, setForm] = useState({
    titulo: '',
    descricao: '',
    data_vencimento: dataOffset(3),
    responsavel: '',
    prioridade: 'media',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (open && lead) {
      setForm({
        titulo: `Follow-up: ${lead.nome}${lead.empresa ? ` (${lead.empresa})` : ''}`,
        descricao: '',
        data_vencimento: dataOffset(3),
        responsavel: lead.owner_id ?? lead.responsavel ?? user?.id ?? '',
        prioridade: lead.temperatura === 'quente' ? 'alta' : 'media',
      })
      setError('')
    }
  }, [open, lead, user])

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    if (!lead?.id) return
    setSaving(true)
    setError('')
    try {
      const payload = {
        titulo: form.titulo.trim(),
        descricao: form.descricao.trim() || null,
        tipo: 'crm_followup',
        lead_id: lead.id,
        status: 'pendente',
        prioridade: form.prioridade,
        data_vencimento: form.data_vencimento,
        responsavel: form.responsavel || null,
        criado_por: user?.id ?? null,
      }
      const { data, error: err } = await supabase
        .from('tasks').insert(payload).select().single()
      if (err) throw err
      onSaved?.(data)
      onClose?.()
    } catch (e) {
      setError(e.message || 'Erro ao agendar follow-up.')
    } finally {
      setSaving(false)
    }
  }

  if (!lead) return null

  return (
    <Modal open={open} onClose={onClose} title="📞 Agendar follow-up" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">

        {/* Banner do lead */}
        <div className="bg-[#10B981]/10 border border-[#10B981]/30 rounded-input p-3">
          <div className="text-[11px] text-gray uppercase tracking-wide mb-0.5">Lead</div>
          <div className="font-bold text-white">{lead.nome}</div>
          {lead.empresa && <div className="text-[12px] text-gray">{lead.empresa}</div>}
          <div className="flex gap-2 mt-1.5 flex-wrap">
            {lead.status && (
              <span className="text-[10px] bg-surface-2 text-gray px-1.5 py-0.5 rounded">
                {lead.status}
              </span>
            )}
            {lead.temperatura && (
              <span className="text-[10px] px-1.5 py-0.5 rounded font-semibold"
                style={{
                  background: lead.temperatura === 'quente' ? '#EF444415' : lead.temperatura === 'morno' ? '#E6B80015' : '#2222FF15',
                  color:      lead.temperatura === 'quente' ? '#EF4444' : lead.temperatura === 'morno' ? '#E6B800' : '#2222FF',
                }}>
                {lead.temperatura}
              </span>
            )}
          </div>
        </div>

        {/* Atalhos de data */}
        <div>
          <label className="label-uppercase block mb-2">Quando?</label>
          <div className="flex gap-1.5 flex-wrap mb-2">
            {ATALHOS_DATA.map(a => {
              const dataAtalho = dataOffset(a.offset)
              const ativo = form.data_vencimento === dataAtalho
              return (
                <button
                  key={a.label}
                  type="button"
                  onClick={() => setForm(f => ({ ...f, data_vencimento: dataAtalho }))}
                  className={[
                    'text-[11px] px-2.5 py-1 rounded-full border font-semibold transition-all',
                    ativo
                      ? 'bg-[#10B981] text-surface border-[#10B981]'
                      : 'bg-surface-2 text-gray border-border hover:text-white',
                  ].join(' ')}
                >{a.label}</button>
              )
            })}
          </div>
          <input
            type="date"
            className="input"
            value={form.data_vencimento}
            onChange={set('data_vencimento')}
            required
          />
        </div>

        {/* Título */}
        <div>
          <label className="label-uppercase block mb-2">O que fazer*</label>
          <input
            required
            className="input"
            value={form.titulo}
            onChange={set('titulo')}
            placeholder="Ex.: Ligar para confirmar interesse"
          />
          <div className="flex gap-1 flex-wrap mt-1.5">
            {SUGESTOES.map(s => (
              <button
                key={s}
                type="button"
                onClick={() => setForm(f => ({ ...f, titulo: s.replace(/^[^\s]+ /, '') }))}
                className="text-[10px] text-gray hover:text-[#10B981] bg-surface-2 px-1.5 py-0.5 rounded"
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {/* Notas */}
        <div>
          <label className="label-uppercase block mb-2">Notas para você lembrar</label>
          <textarea
            className="input min-h-[60px]"
            value={form.descricao}
            onChange={set('descricao')}
            placeholder="Contexto da última conversa, pendências, objeções…"
          />
        </div>

        {/* Responsável + Prioridade */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Responsável</label>
            <select className="input" value={form.responsavel} onChange={set('responsavel')}>
              <option value="">— ninguém —</option>
              {profiles.map(p => (
                <option key={p.id} value={p.id}>{p.nome ?? p.email}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Prioridade</label>
            <select className="input" value={form.prioridade} onChange={set('prioridade')}>
              <option value="baixa">↓ Baixa</option>
              <option value="media">→ Média</option>
              <option value="alta">↑ Alta</option>
              <option value="urgente">⚡ Urgente</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={saving || !form.titulo.trim()}>
            {saving ? 'Agendando…' : 'Agendar follow-up'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
