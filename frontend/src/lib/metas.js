/**
 * metas.js — cálculo de progresso de metas e da "corrida" dos incentivos,
 * reutilizando a lógica de Financeiro (receita/saldo) e Ranking (vendas por pessoa).
 *
 * `dados` esperado: { parcelas, movimentacoes, deals, leads, profiles }
 */

import { receitaRecebida as _receitaRecebida, saidasReais } from './financeiro.js'

function noPeriodo(dataStr, ini, fim) {
  if (!dataStr) return false
  const d = String(dataStr).slice(0, 10)
  if (ini && d < String(ini).slice(0, 10)) return false
  if (fim && d > String(fim).slice(0, 10)) return false
  return true
}

// Receita recebida no período — delega ao cálculo canônico (lib/financeiro)
export function receitaRecebida({ parcelas = [], movimentacoes = [] }, ini, fim) {
  return _receitaRecebida(parcelas, movimentacoes, ini, fim)
}

// Saídas reais no período — respeita a regra de reembolso (lib/financeiro)
export function saidasPeriodo({ movimentacoes = [] }, ini, fim) {
  return saidasReais(movimentacoes, ini, fim)
}

// Conjunto de lead_ids de um vendedor
function leadIdsDe(leads, ownerId) {
  return new Set(leads.filter(l => l.owner_id === ownerId).map(l => l.id))
}

// Deals fechados (status ganho) no período — opcionalmente por dono (via leads.owner_id)
export function dealsFechados({ deals = [], leads = [] }, ini, fim, ownerId = null) {
  let lista = deals.filter(d => d.status === 'ganho' && noPeriodo(d.data_fechamento ?? d.created_at, ini, fim))
  if (ownerId) {
    const ids = leadIdsDe(leads, ownerId)
    lista = lista.filter(d => ids.has(d.lead_id))
  }
  return lista.length
}

export function receitaDeals({ deals = [], leads = [] }, ini, fim, ownerId = null) {
  let lista = deals.filter(d => d.status === 'ganho' && noPeriodo(d.data_fechamento ?? d.created_at, ini, fim))
  if (ownerId) {
    const ids = leadIdsDe(leads, ownerId)
    lista = lista.filter(d => ids.has(d.lead_id))
  }
  return lista.reduce((s, d) => s + Number(d.valor || 0), 0)
}

export function leadsNoPeriodo({ leads = [] }, ini, fim, ownerId = null) {
  return leads.filter(l => noPeriodo(l.created_at, ini, fim) && (!ownerId || l.owner_id === ownerId)).length
}

/** Valor atual de uma meta. Para fonte 'manual' usa valor_atual_manual. */
export function calcularProgresso(meta, dados) {
  if (!meta) return 0
  if (meta.fonte === 'manual' || meta.metrica === 'manual') return Number(meta.valor_atual_manual || 0)

  const ini = meta.periodo_inicio
  const fim = meta.periodo_fim
  // financeiro.js usa limite superior exclusivo; metas guardam o último dia inclusivo → +1 dia
  const fimExcl = fim ? new Date(new Date(`${String(fim).slice(0, 10)}T00:00:00`).getTime() + 86400000).toISOString().slice(0, 10) : null
  const owner = meta.tipo_alvo === 'pessoa' ? meta.alvo_id : null

  switch (meta.metrica) {
    case 'receita_recebida': return receitaRecebida(dados, ini, fimExcl)
    case 'saldo_caixa':      return receitaRecebida(dados, ini, fimExcl) - saidasPeriodo(dados, ini, fimExcl)
    case 'deals_fechados':   return dealsFechados(dados, ini, fim, owner)
    case 'leads':            return leadsNoPeriodo(dados, ini, fim, owner)
    default:                 return Number(meta.valor_atual_manual || 0)
  }
}

export function pctMeta(atual, meta) {
  const m = Number(meta || 0)
  if (m <= 0) return 0
  return Math.min(100, Math.round((Number(atual || 0) / m) * 100))
}

/**
 * Corrida de um incentivo: progresso por vendedor na métrica dentro da janela.
 * Retorna [{ profile, valor }] ordenado desc.
 */
export function corridaIncentivo(incentivo, dados) {
  const { profiles = [], leads = [], deals = [] } = dados
  const ini = incentivo.janela_inicio
  const fim = incentivo.janela_fim
  const vendedores = profiles.filter(p => ['vendedor', 'diretora_comercial'].includes(p.role))

  return vendedores.map(p => {
    let valor = 0
    if (incentivo.metrica === 'deals_fechados') valor = dealsFechados({ deals, leads }, ini, fim, p.id)
    else if (incentivo.metrica === 'receita_recebida') valor = receitaDeals({ deals, leads }, ini, fim, p.id)
    else if (incentivo.metrica === 'leads') valor = leadsNoPeriodo({ leads }, ini, fim, p.id)
    return { profile: p, valor }
  }).sort((a, b) => b.valor - a.valor)
}

export const METRICA_LABEL = {
  receita_recebida: 'Receita recebida',
  saldo_caixa: 'Saldo em caixa',
  deals_fechados: 'Contratos fechados',
  leads: 'Leads adquiridos',
  manual: 'Manual',
}

export const METRICA_UNIDADE = {
  receita_recebida: 'R$', saldo_caixa: 'R$', deals_fechados: 'contratos', leads: 'leads', manual: '',
}

export function fmtValor(v, unidade) {
  if (unidade === 'R$') return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(Number(v || 0))
  return `${Number(v || 0).toLocaleString('pt-BR')}${unidade ? ' ' + unidade : ''}`
}
