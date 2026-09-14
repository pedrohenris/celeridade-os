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
  const { profiles = [], leads = [], deals = [], progresso = {} } = dados
  const ini = incentivo.janela_inicio
  const fim = incentivo.janela_fim
  // Auto: só time comercial. Manual: comercial + sócios (quem pode lançar reuniões/etc.).
  const roles = incentivo.metrica === 'manual'
    ? ['vendedor', 'diretora_comercial', 'socio']
    : ['vendedor', 'diretora_comercial']
  const vendedores = profiles.filter(p => roles.includes(p.role))

  return vendedores.map(p => {
    let valor = 0
    if (incentivo.metrica === 'manual') valor = Number(progresso[`${incentivo.id}:${p.id}`] || 0)
    else if (incentivo.metrica === 'deals_fechados') valor = dealsFechados({ deals, leads }, ini, fim, p.id)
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

// ── Quadro de KPIs semanal ──────────────────────────────────────────────────

export function isoDate(d) { return new Date(d).toISOString().slice(0, 10) }

/** Janela da semana (segunda→domingo) que contém `date`. */
export function semanaDe(date) {
  const d = new Date(date); d.setHours(0, 0, 0, 0)
  const dow = (d.getDay() + 6) % 7 // 0 = segunda
  const inicio = new Date(d); inicio.setDate(d.getDate() - dow)
  const fim = new Date(inicio); fim.setDate(inicio.getDate() + 6)
  return { inicio, fim }
}

/** Os 6 dias úteis (seg→sáb) da semana, como ISO. */
export function diasUteis(inicioD) {
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(inicioD); d.setDate(d.getDate() + i); return isoDate(d)
  })
}

/**
 * "Agora" automático de uma métrica, vinculado aos filtros do CRM/Financeiro.
 * `meta`: objeto da meta (usa `metrica` + `fonte_config`) ou a string da métrica.
 * `fonte_config` (jsonb): { temperatura, responsavel, produto, modo }
 *   - modo 'atual' (padrão p/ leads) = snapshot; 'semana' = criados na janela; 'total' (deals/receita) = acumulado.
 * Retorna null quando é manual.
 */
export function agoraAuto(meta, dados, iniD, fimD) {
  const metrica = typeof meta === 'string' ? meta : meta?.metrica
  const cfg = (typeof meta === 'object' && meta?.fonte_config) || {}
  const d = dados || {}
  const ini = isoDate(iniD), fim = isoDate(fimD)
  const fimExcl = isoDate(new Date(new Date(`${fim}T00:00:00`).getTime() + 86400000))
  const donoDe = (l) => l.responsavel || l.owner_id

  switch (metrica) {
    case 'leads': {
      let ls = (d.leads || []).filter(l => l.status !== 'lixeira' && l.status !== 'perdido')
      if (cfg.temperatura && cfg.temperatura !== 'todos') ls = ls.filter(l => l.temperatura === cfg.temperatura)
      if (cfg.responsavel) ls = ls.filter(l => donoDe(l) === cfg.responsavel)
      if (cfg.modo === 'semana') ls = ls.filter(l => noPeriodo(l.adquirido_em || l.created_at, ini, fim))
      return ls.length
    }
    case 'deals_fechados': {
      let ds = (d.deals || []).filter(x => x.status === 'ganho')
      if (cfg.produto) ds = ds.filter(x => x.produto === cfg.produto)
      if (cfg.responsavel) {
        const ids = new Set((d.leads || []).filter(l => donoDe(l) === cfg.responsavel).map(l => l.id))
        ds = ds.filter(x => ids.has(x.lead_id))
      }
      if (cfg.modo !== 'total') ds = ds.filter(x => noPeriodo(x.data_fechamento ?? x.created_at, ini, fim))
      return ds.length
    }
    case 'receita_recebida': return receitaRecebida(d, cfg.modo === 'total' ? null : ini, fimExcl)
    case 'saldo_caixa':      return receitaRecebida(d, null, fimExcl) - saidasPeriodo(d, null, fimExcl)
    default:                 return null
  }
}

export const KPI_FONTES = [
  { v: 'manual',           label: 'Manual',    auto: false },
  { v: 'leads',            label: 'Leads',     auto: true },
  { v: 'deals_fechados',   label: 'Contratos', auto: true },
  { v: 'receita_recebida', label: 'Receita',   auto: true },
  { v: 'saldo_caixa',      label: 'Caixa',     auto: true },
]
export const KPI_TEMPERATURAS = [
  { v: 'todos', l: 'Todas' }, { v: 'quente', l: '🔥 Quente' }, { v: 'morno', l: '🌤 Morno' }, { v: 'frio', l: '❄️ Frio' },
]
export const KPI_MODOS = [
  { v: 'atual', l: 'Snapshot atual' }, { v: 'semana', l: 'Criados na semana' },
]
export const KPI_MODOS_DEAL = [
  { v: 'semana', l: 'Na semana' }, { v: 'total', l: 'Acumulado' },
]

/** Rótulo curto da fonte para o selo (ex.: "Leads · quente"). */
export function fonteLabelKpi(meta) {
  const f = KPI_FONTES.find(x => x.v === meta.metrica) || KPI_FONTES[0]
  if (!f.auto) return { auto: false, texto: 'Manual' }
  const cfg = meta.fonte_config || {}
  const extras = []
  if (meta.metrica === 'leads' && cfg.temperatura && cfg.temperatura !== 'todos') extras.push(cfg.temperatura)
  if (cfg.responsavel) extras.push('1 pessoa')
  return { auto: true, texto: f.label + (extras.length ? ' · ' + extras.join(' · ') : '') }
}
