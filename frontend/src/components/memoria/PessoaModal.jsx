/**
 * PessoaModal.jsx
 * Modal de criar/editar pessoa + mostra eventos relacionados a ela.
 * Pessoas com lead_id são read-only nos campos sincronizados do CRM.
 */

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { toast } from '../../lib/toast'
import { CATEGORIAS_PESSOA, categoriaPessoaConfig } from '../../lib/eventoTipos'
import Modal from '../Modal.jsx'
import EventoCard from './EventoCard.jsx'

const VAZIO = {
  nome: '',
  email: '',
  telefone: '',
  empresa: '',
  cargo: '',
  categoria: 'outro',
  setor_id: '',
  notas: '',
  ativo: true,
}

export default function PessoaModal({ open, pessoa, setores = [], eventos = [], onClose, onSaved }) {
  const [form, setForm] = useState(VAZIO)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const isFromCRM = !!pessoa?.lead_id
  const cfg = categoriaPessoaConfig(form.categoria)

  // Eventos dessa pessoa
  const eventosDaPessoa = eventos.filter(e => e.responsavel_id === pessoa?.id)

  useEffect(() => {
    if (open) {
      setForm(pessoa ? {
        ...VAZIO,
        ...pessoa,
        setor_id: pessoa.setor_id ?? '',
      } : VAZIO)
      setError('')
    }
  }, [open, pessoa])

  function patch(key, value) {
    setForm(f => ({ ...f, [key]: value }))
  }

  async function salvar() {
    if (!form.nome.trim()) { setError('Nome é obrigatório'); return }

    setSaving(true)
    setError('')

    const payload = {
      nome: form.nome.trim(),
      email: form.email?.trim() || null,
      telefone: form.telefone?.trim() || null,
      empresa: form.empresa?.trim() || null,
      cargo: form.cargo?.trim() || null,
      categoria: form.categoria,
      setor_id: form.setor_id || null,
      notas: form.notas?.trim() || null,
      ativo: form.ativo,
    }

    const q = pessoa?.id
      ? supabase.from('pessoas').update(payload).eq('id', pessoa.id)
      : supabase.from('pessoas').insert(payload)

    const { error: err } = await q
    setSaving(false)

    if (err) { setError(err.message); return }
    onSaved?.()
    onClose?.()
  }

  async function excluir() {
    if (!pessoa?.id) return
    if (isFromCRM) {
      toast.info('Esta pessoa foi criada automaticamente a partir de um lead do CRM. Para removê-la, exclua o lead correspondente.')
      return
    }
    if (!confirm('Excluir esta pessoa?')) return
    setSaving(true)
    await supabase.from('pessoas').delete().eq('id', pessoa.id)
    setSaving(false)
    onSaved?.()
    onClose?.()
  }

  if (!open) return null

  return (
    <Modal open={open} onClose={onClose} size="lg" title={pessoa?.id ? 'Editar pessoa' : 'Nova pessoa'}>
      <div className="space-y-4">

        {/* Banner CRM */}
        {isFromCRM && (
          <div className="text-[11px] text-blue-light bg-blue-50 border border-blue-200 p-2.5 rounded flex items-center gap-2">
            <span>↻</span>
            <div>Sincronizado automaticamente do CRM. Nome, e-mail, telefone, empresa e categoria são atualizados conforme o lead.</div>
          </div>
        )}

        {/* Categoria — picker visual */}
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-2">Categoria</label>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(CATEGORIAS_PESSOA).map(([key, info]) => {
              const active = form.categoria === key
              return (
                <button
                  key={key}
                  type="button"
                  disabled={isFromCRM && key !== 'lead' && key !== 'cliente'}
                  onClick={() => patch('categoria', key)}
                  className={[
                    'text-[12px] px-3 py-1.5 rounded-full border font-semibold transition-all',
                    active ? 'border-transparent' : 'bg-surface-2 text-gray border-border hover:text-[#0F172A]',
                    (isFromCRM && key !== 'lead' && key !== 'cliente') ? 'opacity-30 cursor-not-allowed' : '',
                  ].join(' ')}
                  style={active ? { background: `${info.cor}15`, color: info.cor, borderColor: `${info.cor}40` } : {}}
                  title={info.desc}
                >
                  {info.emoji} {info.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Nome + Empresa */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Nome *</label>
            <input
              className="input w-full"
              placeholder="Nome completo"
              value={form.nome}
              onChange={e => patch('nome', e.target.value)}
              disabled={isFromCRM}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Empresa</label>
            <input
              className="input w-full"
              placeholder="Onde trabalha"
              value={form.empresa ?? ''}
              onChange={e => patch('empresa', e.target.value)}
              disabled={isFromCRM}
            />
          </div>
        </div>

        {/* Email + Telefone */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">E-mail</label>
            <input
              type="email"
              className="input w-full"
              placeholder="nome@empresa.com"
              value={form.email ?? ''}
              onChange={e => patch('email', e.target.value)}
              disabled={isFromCRM}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Telefone</label>
            <input
              className="input w-full"
              placeholder="(11) 99999-9999"
              value={form.telefone ?? ''}
              onChange={e => patch('telefone', e.target.value)}
              disabled={isFromCRM}
            />
          </div>
        </div>

        {/* Cargo + Setor */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Cargo</label>
            <input
              className="input w-full"
              placeholder="CEO, Designer, etc."
              value={form.cargo ?? ''}
              onChange={e => patch('cargo', e.target.value)}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Setor (interno)</label>
            <select className="input w-full" value={form.setor_id} onChange={e => patch('setor_id', e.target.value)}>
              <option value="">—</option>
              {setores.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
        </div>

        {/* Notas */}
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Notas</label>
          <textarea
            className="input w-full"
            rows={3}
            placeholder="Observações livres sobre essa pessoa"
            value={form.notas ?? ''}
            onChange={e => patch('notas', e.target.value)}
          />
        </div>

        {/* Eventos relacionados (read-only) */}
        {pessoa?.id && eventosDaPessoa.length > 0 && (
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-gray mb-2">
              📅 Eventos relacionados ({eventosDaPessoa.length})
            </div>
            <div className="max-h-60 overflow-y-auto space-y-1 pr-1">
              {eventosDaPessoa.slice(0, 10).map(ev => (
                <EventoCard key={ev.id} evento={ev} />
              ))}
              {eventosDaPessoa.length > 10 && (
                <div className="text-[11px] text-gray text-center mt-2">… e mais {eventosDaPessoa.length - 10}</div>
              )}
            </div>
          </div>
        )}

        {/* Erro + ações */}
        {error && <div className="text-[12px] text-red bg-red/10 border border-red/20 p-2 rounded">{error}</div>}

        <div className="flex items-center justify-between gap-2 pt-2">
          {pessoa?.id ? (
            <button
              onClick={excluir}
              disabled={saving || isFromCRM}
              className={`text-[12px] hover:underline ${isFromCRM ? 'text-gray cursor-not-allowed' : 'text-red'}`}
              title={isFromCRM ? 'Excluir pelo CRM' : ''}
            >Excluir pessoa</button>
          ) : <div />}
          <div className="flex gap-2">
            <button onClick={onClose} disabled={saving} className="btn-secondary">Cancelar</button>
            <button onClick={salvar} disabled={saving} className="btn-primary">
              {saving ? 'Salvando…' : pessoa?.id ? 'Salvar alterações' : 'Criar pessoa'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
