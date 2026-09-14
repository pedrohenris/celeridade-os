/**
 * datas.js — data de hoje no fuso de quem está usando o sistema.
 *
 * Por que existe: `new Date().toISOString().slice(0, 10)` devolve a data em
 * UTC. O time está no Brasil (UTC-3), então das 21h à meia-noite o navegador
 * já dizia que era AMANHÃ. Consequências reais: tarefa que vence hoje deixava
 * de aparecer como do dia, o destaque de atrasada mudava sozinho às 21h, e
 * tarefa criada à noite nascia com vencimento no dia seguinte.
 *
 * `en-CA` é o truque: é o único locale comum cujo formato curto já é
 * AAAA-MM-DD, então não precisa remontar a string na mão.
 */

/** Data de hoje no fuso local, em AAAA-MM-DD. */
export function hojeISO() {
  return new Date().toLocaleDateString('en-CA')
}

/** Uma data qualquer em AAAA-MM-DD, no fuso local. */
export function paraISO(data) {
  const d = data instanceof Date ? data : new Date(data)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('en-CA')
}

/** Hoje + n dias, em AAAA-MM-DD. Aceita n negativo. */
export function emDias(n) {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return d.toLocaleDateString('en-CA')
}
