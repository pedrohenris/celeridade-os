/**
 * MotivoPerdaModal.jsx — formulário OBRIGATÓRIO ao mover um lead para
 * "Perdido" ou "Congelado". Captura o diagnóstico da perda (dado de ouro para
 * qualificar o pipeline) em lead_perda_diagnostico + move o lead de fato.
 *
 * A movimentação só acontece ao SALVAR — se o usuário cancelar, o lead não sai
 * da coluna atual (garante o "tem que preencher").
 *
 * Props: open, lead, tipo ('perdido'|'congelado'), dealId, onClose, onSaved
 */
import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import { registrarAtividade } from '../lib/leadScore.js'
import { marcarLeadComoPerdido } from '../lib/dealAutomation'

const CATEGORIAS = [['preco', 'Preço'], ['timing', 'Timing'], ['confianca', 'Confiança'], ['prioridade', 'Prioridade'], ['fit', 'Falta de fit']]
const FECHAMENTO = [['disse_nao', 'Disse "não"'], ['sumiu', 'Só sumiu']]
const OBJECAO    = [['verdadeira', 'Era verdadeira'], ['educada', 'Recusa educada']]
const ICP        = [['sim', 'Sim'], ['parcial', 'Em parte'], ['nao', 'Não']]

const vazio = { motivo_declarado: '', motivo_real: '', categoria: '', fechamento: '', objecao: '', comparou_concorrente: '', era_icp: '' }

function Seg({ opcoes, valor, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {opcoes.map(([k, label]) => (
        <button
          key={k}
          type="button"
          onClick={() => onChange(k)}
          className={[
            'px-3 py-2 rounded-input border text-[12px] font-semibold transition-colors',
            valor === k ? 'bg-blue text-white border-blue' : 'bg-surface-2 text-gray border-border hover:text-white',
          ].join(' ')}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

function Campo({ label, obrigatorio, children, dica }) {
  return (
    <div>
      <label className="label-uppercase block mb-1.5">{label}{obrigatorio && <span className="text-red"> *</span>}</label>
      {dica && <p className="text-[11px] text-gray mb-2 -mt-1">{dica}</p>}
      {children}
    </div>
  )
}

export default function MotivoPerdaModal({ open, lead, tipo = 'perdido', dealId, onClose, onSaved }) {
  const { user } = useAuth()
  const [form, setForm] = useState(vazio)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => { if (open) { setForm(vazio); setError('') } }, [open, lead?.id])

  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))
  const isCongelado = tipo === 'congelado'

  async function salvar() {
    // Obrigatórios: o essencial pra o dado ser útil na análise
    if (!form.motivo_declarado.trim() || !form.categoria || !form.fechamento || !form.objecao || !form.era_icp) {
      setError('Preencha os campos obrigatórios (*).')
      return
    }
    setSaving(true); setError('')
    try {
      // 1. Grava o diagnóstico
      const { error: e1 } = await supabase.from('lead_perda_diagnostico').insert({
        lead_id: lead.id,
        tipo,
        motivo_declarado: form.motivo_declarado.trim(),
        motivo_real: form.motivo_real.trim() || null,
        categoria: form.categoria,
        fechamento: form.fechamento,
        objecao: form.objecao,
        comparou_concorrente: form.comparou_concorrente.trim() || null,
        era_icp: form.era_icp,
        criado_por: user?.id ?? null,
      })
      if (e1) throw new Error(e1.message)

      // 2. Move o lead de fato
      if (isCongelado) {
        const { error: e2 } = await supabase.from('leads')
          .update({ status: 'congelado', updated_at: new Date().toISOString() })
          .eq('id', lead.id)
        if (e2) throw new Error(e2.message)
      } else {
        await marcarLeadComoPerdido({ leadId: lead.id, dealId, motivo: form.motivo_declarado.trim() })
      }

      // 3. Timeline
      const catLabel = (CATEGORIAS.find(([k]) => k === form.categoria) || [])[1] || form.categoria
      await registrarAtividade(supabase, {
        leadId: lead.id,
        tipo: 'status_change',
        descricao: `Movido para ${isCongelado ? 'Congelado' : 'Perdido'} — ${catLabel}`,
        meta: { tipo, categoria: form.categoria, era_icp: form.era_icp, objecao: form.objecao },
        userId: user?.id,
      })

      toast.success(isCongelado ? 'Lead congelado com diagnóstico' : 'Lead marcado como perdido com diagnóstico')
      onSaved?.()
    } catch (e) {
      setError(e.message || 'Falha ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  if (!open || !lead) return null

  return (
    <Modal open={open} onClose={saving ? undefined : onClose} title={`Por que ${isCongelado ? 'congelar' : 'perder'} este lead?`} size="lg">
      <div className="mb-4 p-2.5 rounded-input bg-surface-2 border border-border text-[12px]">
        <span className="text-gray">Lead:</span> <span className="font-semibold">{lead.nome}</span>
        {lead.empresa && <span className="text-gray"> · {lead.empresa}</span>}
        <span className="ml-2 text-gray">— o registro alimenta a análise do pipeline.</span>
      </div>

      <div className="space-y-4">
        <Campo label="Motivo declarado pelo lead" obrigatorio dica="O que ELE disse (com as palavras dele).">
          <textarea className="input min-h-[54px]" value={form.motivo_declarado} onChange={(e) => set('motivo_declarado')(e.target.value)} placeholder='Ex.: "Não é o momento, vamos rever ano que vem."' />
        </Campo>

        <Campo label="Motivo real por trás da perda (segundo você)" dica="A sua leitura do que travou de verdade.">
          <textarea className="input min-h-[54px]" value={form.motivo_real} onChange={(e) => set('motivo_real')(e.target.value)} placeholder="Ex.: falta de prioridade interna; decisor não comprou a ideia." />
        </Campo>

        <Campo label="Categoria da perda" obrigatorio>
          <Seg opcoes={CATEGORIAS} valor={form.categoria} onChange={set('categoria')} />
        </Campo>

        <div className="grid sm:grid-cols-2 gap-4">
          <Campo label='Disse "não" ou só sumiu?' obrigatorio>
            <Seg opcoes={FECHAMENTO} valor={form.fechamento} onChange={set('fechamento')} />
          </Campo>
          <Campo label="A objeção era..." obrigatorio dica="Verdadeira ou jeito educado de recusar?">
            <Seg opcoes={OBJECAO} valor={form.objecao} onChange={set('objecao')} />
          </Campo>
        </div>

        <Campo label="Comparou com outra opção? Qual?" dica="Deixe em branco se não comparou com ninguém.">
          <input className="input" value={form.comparou_concorrente} onChange={(e) => set('comparou_concorrente')(e.target.value)} placeholder="Ex.: concorrente X, solução interna, fazer nada…" />
        </Campo>

        <Campo label="Esse lead realmente era o seu ICP?" obrigatorio>
          <Seg opcoes={ICP} valor={form.era_icp} onChange={set('era_icp')} />
        </Campo>

        {error && <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">{error}</div>}

        <div className="flex justify-end gap-2 pt-2 border-t border-border">
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
          <button type="button" className="btn-primary" onClick={salvar} disabled={saving}>
            {saving ? 'Salvando…' : (isCongelado ? 'Congelar lead' : 'Marcar como perdido')}
          </button>
        </div>
      </div>
    </Modal>
  )
}
