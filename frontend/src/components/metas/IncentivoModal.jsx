/**
 * IncentivoModal.jsx — criar/editar incentivo relâmpago + prêmios por posição.
 */
import { useEffect, useState } from 'react'
import Modal from '../Modal.jsx'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth.jsx'
import { toast } from '../../lib/toast'

const METRICAS = [
  { v: 'deals_fechados',   l: 'Contratos fechados (auto)' },
  { v: 'receita_recebida', l: 'Receita (deals ganhos) (auto)' },
  { v: 'leads',            l: 'Leads adquiridos (auto)' },
  { v: 'manual',           l: 'Manual (eu lanço por pessoa)' },
]
const TIPO_PREMIO = ['pix', 'dinheiro', 'brinde']
const MEDALHA = ['🥇', '🥈', '🥉', '🏅', '🏅']

const toLocal = (iso) => {
  if (!iso) return ''
  const d = new Date(iso); const p = n => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export default function IncentivoModal({ open, onClose, onSaved, incentivo }) {
  const { user } = useAuth()
  const isEdit = Boolean(incentivo?.id)
  const [form, setForm] = useState(null)
  const [premios, setPremios] = useState([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    const fimDefault = new Date(Date.now() + 7 * 86400000)
    if (isEdit) {
      setForm({
        titulo: incentivo.titulo ?? '', descricao: incentivo.descricao ?? '',
        metrica: incentivo.metrica ?? 'deals_fechados', alvo_quantidade: String(incentivo.alvo_quantidade ?? 2),
        unidade: incentivo.unidade ?? '',
        escopo: incentivo.escopo ?? 'individual',
        janela_inicio: toLocal(incentivo.janela_inicio), janela_fim: toLocal(incentivo.janela_fim),
        status: incentivo.status ?? 'ativo',
      })
      supabase.from('incentivo_premios').select('*').eq('incentivo_id', incentivo.id).order('posicao')
        .then(({ data }) => setPremios(data ?? []))
    } else {
      setForm({
        titulo: '', descricao: '', metrica: 'deals_fechados', alvo_quantidade: '2', unidade: '',
        escopo: 'individual', janela_inicio: toLocal(new Date()), janela_fim: toLocal(fimDefault), status: 'ativo',
      })
      setPremios([{ posicao: 1, titulo: '1º lugar', tipo: 'pix', valor: '3000', descricao: '' }])
    }
  }, [open, incentivo?.id])

  if (!form) return null
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  function addPremio() { setPremios(p => [...p, { posicao: p.length + 1, titulo: `${p.length + 1}º lugar`, tipo: 'pix', valor: '', descricao: '' }]) }
  function setP(i, k, v) { setPremios(p => p.map((x, idx) => idx === i ? { ...x, [k]: v } : x)) }
  function rmP(i) { setPremios(p => p.filter((_, idx) => idx !== i).map((x, idx) => ({ ...x, posicao: idx + 1 }))) }

  async function salvar() {
    if (!form.titulo.trim()) { toast.error('Dê um título ao incentivo.'); return }
    setSaving(true)
    try {
      const payload = {
        titulo: form.titulo.trim(), descricao: form.descricao || null, metrica: form.metrica,
        unidade: form.metrica === 'manual' ? (form.unidade?.trim() || null) : null,
        alvo_quantidade: Number(form.alvo_quantidade || 1), escopo: form.escopo,
        janela_inicio: form.janela_inicio ? new Date(form.janela_inicio).toISOString() : new Date().toISOString(),
        janela_fim: form.janela_fim ? new Date(form.janela_fim).toISOString() : null,
        status: form.status, criado_por: user?.id ?? null,
      }
      const { data: saved, error } = isEdit
        ? await supabase.from('incentivos').update(payload).eq('id', incentivo.id).select().single()
        : await supabase.from('incentivos').insert(payload).select().single()
      if (error) throw error

      await supabase.from('incentivo_premios').delete().eq('incentivo_id', saved.id)
      const validos = premios.filter(p => (p.titulo ?? '').trim())
      if (validos.length) {
        await supabase.from('incentivo_premios').insert(validos.map((p, i) => ({
          incentivo_id: saved.id, posicao: i + 1, titulo: p.titulo.trim(),
          tipo: p.tipo || 'pix', valor: p.valor !== '' ? Number(p.valor) : null, descricao: p.descricao || null,
        })))
      }
      toast.success('Incentivo salvo.')
      onSaved?.(); onClose?.()
    } catch (e) {
      toast.error('Falha ao salvar: ' + (e.message ?? e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Editar incentivo' : 'Novo incentivo relâmpago'} size="lg">
      <div className="space-y-4">
        <div>
          <label className="label-uppercase block mb-2">Título*</label>
          <input className="input" value={form.titulo} onChange={set('titulo')} placeholder="Ex.: Quem fechar 2 contratos primeiro" autoFocus />
        </div>
        <div>
          <label className="label-uppercase block mb-2">Descrição / regra</label>
          <textarea className="input min-h-[56px]" value={form.descricao} onChange={set('descricao')} placeholder="Ex.: O primeiro vendedor a fechar 2 contratos nesta semana ganha." />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Métrica</label>
            <select className="input" value={form.metrica} onChange={set('metrica')}>
              {METRICAS.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Meta (qtd)</label>
            <input type="number" className="input" value={form.alvo_quantidade} onChange={set('alvo_quantidade')} />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Status</label>
            <select className="input" value={form.status} onChange={set('status')}>
              <option value="ativo">Ativo</option>
              <option value="encerrado">Encerrado</option>
            </select>
          </div>
        </div>

        {form.metrica === 'manual' && (
          <div>
            <label className="label-uppercase block mb-2">Unidade (o que conta)</label>
            <input className="input" value={form.unidade} onChange={set('unidade')} placeholder="Ex.: reuniões, propostas, no-show" />
            <p className="text-[11px] text-gray mt-1">Métrica manual: você lança o número de cada pessoa no card do incentivo (não é automático).</p>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div><label className="label-uppercase block mb-2">Início</label><input type="datetime-local" className="input" value={form.janela_inicio} onChange={set('janela_inicio')} /></div>
          <div><label className="label-uppercase block mb-2">Fim (countdown)</label><input type="datetime-local" className="input" value={form.janela_fim} onChange={set('janela_fim')} /></div>
        </div>

        {/* Prêmios por posição */}
        <div className="border-t border-border pt-3">
          <div className="flex items-center justify-between mb-2">
            <span className="label-uppercase">🏆 Prêmios por posição</span>
            <button onClick={addPremio} className="text-[12px] text-blue font-semibold hover:underline">+ Adicionar</button>
          </div>
          <div className="space-y-2">
            {premios.map((p, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-1 text-center text-lg">{MEDALHA[i] ?? `${i + 1}º`}</div>
                <input className="input col-span-4 text-[12px]" placeholder={`${i + 1}º lugar`} value={p.titulo} onChange={e => setP(i, 'titulo', e.target.value)} />
                <select className="input col-span-3 text-[12px]" value={p.tipo} onChange={e => setP(i, 'tipo', e.target.value)}>
                  {TIPO_PREMIO.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <input type="number" className="input col-span-3 text-[12px]" placeholder="Valor (R$)" value={p.valor ?? ''} onChange={e => setP(i, 'valor', e.target.value)} />
                <button onClick={() => rmP(i)} className="col-span-1 text-gray hover:text-red text-center">✕</button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={salvar} disabled={saving}>{saving ? 'Salvando…' : 'Salvar incentivo'}</button>
        </div>
      </div>
    </Modal>
  )
}
