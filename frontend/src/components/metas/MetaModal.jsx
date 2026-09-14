/**
 * MetaModal.jsx — criar/editar uma meta + suas premiações (lista inline).
 */
import { useEffect, useState } from 'react'
import Modal from '../Modal.jsx'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth.jsx'
import { toast } from '../../lib/toast'
import { METRICA_UNIDADE } from '../../lib/metas.js'
import { hojeISO } from '../../lib/datas'

const TIPO_ALVO = [
  { v: 'metrica', l: 'Métrica geral (empresa)' },
  { v: 'pessoa',  l: 'Pessoa' },
  { v: 'setor',   l: 'Setor' },
  { v: 'empresa', l: 'Empresa' },
]
const METRICAS = [
  { v: 'receita_recebida', l: 'Receita recebida (caixa)' },
  { v: 'saldo_caixa',      l: 'Saldo em caixa' },
  { v: 'deals_fechados',   l: 'Contratos fechados' },
  { v: 'leads',            l: 'Leads adquiridos' },
  { v: 'manual',           l: 'Manual (eu atualizo)' },
]
const CORES = ['#2222FF', '#7C3CFF', '#19C37D', '#FFD000', '#FF4D6D', '#14B8A6', '#FF9F1C']
const TIPO_PREMIO = ['dinheiro', 'pix', 'brinde', 'outro']

const hoje = () => hojeISO()

export default function MetaModal({ open, onClose, onSaved, meta, setores = [], profiles = [] }) {
  const { user } = useAuth()
  const isEdit = Boolean(meta?.id)
  const [form, setForm] = useState(null)
  const [premios, setPremios] = useState([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    if (isEdit) {
      setForm({
        titulo: meta.titulo ?? '', descricao: meta.descricao ?? '',
        tipo_alvo: meta.tipo_alvo ?? 'metrica', alvo_id: meta.alvo_id ?? '',
        metrica: meta.metrica ?? 'receita_recebida', valor_meta: String(meta.valor_meta ?? ''),
        valor_atual_manual: String(meta.valor_atual_manual ?? ''), unidade: meta.unidade ?? 'R$',
        periodo_inicio: meta.periodo_inicio ?? hoje(), periodo_fim: meta.periodo_fim ?? '',
        cor: meta.cor ?? '#2222FF', icone: meta.icone ?? '🎯', destaque: !!meta.destaque, ativo: meta.ativo !== false,
      })
      supabase.from('meta_premiacoes').select('*').eq('meta_id', meta.id).order('created_at')
        .then(({ data }) => setPremios(data ?? []))
    } else {
      setForm({
        titulo: '', descricao: '', tipo_alvo: 'metrica', alvo_id: '',
        metrica: 'receita_recebida', valor_meta: '', valor_atual_manual: '', unidade: 'R$',
        periodo_inicio: hoje(), periodo_fim: '', cor: '#2222FF', icone: '🎯', destaque: false, ativo: true,
      })
      setPremios([])
    }
  }, [open, meta?.id])

  if (!form) return null
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  const fonteManual = form.metrica === 'manual'

  function setMetrica(e) {
    const m = e.target.value
    setForm(f => ({ ...f, metrica: m, unidade: METRICA_UNIDADE[m] ?? f.unidade }))
  }

  function addPremio() {
    setPremios(p => [...p, { _novo: true, titulo: '', beneficiario: '', tipo: 'dinheiro', valor: '', descricao: '' }])
  }
  function setPremio(i, k, v) { setPremios(p => p.map((x, idx) => idx === i ? { ...x, [k]: v } : x)) }
  function rmPremio(i) { setPremios(p => p.filter((_, idx) => idx !== i)) }

  async function salvar() {
    if (!form.titulo.trim()) { toast.error('Dê um título para a meta.'); return }
    setSaving(true)
    try {
      const payload = {
        titulo: form.titulo.trim(), descricao: form.descricao || null,
        tipo_alvo: form.tipo_alvo,
        alvo_id: (form.tipo_alvo === 'pessoa' || form.tipo_alvo === 'setor') && form.alvo_id ? form.alvo_id : null,
        metrica: form.metrica, fonte: fonteManual ? 'manual' : 'auto',
        valor_meta: Number(form.valor_meta || 0),
        valor_atual_manual: fonteManual ? Number(form.valor_atual_manual || 0) : 0,
        unidade: form.unidade || null,
        periodo_inicio: form.periodo_inicio || null, periodo_fim: form.periodo_fim || null,
        cor: form.cor, icone: form.icone, destaque: form.destaque, ativo: form.ativo,
        criado_por: user?.id ?? null,
      }
      const { data: saved, error } = isEdit
        ? await supabase.from('metas').update(payload).eq('id', meta.id).select().single()
        : await supabase.from('metas').insert(payload).select().single()
      if (error) throw error

      // Sincroniza premiações: apaga as antigas e reinsere a lista atual (lista pequena)
      await supabase.from('meta_premiacoes').delete().eq('meta_id', saved.id)
      const validas = premios.filter(p => (p.titulo ?? '').trim())
      if (validas.length) {
        await supabase.from('meta_premiacoes').insert(validas.map(p => ({
          meta_id: saved.id, titulo: p.titulo.trim(), beneficiario: p.beneficiario || null,
          tipo: p.tipo || 'dinheiro', valor: p.valor !== '' ? Number(p.valor) : null,
          descricao: p.descricao || null, entregue: !!p.entregue,
        })))
      }
      toast.success('Meta salva.')
      onSaved?.()
      onClose?.()
    } catch (e) {
      toast.error('Falha ao salvar: ' + (e.message ?? e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Editar meta' : 'Nova meta'} size="lg">
      <div className="space-y-4">
        <div>
          <label className="label-uppercase block mb-2">Título*</label>
          <input className="input" value={form.titulo} onChange={set('titulo')} placeholder="Ex.: Meta de vendas do trimestre" autoFocus />
        </div>
        <div>
          <label className="label-uppercase block mb-2">Descrição</label>
          <textarea className="input min-h-[56px]" value={form.descricao} onChange={set('descricao')} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Alvo</label>
            <select className="input" value={form.tipo_alvo} onChange={set('tipo_alvo')}>
              {TIPO_ALVO.map(t => <option key={t.v} value={t.v}>{t.l}</option>)}
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Métrica</label>
            <select className="input" value={form.metrica} onChange={setMetrica}>
              {METRICAS.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
            </select>
          </div>
        </div>

        {(form.tipo_alvo === 'pessoa' || form.tipo_alvo === 'setor') && (
          <div>
            <label className="label-uppercase block mb-2">{form.tipo_alvo === 'pessoa' ? 'Pessoa' : 'Setor'}</label>
            <select className="input" value={form.alvo_id} onChange={set('alvo_id')}>
              <option value="">— selecione —</option>
              {(form.tipo_alvo === 'pessoa' ? profiles : setores).map(o => (
                <option key={o.id} value={o.id}>{o.nome}</option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Valor da meta*</label>
            <input type="number" className="input" value={form.valor_meta} onChange={set('valor_meta')} placeholder="200000" />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Unidade</label>
            <input className="input" value={form.unidade} onChange={set('unidade')} placeholder="R$" />
          </div>
          {fonteManual && (
            <div>
              <label className="label-uppercase block mb-2">Valor atual</label>
              <input type="number" className="input" value={form.valor_atual_manual} onChange={set('valor_atual_manual')} />
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div><label className="label-uppercase block mb-2">Início</label><input type="date" className="input" value={form.periodo_inicio} onChange={set('periodo_inicio')} /></div>
          <div><label className="label-uppercase block mb-2">Fim</label><input type="date" className="input" value={form.periodo_fim} onChange={set('periodo_fim')} /></div>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="label-uppercase">Cor</span>
            {CORES.map(c => (
              <button key={c} onClick={() => setForm(f => ({ ...f, cor: c }))}
                className="w-6 h-6 rounded-full border-2 transition-transform hover:scale-110"
                style={{ background: c, borderColor: form.cor === c ? '#11121A' : 'transparent' }} />
            ))}
          </div>
          <label className="flex items-center gap-2 text-[13px] cursor-pointer">
            <input type="checkbox" className="accent-blue" checked={form.destaque} onChange={e => setForm(f => ({ ...f, destaque: e.target.checked }))} />
            ⭐ Destaque na TV
          </label>
          <label className="flex items-center gap-2 text-[13px] cursor-pointer">
            <input type="checkbox" className="accent-blue" checked={form.ativo} onChange={e => setForm(f => ({ ...f, ativo: e.target.checked }))} />
            Ativa
          </label>
        </div>

        {/* Premiações */}
        <div className="border-t border-border pt-3">
          <div className="flex items-center justify-between mb-2">
            <span className="label-uppercase">🎁 Premiações</span>
            <button onClick={addPremio} className="text-[12px] text-blue font-semibold hover:underline">+ Adicionar</button>
          </div>
          {premios.length === 0 && <div className="text-[12px] text-gray">Sem premiações. Adicione bonificações ou brindes.</div>}
          <div className="space-y-2">
            {premios.map((p, i) => (
              <div key={i} className="grid grid-cols-12 gap-2 items-center">
                <input className="input col-span-4 text-[12px]" placeholder="Título (ex: Bonificação ND)" value={p.titulo} onChange={e => setPremio(i, 'titulo', e.target.value)} />
                <input className="input col-span-3 text-[12px]" placeholder="Beneficiário" value={p.beneficiario ?? ''} onChange={e => setPremio(i, 'beneficiario', e.target.value)} />
                <select className="input col-span-2 text-[12px]" value={p.tipo} onChange={e => setPremio(i, 'tipo', e.target.value)}>
                  {TIPO_PREMIO.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <input type="number" className="input col-span-2 text-[12px]" placeholder="Valor" value={p.valor ?? ''} onChange={e => setPremio(i, 'valor', e.target.value)} />
                <button onClick={() => rmPremio(i)} className="col-span-1 text-gray hover:text-red text-center">✕</button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={salvar} disabled={saving}>{saving ? 'Salvando…' : 'Salvar meta'}</button>
        </div>
      </div>
    </Modal>
  )
}
