/**
 * pipeline.js — regra canônica de "deal em aberto".
 *
 * POR QUE ISTO EXISTE, E POR QUE NÃO DÁ PARA USAR deals.status
 *
 * `deals.status` nasce 'aberto' e quase nunca é atualizado: quando um lead é
 * congelado, mandado para a geladeira ou para a lixeira, quem muda é o
 * `leads.status`, e o deal fica 'aberto' para sempre. Resultado: somar deals
 * por `status != ganho/perdido` conta dinheiro que ninguém está mais
 * perseguindo.
 *
 * Medido em 20/08/2026: a regra antiga somava R$ 135.729,97 em 13 deals.
 * O pipeline real era R$ 55.430,00 em 5. Dois vezes e meia a mais, e é o
 * número que aparecia no Financeiro para decidir a semana.
 *
 * A verdade mora em `leads.status`. Este arquivo é o único lugar que sabe
 * disso — igual ao que financeiro.js faz com caixa e statusTarefa.js com o
 * status de tarefa.
 */

/** Status de lead que contam como pipeline vivo. */
export const STATUS_LEAD_ABERTO = new Set([
  'novo',
  'contato',
  'qualificado',
  'reuniao',
  'proposta',
  'negociacao',
])

/**
 * Status de lead que tiram o deal do pipeline sem ele ser ganho nem perdido.
 * Ficam aqui documentados porque é o que causava a inflação do número.
 */
export const STATUS_LEAD_PARADO = new Set([
  'congelado',
  'na_geladeira',
  'lixeira',
  'fechado',
  'perdido',
])

export function leadEstaAberto(lead) {
  return STATUS_LEAD_ABERTO.has(String(lead?.status ?? '').toLowerCase())
}

/**
 * Deals que ainda estão em jogo.
 * @param {Array} deals  precisa de { id, valor, status, lead_id }
 * @param {Array|Map} leads  lista ou Map id→lead, com { id, status }
 */
export function dealsAbertos(deals = [], leads = []) {
  const porId = leads instanceof Map
    ? leads
    : new Map((leads ?? []).map((l) => [l.id, l]))

  return (deals ?? []).filter((d) => {
    // Ganho e perdido saem sempre, mesmo sem o lead à mão.
    const st = String(d?.status ?? '').toLowerCase()
    if (st === 'ganho' || st === 'perdido') return false
    const lead = porId.get(d.lead_id)
    // Sem lead ligado não dá para confirmar que está vivo. Fora, para o número
    // errar por falta e não por excesso.
    if (!lead) return false
    return leadEstaAberto(lead)
  })
}

/** Soma do pipeline vivo, em reais. */
export function valorPipeline(deals = [], leads = []) {
  return dealsAbertos(deals, leads).reduce((s, d) => s + Number(d.valor || 0), 0)
}
