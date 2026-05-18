/**
 * CotacoesComparador.jsx — Tabela comparativa de cotações
 * Filtro por item do orçamento, destaque visual (melhor/pior preço)
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import Modal from '../Modal.jsx'
import { IconPlus } from '../Icons.jsx'

const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0))

const STATUS_INFO = {
  pendente:  { label: 'Pendente',  bg: 'bg-yellow/15', color: 'text-yellow' },
  aprovada:  { label: 'Aprovada',  bg: 'bg-green/15',  color: 'text-green'  },
  rejeitada: { label: 'Rejeitada', bg: 'bg-red/15',    color: 'text-red'    },
  expirada:  { label: 'Expirada',  bg: 'bg-gray/15',   color: 'text-gray'   },
}

const VAZIA = {
  fornecedor: '', contato_fornecedor: '', valor_cotado: '', prazo_entrega: '',
  condicoes_pagamento: '', observacoes: '', validade_ate: '', status: 'pendente',
  item_orcamento_id: '',
}

export default function CotacoesComparador({ projetoId }) {
  const [cotacoes, setCotacoes] = useState([])
  const [itens, setItens]       = useState([])
  const [filtroItem, setFiltroItem] = useState('todos')
  const [loading, setLoading]   = useState(true)
  const [modal, setModal]       = useState({ open: false, cotacao: null })

  useEffect(() => { load() }, [projetoId])

  async function load() {
    setLoading(true)
    const [{ data: cot }, { data: orcs }] = await Promise.all([
      supabase.from('cotacoes').select('*').eq('projeto_id', projetoId).order('created_at', { ascending: false }),
      supabase.from('orcamentos_projetos').select('id').eq('projeto_id', projetoId),
    ])
    setCotacoes(cot ?? [])
    if (orcs?.length) {
      const { data: it } = await supabase
        .from('orcamento_itens')
        .select('id, nome, tipo')
        .in('orcamento_id', orcs.map((o) => o.id))
      setItens(it ?? [])
    }
    setLoading(false)
  }

  const cotacoesFiltradas = useMemo(() => {
    if (filtroItem === 'todos') return cotacoes
    if (filtroItem === 'sem_item') return cotacoes.filter((c) => !c.item_orcamento_id)
    return cotacoes.filter((c) => c.item_orcamento_id === filtroItem)
  }, [cotacoes, filtroItem])

  // Estatísticas (melhor/pior preço dentro do filtro)
  const stats = useMemo(() => {
    if (cotacoesFiltradas.length === 0) return null
    const valores = cotacoesFiltradas.map((c) => Number(c.valor_cotado))
    return {
      min: Math.min(...valores),
      max: Math.max(...valores),
      avg: valores.reduce((a, b) => a + b, 0) / valores.length,
    }
  }, [cotacoesFiltradas])

  async function aprovarCotacao(cot) {
    // Aprova a cotação atual, rejeita as outras do mesmo item
    await supabase.from('cotacoes').update({ status: 'aprovada' }).eq('id', cot.id)
    if (cot.item_orcamento_id) {
      await supabase
        .from('cotacoes')
        .update({ status: 'rejeitada' })
        .neq('id', cot.id)
        .eq('item_orcamento_id', cot.item_orcamento_id)
        .eq('status', 'pendente')
    }
    load()
  }

  async function deletarCotacao(id) {
    if (!confirm('Excluir esta cotação?')) return
    await supabase.from('cotacoes').delete().eq('id', id)
    setCotacoes((prev) => prev.filter((c) => c.id !== id))
  }

  const itemPorId = (id) => itens.find((i) => i.id === id)

  return (
    <div className="space-y-4">
      {/* Header + filtro */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="label-uppercase mr-1">Item:</span>
          <button
            onClick={() => setFiltroItem('todos')}
            className={`badge transition-colors border ${filtroItem === 'todos' ? 'bg-blue text-surface border-blue' : 'border-border text-gray hover:text-white'}`}
          >
            Todos ({cotacoes.length})
          </button>
          {itens.map((it) => {
            const count = cotacoes.filter((c) => c.item_orcamento_id === it.id).length
            if (count === 0) return null
            return (
              <button
                key={it.id}
                onClick={() => setFiltroItem(it.id)}
                className={`badge transition-colors border ${filtroItem === it.id ? 'bg-blue text-surface border-blue' : 'border-border text-gray hover:text-white'}`}
              >
                {it.nome} ({count})
              </button>
            )
          })}
        </div>
        <button
          className="btn-primary text-[12px]"
          onClick={() => setModal({ open: true, cotacao: null })}
        >
          <IconPlus width={14} height={14} /> Nova cotação
        </button>
      </div>

      {/* Stats comparativas */}
      {stats && cotacoesFiltradas.length > 1 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="card p-3">
            <div className="label-uppercase">Melhor preço</div>
            <div className="font-display font-bold text-base text-green">{fmtBRL(stats.min)}</div>
          </div>
          <div className="card p-3">
            <div className="label-uppercase">Média</div>
            <div className="font-display font-bold text-base text-white">{fmtBRL(stats.avg)}</div>
          </div>
          <div className="card p-3">
            <div className="label-uppercase">Pior preço</div>
            <div className="font-display font-bold text-base text-red">{fmtBRL(stats.max)}</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card p-10 text-center text-gray text-sm">Carregando…</div>
      ) : cotacoesFiltradas.length === 0 ? (
        <div className="card p-10 text-center">
          <div className="text-4xl mb-2">📋</div>
          <p className="text-sm text-gray">Nenhuma cotação ainda. Adicione cotações para comparar fornecedores.</p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-2 border-b border-border">
              <tr>
                <th className="text-left px-3 py-2 label-uppercase">Item</th>
                <th className="text-left px-3 py-2 label-uppercase">Fornecedor</th>
                <th className="text-right px-3 py-2 label-uppercase">Valor</th>
                <th className="text-left px-3 py-2 label-uppercase">Prazo</th>
                <th className="text-left px-3 py-2 label-uppercase">Pagamento</th>
                <th className="text-left px-3 py-2 label-uppercase">Status</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {cotacoesFiltradas.map((cot) => {
                const valor = Number(cot.valor_cotado)
                const isMelhor = stats && cotacoesFiltradas.length > 1 && valor === stats.min
                const isPior   = stats && cotacoesFiltradas.length > 1 && valor === stats.max
                const item = itemPorId(cot.item_orcamento_id)
                const stat = STATUS_INFO[cot.status] ?? STATUS_INFO.pendente

                return (
                  <tr
                    key={cot.id}
                    className={[
                      'border-b border-border last:border-0',
                      isMelhor ? 'bg-green/5' : isPior ? 'bg-red/5' : '',
                    ].join(' ')}
                  >
                    <td className="px-3 py-2.5 text-white">{item?.nome ?? <span className="text-gray italic">sem item</span>}</td>
                    <td className="px-3 py-2.5">
                      <div className="font-bold text-white">{cot.fornecedor}</div>
                      {cot.contato_fornecedor && (
                        <div className="text-[10px] text-gray">{cot.contato_fornecedor}</div>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-display font-bold">
                      <span className={isMelhor ? 'text-green' : isPior ? 'text-red' : 'text-white'}>
                        {fmtBRL(cot.valor_cotado)}
                      </span>
                      {isMelhor && <span className="ml-1 text-[10px] text-green">★ melhor</span>}
                    </td>
                    <td className="px-3 py-2.5 text-gray">{cot.prazo_entrega ?? '—'}</td>
                    <td className="px-3 py-2.5 text-gray">{cot.condicoes_pagamento ?? '—'}</td>
                    <td className="px-3 py-2.5">
                      <span className={`badge ${stat.bg} ${stat.color}`}>{stat.label}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="flex gap-1 justify-end">
                        {cot.status === 'pendente' && (
                          <button
                            onClick={() => aprovarCotacao(cot)}
                            className="text-[10px] px-2 py-0.5 rounded-pill border border-green/40 text-green hover:bg-green/10"
                          >
                            ✓ Aprovar
                          </button>
                        )}
                        <button
                          onClick={() => setModal({ open: true, cotacao: cot })}
                          className="text-[10px] px-2 py-0.5 rounded-pill border border-border text-gray hover:text-blue hover:border-blue"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => deletarCotacao(cot.id)}
                          className="text-gray hover:text-red text-sm"
                        >✕</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <CotacaoModal
        open={modal.open}
        cotacao={modal.cotacao}
        projetoId={projetoId}
        itens={itens}
        onClose={() => setModal({ open: false, cotacao: null })}
        onSaved={() => { setModal({ open: false, cotacao: null }); load() }}
      />
    </div>
  )
}

function CotacaoModal({ open, cotacao, projetoId, itens, onClose, onSaved }) {
  const [form, setForm]     = useState(cotacao ?? VAZIA)
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState('')

  useEffect(() => {
    if (open) { setForm(cotacao ? { ...cotacao } : { ...VAZIA }); setError('') }
  }, [open, cotacao])

  async function salvar() {
    if (!form.fornecedor?.trim() || !form.valor_cotado || Number(form.valor_cotado) <= 0) {
      setError('Fornecedor e valor são obrigatórios.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        projeto_id: projetoId,
        item_orcamento_id: form.item_orcamento_id || null,
        fornecedor: form.fornecedor.trim(),
        contato_fornecedor: form.contato_fornecedor?.trim() || null,
        valor_cotado: Number(form.valor_cotado),
        prazo_entrega: form.prazo_entrega?.trim() || null,
        condicoes_pagamento: form.condicoes_pagamento?.trim() || null,
        observacoes: form.observacoes?.trim() || null,
        validade_ate: form.validade_ate || null,
        status: form.status,
      }
      if (cotacao?.id) {
        await supabase.from('cotacoes').update(payload).eq('id', cotacao.id)
      } else {
        await supabase.from('cotacoes').insert(payload)
      }
      onSaved?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={cotacao?.id ? '✎ Editar cotação' : '+ Nova cotação'} size="md">
      <div className="space-y-3">
        <select
          className="input"
          value={form.item_orcamento_id ?? ''}
          onChange={(e) => setForm((v) => ({ ...v, item_orcamento_id: e.target.value }))}
        >
          <option value="">— Cotação geral (sem item) —</option>
          {itens.map((it) => (
            <option key={it.id} value={it.id}>{it.nome}</option>
          ))}
        </select>

        <input
          className="input"
          placeholder="Fornecedor*"
          value={form.fornecedor}
          onChange={(e) => setForm((v) => ({ ...v, fornecedor: e.target.value }))}
        />

        <input
          className="input"
          placeholder="E-mail ou telefone do fornecedor"
          value={form.contato_fornecedor ?? ''}
          onChange={(e) => setForm((v) => ({ ...v, contato_fornecedor: e.target.value }))}
        />

        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            className="input"
            placeholder="Valor cotado*"
            value={form.valor_cotado}
            onChange={(e) => setForm((v) => ({ ...v, valor_cotado: e.target.value }))}
            min="0" step="0.01"
          />
          <input
            type="date"
            className="input"
            placeholder="Validade até"
            value={form.validade_ate ?? ''}
            onChange={(e) => setForm((v) => ({ ...v, validade_ate: e.target.value }))}
          />
        </div>

        <input
          className="input"
          placeholder="Prazo de entrega (ex: 15 dias úteis)"
          value={form.prazo_entrega ?? ''}
          onChange={(e) => setForm((v) => ({ ...v, prazo_entrega: e.target.value }))}
        />

        <input
          className="input"
          placeholder="Condições de pagamento (ex: 30/60/90)"
          value={form.condicoes_pagamento ?? ''}
          onChange={(e) => setForm((v) => ({ ...v, condicoes_pagamento: e.target.value }))}
        />

        <textarea
          className="input"
          placeholder="Observações"
          rows={2}
          value={form.observacoes ?? ''}
          onChange={(e) => setForm((v) => ({ ...v, observacoes: e.target.value }))}
        />

        <select
          className="input"
          value={form.status}
          onChange={(e) => setForm((v) => ({ ...v, status: e.target.value }))}
        >
          <option value="pendente">Pendente</option>
          <option value="aprovada">Aprovada</option>
          <option value="rejeitada">Rejeitada</option>
          <option value="expirada">Expirada</option>
        </select>

        {error && <div className="text-sm text-red">{error}</div>}

        <div className="flex gap-2 justify-end pt-2">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={salvar} disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
