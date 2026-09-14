/**
 * OnboardingModal.jsx — editar um onboarding de cliente.
 * Edita cliente, status, SLA, data de início E as etapas (renomear, concluir,
 * reordenar, adicionar, remover). Funciona inclusive para onboardings com deal.
 */
import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'
import { hojeISO } from '../lib/datas'

const hoje = () => hojeISO()

const STATUS = [
  { v: 'iniciado', l: 'Iniciado' },
  { v: 'ativo', l: 'Ativo' },
  { v: 'pausado', l: 'Pausado' },
  { v: 'concluido', l: 'Concluído' },
  { v: 'cancelado', l: 'Cancelado' },
]

export default function OnboardingModal({ open, onClose, onSaved, onboarding }) {
  const [form, setForm] = useState({ cliente: '', status: 'iniciado', sla_dias: 30, data_inicio: hoje() })
  const [linhas, setLinhas] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open || !onboarding) return
    setForm({
      cliente: onboarding.cliente ?? '',
      status: onboarding.status ?? 'iniciado',
      sla_dias: onboarding.sla_dias ?? 30,
      data_inicio: onboarding.data_inicio ?? hoje(),
    })
    setLinhas(
      (onboarding.ets ?? [])
        .slice()
        .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
        .map((e) => ({ id: e.id, titulo: e.titulo ?? '', concluido: !!e.concluido, data_conclusao: e.data_conclusao ?? null })),
    )
    setError('')
  }, [open, onboarding])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  function addEtapa() {
    setLinhas((l) => [...l, { titulo: '', concluido: false, data_conclusao: null }])
  }
  function removeEtapa(i) {
    setLinhas((l) => l.filter((_, idx) => idx !== i))
  }
  function mover(i, dir) {
    setLinhas((l) => {
      const j = i + dir
      if (j < 0 || j >= l.length) return l
      const c = l.slice()
      ;[c[i], c[j]] = [c[j], c[i]]
      return c
    })
  }
  function setLinha(i, campo, valor) {
    setLinhas((l) => l.map((row, idx) => (idx === i ? { ...row, [campo]: valor } : row)))
  }

  async function salvar() {
    if (!onboarding?.id) return
    setSaving(true)
    setError('')
    try {
      // 1. Onboarding
      const { error: oErr } = await supabase
        .from('onboardings')
        .update({
          cliente: form.cliente.trim() || null,
          status: form.status,
          sla_dias: Number(form.sla_dias) || null,
          data_inicio: form.data_inicio || null,
        })
        .eq('id', onboarding.id)
      if (oErr) throw oErr

      // 2. Etapas — incremental, preservando ids/datas
      const limpas = linhas.filter((l) => l.titulo.trim() !== '')
      const originais = onboarding.ets ?? []
      const idsAtuais = limpas.filter((l) => l.id).map((l) => l.id)
      const removidas = originais.filter((o) => !idsAtuais.includes(o.id)).map((o) => o.id)
      if (removidas.length) {
        const { error } = await supabase.from('onboarding_etapas').delete().in('id', removidas)
        if (error) throw error
      }
      for (let i = 0; i < limpas.length; i++) {
        const l = limpas[i]
        const base = {
          titulo: l.titulo.trim(),
          ordem: i,
          concluido: !!l.concluido,
          data_conclusao: l.concluido ? l.data_conclusao || hoje() : null,
        }
        if (l.id) {
          const { error } = await supabase.from('onboarding_etapas').update(base).eq('id', l.id)
          if (error) throw error
        } else {
          const { error } = await supabase.from('onboarding_etapas').insert({ ...base, onboarding_id: onboarding.id })
          if (error) throw error
        }
      }
      toast.success('Onboarding atualizado')
      onSaved?.()
      onClose?.()
    } catch (e) {
      setError(e.message || 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  if (!onboarding) return null

  return (
    <Modal open={open} onClose={onClose} title={`Editar onboarding — ${onboarding.cliente ?? 'Cliente'}`} size="lg">
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Cliente</label>
            <input className="input" value={form.cliente} onChange={set('cliente')} />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Status</label>
            <select className="input" value={form.status} onChange={set('status')}>
              {STATUS.map((s) => (
                <option key={s.v} value={s.v}>{s.l}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Início</label>
            <input type="date" className="input" value={form.data_inicio} onChange={set('data_inicio')} />
          </div>
          <div>
            <label className="label-uppercase block mb-2">SLA (dias)</label>
            <input type="number" min="1" className="input" value={form.sla_dias} onChange={set('sla_dias')} />
          </div>
        </div>

        {/* Etapas */}
        <div className="border-t border-border pt-3">
          <div className="flex items-center justify-between mb-2">
            <label className="label-uppercase">Etapas</label>
            <button type="button" className="text-[12px] text-blue hover:underline" onClick={addEtapa}>+ adicionar etapa</button>
          </div>
          <div className="space-y-1.5">
            {linhas.length === 0 && <div className="text-[12px] text-gray">Nenhuma etapa. Adicione abaixo.</div>}
            {linhas.map((l, i) => (
              <div key={l.id ?? `novo-${i}`} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={l.concluido}
                  onChange={(e) => setLinha(i, 'concluido', e.target.checked)}
                  className="w-4 h-4 shrink-0"
                  title="Concluída"
                />
                <input
                  className="input py-1 text-[13px] flex-1"
                  value={l.titulo}
                  placeholder="Descrição da etapa"
                  onChange={(e) => setLinha(i, 'titulo', e.target.value)}
                />
                <div className="flex items-center gap-0.5 shrink-0">
                  <button type="button" className="text-gray hover:text-blue px-1" onClick={() => mover(i, -1)} title="Subir">↑</button>
                  <button type="button" className="text-gray hover:text-blue px-1" onClick={() => mover(i, 1)} title="Descer">↓</button>
                  <button type="button" className="text-red hover:underline px-1 text-[12px]" onClick={() => removeEtapa(i)} title="Remover">✕</button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {error && (
          <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">{error}</div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
          <button type="button" className="btn-primary" onClick={salvar} disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
