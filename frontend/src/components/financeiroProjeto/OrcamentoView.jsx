/**
 * OrcamentoView.jsx — Visão principal do orçamento do projeto
 * - Cria orçamento se não existir
 * - Lista itens agrupados por categoria
 * - Mostra distribuição por tipo (mini bar chart)
 * - Status do orçamento (aprovado/rascunho/etc)
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import ItemOrcamentoCard from './ItemOrcamentoCard.jsx'
import AdicionarItemModal from './AdicionarItemModal.jsx'
import { IconPlus } from '../Icons.jsx'
import { fmtBRL } from '../../lib/formatters'

const STATUS_BADGE = {
  rascunho:    { label: 'Rascunho',    bg: 'bg-gray/15',   color: 'text-gray'   },
  em_revisao:  { label: 'Em revisão',  bg: 'bg-yellow/15', color: 'text-yellow' },
  aprovado:    { label: 'Aprovado',    bg: 'bg-green/15',  color: 'text-green'  },
  rejeitado:   { label: 'Rejeitado',   bg: 'bg-red/15',    color: 'text-red'    },
}

const TIPO_COR = {
  equipamento: '#3B82F6',
  servico:     '#7C3AED',
  material:    '#FDAB3D',
  outro:       '#64748B',
}

export default function OrcamentoView({ projetoId }) {
  const [orcamentos, setOrcamentos] = useState([])
  const [orcamento, setOrcamento] = useState(null)
  const [itens, setItens]         = useState([])
  const [loading, setLoading]     = useState(true)
  const [itemModal, setItemModal] = useState({ open: false, item: null })

  useEffect(() => { load() }, [projetoId])

  async function load() {
    setLoading(true)
    // Carrega TODOS os orçamentos do projeto (um projeto pode ter vários)
    const { data: orcs } = await supabase
      .from('orcamentos_projetos')
      .select('*')
      .eq('projeto_id', projetoId)
      .order('created_at', { ascending: true })

    let lista = orcs ?? []
    if (lista.length === 0) {
      const { data: novo } = await supabase
        .from('orcamentos_projetos')
        .insert({ projeto_id: projetoId, titulo: 'Orçamento principal', status: 'rascunho' })
        .select()
        .single()
      if (novo) lista = [novo]
    }
    setOrcamentos(lista)

    // Mantém a seleção atual (se ainda existir) ou escolhe o 1º (mais antigo = principal)
    const atualId = orcamento?.id
    const selecionado = lista.find(o => o.id === atualId) ?? lista[0] ?? null
    setOrcamento(selecionado)

    if (selecionado) {
      const { data: it } = await supabase
        .from('orcamento_itens')
        .select('*')
        .eq('orcamento_id', selecionado.id)
        .order('created_at')
      setItens(it ?? [])
    } else {
      setItens([])
    }
    setLoading(false)
  }

  // Troca o orçamento exibido (carrega os itens dele)
  async function selecionarOrcamento(orc) {
    if (orc.id === orcamento?.id) return
    setOrcamento(orc)
    const { data: it } = await supabase
      .from('orcamento_itens')
      .select('*')
      .eq('orcamento_id', orc.id)
      .order('created_at')
    setItens(it ?? [])
  }

  // Cria um novo orçamento no projeto
  async function criarOrcamento() {
    const titulo = prompt('Nome do novo orçamento:', 'Novo orçamento')
    if (!titulo) return
    const { data: novo } = await supabase
      .from('orcamentos_projetos')
      .insert({ projeto_id: projetoId, titulo: titulo.trim(), status: 'rascunho' })
      .select()
      .single()
    if (novo) {
      setOrcamentos(prev => [...prev, novo])
      setOrcamento(novo)
      setItens([])
    }
  }

  // Recalcula valor_total do orçamento sempre que itens mudam
  useEffect(() => {
    if (!orcamento?.id) return
    const total = itens.reduce((s, i) => s + (i.quantidade ?? 1) * Number(i.valor_unitario ?? 0), 0)
    if (Number(orcamento.valor_total) !== total) {
      supabase.from('orcamentos_projetos')
        .update({ valor_total: total })
        .eq('id', orcamento.id)
        .then(() => setOrcamento((v) => ({ ...v, valor_total: total })))
    }
  }, [itens, orcamento?.id])

  // Agrupamento por categoria
  const grupos = useMemo(() => {
    const map = {}
    for (const it of itens) {
      const key = it.categoria || 'Sem categoria'
      if (!map[key]) map[key] = []
      map[key].push(it)
    }
    return map
  }, [itens])

  // Distribuição por tipo
  const distribTipo = useMemo(() => {
    const map = { equipamento: 0, servico: 0, material: 0, outro: 0 }
    for (const it of itens) {
      const t = it.tipo ?? 'outro'
      map[t] = (map[t] || 0) + (it.quantidade ?? 1) * Number(it.valor_unitario ?? 0)
    }
    return map
  }, [itens])

  const totalGeral = Object.values(distribTipo).reduce((a, b) => a + b, 0)

  async function atualizarStatus(novo) {
    await supabase.from('orcamentos_projetos').update({ status: novo }).eq('id', orcamento.id)
    setOrcamento((v) => ({ ...v, status: novo }))
  }

  async function deletarItem(id) {
    if (!confirm('Excluir este item?')) return
    await supabase.from('orcamento_itens').delete().eq('id', id)
    setItens((prev) => prev.filter((i) => i.id !== id))
  }

  function onItemSaved(item) {
    setItens((prev) => {
      const idx = prev.findIndex((i) => i.id === item.id)
      return idx >= 0 ? prev.map((i) => (i.id === item.id ? item : i)) : [...prev, item]
    })
  }

  if (loading) return <div className="card p-10 text-center text-gray text-sm">Carregando orçamento…</div>
  if (!orcamento) return <div className="card p-10 text-center text-gray text-sm">Erro ao carregar orçamento.</div>

  const statusBadge = STATUS_BADGE[orcamento.status] ?? STATUS_BADGE.rascunho

  return (
    <div className="space-y-5">
      {/* Seletor de orçamentos — um projeto pode ter vários */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="label-uppercase mr-1">Orçamentos:</span>
        {orcamentos.map(o => {
          const ativo = o.id === orcamento?.id
          return (
            <button
              key={o.id}
              onClick={() => selecionarOrcamento(o)}
              className={[
                'px-3 py-1.5 rounded-pill text-[12px] font-semibold border transition-all',
                ativo
                  ? 'bg-blue text-white border-blue'
                  : 'bg-surface-2 text-gray border-border hover:text-white hover:border-blue/40',
              ].join(' ')}
            >
              {o.titulo}
              <span className={`ml-1.5 text-[10px] ${ativo ? 'text-white/70' : 'text-gray/60'}`}>
                {fmtBRL(o.valor_total)}
              </span>
            </button>
          )
        })}
        <button
          onClick={criarOrcamento}
          className="px-3 py-1.5 rounded-pill text-[12px] font-semibold border border-dashed border-blue/40 text-blue hover:bg-blue/5 transition-colors"
        >
          + Novo orçamento
        </button>
      </div>

      {/* Header + ações */}
      <div className="card p-5">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <div className="label-uppercase">Orçamento</div>
            <h3 className="font-display font-bold text-xl mt-1">{orcamento.titulo}</h3>
            <div className="flex items-center gap-3 mt-2">
              <span className={`badge ${statusBadge.bg} ${statusBadge.color}`}>{statusBadge.label}</span>
              <span className="text-[12px] text-gray">{itens.length} {itens.length === 1 ? 'item' : 'itens'}</span>
            </div>
          </div>
          <div className="text-right">
            <div className="label-uppercase">Valor total</div>
            <div className="font-display font-bold text-2xl text-blue">{fmtBRL(orcamento.valor_total)}</div>
          </div>
        </div>

        {/* Ações de status */}
        <div className="flex flex-wrap items-center gap-2 mt-4 pt-4 border-t border-border">
          <span className="label-uppercase mr-1">Status:</span>
          {Object.entries(STATUS_BADGE).map(([key, info]) => (
            <button
              key={key}
              onClick={() => atualizarStatus(key)}
              className={[
                'badge transition-colors border',
                orcamento.status === key
                  ? `${info.bg} ${info.color} border-current`
                  : 'border-border text-gray hover:text-white',
              ].join(' ')}
            >
              {info.label}
            </button>
          ))}
          <button
            className="btn-primary ml-auto text-[12px]"
            onClick={() => setItemModal({ open: true, item: null })}
          >
            <IconPlus width={14} height={14} /> Novo item
          </button>
        </div>
      </div>

      {/* Distribuição por tipo */}
      {totalGeral > 0 && (
        <div className="card p-4">
          <div className="label-uppercase mb-3">Distribuição por tipo</div>
          <div className="space-y-2">
            {Object.entries(distribTipo).filter(([_, v]) => v > 0).map(([tipo, valor]) => {
              const pct = Math.round((valor / totalGeral) * 100)
              return (
                <div key={tipo}>
                  <div className="flex justify-between text-[11px] mb-1">
                    <span className="text-white capitalize">{tipo}</span>
                    <span className="text-gray">{fmtBRL(valor)} <span className="text-white font-bold ml-1">{pct}%</span></span>
                  </div>
                  <div className="h-1.5 rounded-pill bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-pill transition-all"
                      style={{ width: `${pct}%`, background: TIPO_COR[tipo] }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Itens agrupados por categoria */}
      {itens.length === 0 ? (
        <div className="card p-10 text-center">
          <div className="text-4xl mb-2">💰</div>
          <p className="text-sm text-gray">
            Nenhum item no orçamento. Adicione equipamentos, serviços ou materiais para começar.
          </p>
          <button
            className="btn-primary mt-4"
            onClick={() => setItemModal({ open: true, item: null })}
          >
            <IconPlus width={14} height={14} /> Adicionar primeiro item
          </button>
        </div>
      ) : (
        Object.entries(grupos).map(([categoria, items]) => (
          <section key={categoria}>
            <div className="flex items-center justify-between mb-2">
              <h4 className="font-display font-bold text-[13px] uppercase tracking-wider text-gray">
                {categoria}
              </h4>
              <span className="text-[11px] text-gray">
                {items.length} {items.length === 1 ? 'item' : 'itens'} ·{' '}
                <span className="text-white font-bold">
                  {fmtBRL(items.reduce((s, i) => s + (i.quantidade ?? 1) * Number(i.valor_unitario), 0))}
                </span>
              </span>
            </div>
            <div className="space-y-2">
              {items.map((it) => (
                <ItemOrcamentoCard
                  key={it.id}
                  item={it}
                  onEdit={(item) => setItemModal({ open: true, item })}
                  onDelete={deletarItem}
                />
              ))}
            </div>
          </section>
        ))
      )}

      <AdicionarItemModal
        open={itemModal.open}
        item={itemModal.item}
        orcamentoId={orcamento.id}
        onClose={() => setItemModal({ open: false, item: null })}
        onSaved={onItemSaved}
      />
    </div>
  )
}
