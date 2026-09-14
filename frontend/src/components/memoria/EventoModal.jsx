/**
 * EventoModal.jsx
 * Modal universal de criar/editar evento — substitui o NovoEventoModal antigo.
 * Mostra campos extras dinâmicos baseados no tipo selecionado.
 */

import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { TIPOS_EVENTO, CATEGORIAS, tiposPorCategoria, tipoConfig } from '../../lib/eventoTipos'
import Modal from '../Modal.jsx'
import { hojeISO } from '../../lib/datas'

const VAZIO = {
  titulo: '',
  descricao: '',
  tipo: 'reuniao',
  event_date: hojeISO(),
  setor_id: '',
  responsavel_id: '',
  impacto: '',
  impacto_descricao: '',
  tags: [],
  valor: '',
  moeda: 'BRL',
  cliente: '',
  concorrente_id: '',
}

export default function EventoModal({ open, evento, setores = [], pessoas = [], concorrentes = [], onClose, onSaved }) {
  const [form, setForm] = useState(VAZIO)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [tagInput, setTagInput] = useState('')

  useEffect(() => {
    if (open) {
      setForm(evento ? {
        ...VAZIO,
        ...evento,
        tags: evento.tags ?? [],
        event_date: evento.event_date ?? VAZIO.event_date,
      } : VAZIO)
      setError('')
    }
  }, [open, evento])

  const cfg = tipoConfig(form.tipo)
  const extras = cfg.extras ?? []
  const showValor       = extras.includes('valor')
  const showCliente     = extras.includes('cliente')
  const showConcorrente = extras.includes('concorrente')

  function patch(key, value) {
    setForm(f => ({ ...f, [key]: value }))
  }

  function addTag() {
    const t = tagInput.trim().replace(/^#/, '')
    if (!t || form.tags.includes(t)) return
    setForm(f => ({ ...f, tags: [...f.tags, t] }))
    setTagInput('')
  }

  function removeTag(tag) {
    setForm(f => ({ ...f, tags: f.tags.filter(t => t !== tag) }))
  }

  async function salvar() {
    if (!form.titulo.trim()) { setError('Título é obrigatório'); return }
    if (!form.event_date)     { setError('Data é obrigatória'); return }

    setSaving(true)
    setError('')

    const payload = {
      titulo: form.titulo.trim(),
      descricao: form.descricao?.trim() || null,
      tipo: form.tipo,
      event_date: form.event_date,
      setor_id: form.setor_id || null,
      responsavel_id: form.responsavel_id || null,
      impacto: form.impacto || null,
      impacto_descricao: form.impacto_descricao?.trim() || null,
      tags: form.tags?.length ? form.tags : null,
      valor: showValor && form.valor !== '' ? Number(form.valor) : null,
      moeda: showValor ? form.moeda : null,
      cliente: showCliente ? (form.cliente?.trim() || null) : null,
      concorrente_id: showConcorrente ? (form.concorrente_id || null) : null,
    }

    const q = evento?.id
      ? supabase.from('eventos').update(payload).eq('id', evento.id)
      : supabase.from('eventos').insert(payload)

    const { error: err } = await q
    setSaving(false)

    if (err) { setError(err.message); return }
    onSaved?.()
    onClose?.()
  }

  async function excluir() {
    if (!evento?.id) return
    if (!confirm('Excluir este evento?')) return
    setSaving(true)
    await supabase.from('eventos').delete().eq('id', evento.id)
    setSaving(false)
    onSaved?.()
    onClose?.()
  }

  if (!open) return null

  return (
    <Modal open={open} onClose={onClose} size="lg" title={evento?.id ? 'Editar evento' : 'Novo evento'}>
      <div className="space-y-4">

        {/* Tipo — picker visual por categoria */}
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-2">Tipo</label>
          <div className="space-y-2">
            {Object.entries(CATEGORIAS).map(([cat, catInfo]) => (
              <div key={cat}>
                <div className="text-[10px] uppercase tracking-wider text-gray mb-1.5 ml-1">
                  {catInfo.emoji} {catInfo.label}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tiposPorCategoria(cat).map(t => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => patch('tipo', t.key)}
                      className={[
                        'text-[12px] px-2.5 py-1.5 rounded-full border transition-all',
                        form.tipo === t.key
                          ? 'border-transparent shadow-sm font-semibold'
                          : 'border-border bg-surface-2 text-gray hover:border-gray/40',
                      ].join(' ')}
                      style={form.tipo === t.key ? { background: `${t.cor}15`, color: t.cor } : {}}
                    >
                      {t.emoji} {t.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Título + data */}
        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Título *</label>
            <input
              className="input w-full"
              placeholder={`Ex: ${cfg.label}…`}
              value={form.titulo}
              onChange={e => patch('titulo', e.target.value)}
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Data *</label>
            <input
              type="date"
              className="input w-full"
              value={form.event_date}
              onChange={e => patch('event_date', e.target.value)}
            />
          </div>
        </div>

        {/* Descrição */}
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Descrição</label>
          <textarea
            className="input w-full"
            rows={3}
            placeholder="O que aconteceu?"
            value={form.descricao}
            onChange={e => patch('descricao', e.target.value)}
          />
        </div>

        {/* Concorrente vinculado (apenas tipos da cat conc) */}
        {showConcorrente && (
          <div className="p-3 bg-[#F9731608] rounded-card border border-[#F97316]/20">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-[#F97316] block mb-1.5">
              🏴‍☠️ Concorrente vinculado
            </label>
            <select
              className="input w-full"
              value={form.concorrente_id}
              onChange={e => patch('concorrente_id', e.target.value)}
            >
              <option value="">— Selecionar concorrente —</option>
              {concorrentes.map(c => (
                <option key={c.id} value={c.id}>{c.nome}{c.segmento ? ` · ${c.segmento}` : ''}</option>
              ))}
            </select>
            {concorrentes.length === 0 && (
              <p className="text-[11px] text-gray mt-1.5">
                Nenhum concorrente cadastrado. Vá em Memória → Concorrentes para adicionar.
              </p>
            )}
          </div>
        )}

        {/* Campos extras condicionais (valor + cliente) */}
        {(showValor || showCliente) && (
          <div className="grid grid-cols-3 gap-3 p-3 bg-surface-2 rounded-card border border-border">
            {showCliente && (
              <div className={showValor ? '' : 'col-span-3'}>
                <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Cliente / Empresa</label>
                <input
                  className="input w-full"
                  placeholder="Nome do cliente"
                  value={form.cliente}
                  onChange={e => patch('cliente', e.target.value)}
                />
              </div>
            )}
            {showValor && (
              <>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Valor</label>
                  <input
                    type="number"
                    step="0.01"
                    className="input w-full"
                    placeholder="0,00"
                    value={form.valor}
                    onChange={e => patch('valor', e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Moeda</label>
                  <select className="input w-full" value={form.moeda} onChange={e => patch('moeda', e.target.value)}>
                    <option value="BRL">BRL (R$)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                  </select>
                </div>
              </>
            )}
          </div>
        )}

        {/* Setor + responsável + impacto */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Setor</label>
            <select className="input w-full" value={form.setor_id} onChange={e => patch('setor_id', e.target.value)}>
              <option value="">—</option>
              {setores.map(s => <option key={s.id} value={s.id}>{s.nome}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Responsável</label>
            <select className="input w-full" value={form.responsavel_id} onChange={e => patch('responsavel_id', e.target.value)}>
              <option value="">—</option>
              {pessoas.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Impacto</label>
            <select className="input w-full" value={form.impacto} onChange={e => patch('impacto', e.target.value)}>
              <option value="">—</option>
              <option value="positivo">🟢 Positivo</option>
              <option value="neutro">⚪ Neutro</option>
              <option value="negativo">🔴 Negativo</option>
            </select>
          </div>
        </div>

        {/* Tags */}
        <div>
          <label className="text-[11px] font-semibold uppercase tracking-wide text-gray block mb-1.5">Tags</label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {form.tags.map(t => (
              <span key={t} className="inline-flex items-center gap-1 text-[11px] text-blue-light bg-blue-50 px-2 py-1 rounded-full">
                #{t}
                <button type="button" onClick={() => removeTag(t)} className="hover:text-red text-[10px]">✕</button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              className="input flex-1 text-[12px]"
              placeholder="Digite uma tag e pressione Enter"
              value={tagInput}
              onChange={e => setTagInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
            />
            <button type="button" onClick={addTag} className="btn-secondary text-[12px]">+ Adicionar</button>
          </div>
        </div>

        {/* Erro + ações */}
        {error && <div className="text-[12px] text-red bg-red/10 border border-red/20 p-2 rounded">{error}</div>}

        <div className="flex items-center justify-between gap-2 pt-2">
          {evento?.id ? (
            <button onClick={excluir} disabled={saving} className="text-[12px] text-red hover:underline">Excluir evento</button>
          ) : <div />}
          <div className="flex gap-2">
            <button onClick={onClose} disabled={saving} className="btn-secondary">Cancelar</button>
            <button onClick={salvar} disabled={saving} className="btn-primary">
              {saving ? 'Salvando…' : evento?.id ? 'Salvar alterações' : 'Criar evento'}
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
