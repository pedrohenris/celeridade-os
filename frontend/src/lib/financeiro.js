/**
 * financeiro.js — cálculos canônicos de receita, saídas e caixa.
 * Fonte única de verdade usada por Financeiro, Dashboard e Metas (evita divergências).
 *
 * Regras:
 * - Entrada só conta como receita quando status = 'recebido' (ou legado null/'pago').
 * - Saída pessoal (dinheiro/cartão próprio de sócio) só conta como saída da empresa
 *   DEPOIS de reembolsada, e na data do reembolso (não na data da despesa).
 */

import { hojeISO } from './datas'
function dia(v) { return v ? String(v).slice(0, 10) : null }
function noPeriodo(d, ini, fim) {
  if (!d) return false
  const x = dia(d)
  if (ini && x < dia(ini)) return false
  if (fim && x >= dia(fim)) return false   // fim é exclusivo (padrão monthRange)
  return true
}

/** Entrada (movimentação) considerada recebida? null/'pago' = legado recebido. */
export function entradaRecebida(m) {
  return m.tipo === 'entrada' && (m.status == null || m.status === 'recebido' || m.status === 'pago')
}

/* ── CALOTE ──────────────────────────────────────────────────────────────
   Dinheiro dado como perdido: o cliente não vai pagar. Diferente de
   "pendente" (ainda esperamos) e de "não recebido" (atrasou, mas cobramos).
   O ponto de existir esse status é sumir de "a receber" — projeção inflada
   por dívida que ninguém vai honrar leva a decidir gasto com caixa que não
   existe. Some do recebível, mas continua visível no total de calote.      */
export const STATUS_CALOTE = 'calote'

export function ehCalote(x) {
  return x?.status === STATUS_CALOTE
}

/**
 * Ainda esperamos esse dinheiro?
 * Os cálculos de "a receber" eram filtros NEGATIVOS (tudo que não está pago),
 * então qualquer status novo entrava como recebível por omissão — inclusive
 * calote. Centralizar aqui evita que o próximo status repita o problema.
 */
export function aindaAReceber(p) {
  if (!p || ehCalote(p)) return false
  return !(p.status === 'pago' || p.data_pagamento)
}

/** Total dado como perdido, para o rombo não sumir da tela sem deixar rastro. */
export function totalCalote(parcelas = [], movimentacoes = []) {
  const p = parcelas.filter(ehCalote).reduce((s, x) => s + Number(x.valor || 0), 0)
  const m = movimentacoes
    .filter(x => x.tipo === 'entrada' && ehCalote(x))
    .reduce((s, x) => s + Number(x.valor || 0), 0)
  return p + m
}

/** Saída pessoal de sócio (gera reembolso). */
export function ehSaidaPessoal(m) {
  return m.tipo === 'saida' && !!m.pago_por &&
    (m.forma_pagamento === 'dinheiro_proprio' || m.forma_pagamento === 'cartao_pessoal')
}

/**
 * Uma saída efetivamente "saiu do caixa" da empresa?
 * - Saída normal (AI Start/caixa): sim, na data da despesa.
 * - Saída pessoal: só se já reembolsada, e a data efetiva é a do reembolso.
 * Retorna { conta: bool, data: string } ou { conta:false }.
 */
export function saidaEfetiva(m) {
  if (m.tipo !== 'saida') return { conta: false }
  if (ehSaidaPessoal(m)) {
    if (!m.reembolsado) return { conta: false }
    return { conta: true, data: m.data_reembolso || m.data }
  }
  if (m.status === 'pendente' || m.status === 'nao_pago') return { conta: false } // conta a pagar: ainda não saiu do caixa
  return { conta: true, data: m.data }
}

/** Receita recebida no período (parcelas pagas + entradas recebidas). ini/fim opcionais (null = tudo). */
export function receitaRecebida(parcelas = [], movimentacoes = [], ini = null, fim = null) {
  const p = parcelas
    .filter(x => (x.status === 'pago' || x.data_pagamento) && noPeriodo(x.data_pagamento || x.data_vencimento, ini, fim))
    .reduce((s, x) => s + Number(x.valor || 0), 0)
  const m = movimentacoes
    .filter(x => entradaRecebida(x) && noPeriodo(x.data, ini, fim))
    .reduce((s, x) => s + Number(x.valor || 0), 0)
  return p + m
}

/** Saídas reais no período (respeitando regra de reembolso). */
export function saidasReais(movimentacoes = [], ini = null, fim = null) {
  return movimentacoes.reduce((s, m) => {
    const ef = saidaEfetiva(m)
    if (!ef.conta || !noPeriodo(ef.data, ini, fim)) return s
    return s + Number(m.valor || 0)
  }, 0)
}

/** Saldo de caixa da empresa (acumulado, sem período): total recebido − total saído. */
export function caixaEmpresa(parcelas = [], movimentacoes = []) {
  return receitaRecebida(parcelas, movimentacoes) - saidasReais(movimentacoes)
}

/** Saídas pessoais ainda não reembolsadas (passivo com sócios). */
export function reembolsosPendentes(movimentacoes = []) {
  return movimentacoes
    .filter(m => ehSaidaPessoal(m) && !m.reembolsado)
    .reduce((s, m) => s + Number(m.valor || 0), 0)
}

/** Saídas futuras/programadas (data > hoje), ordenadas por data. */
export function saidasProgramadas(movimentacoes = [], hoje = hojeISO()) {
  return movimentacoes
    .filter(m => m.tipo === 'saida' && dia(m.data) > dia(hoje))
    .sort((a, b) => (a.data < b.data ? -1 : 1))
}
