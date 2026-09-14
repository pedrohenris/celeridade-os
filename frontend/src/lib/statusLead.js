/**
 * statusLead.js — fonte única do vocabulário de status de lead.
 *
 * O board do CRM monta as colunas a partir da tabela `funis`, e cada pipeline
 * tem etapas próprias: Principal vai de "Novo" a "Congelado", Pós-perda vai de
 * "Na geladeira" a "Requalificado". A coluna casa com `leads.status` pela
 * chave normalizada do NOME da etapa.
 *
 * O LeadModal tinha uma lista fixa com os status do Principal. Criar um lead no
 * Pós-perda oferecia "novo", que não é etapa daquele funil — e o lead sumia do
 * board, porque nenhuma coluna casava com o status dele.
 *
 * Mesmo problema de dois vocabulários que já escondeu tarefa nos boards e que
 * foi resolvido em lib/statusTarefa.js. Aqui vale a mesma regra: um lugar só
 * define como nome de etapa vira status.
 */

/** "Na geladeira" → "na_geladeira". É assim que o board casa coluna e status. */
export function chaveDoFunil(nome) {
  return String(nome ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\s+/g, '_')
}

/** Usado quando o pipeline não tem etapas cadastradas em `funis`. */
export const STATUS_PADRAO = [
  { v: 'novo',       l: 'Novo' },
  { v: 'contato',    l: 'Contato' },
  { v: 'proposta',   l: 'Proposta' },
  { v: 'negociacao', l: 'Negociação' },
  { v: 'fechado',    l: 'Fechado' },
  { v: 'perdido',    l: 'Perdido' },
]

/**
 * Opções de status para um pipeline, a partir das etapas cadastradas.
 * Sem etapas, cai no padrão — melhor um select com o vocabulário antigo do que
 * um select vazio que trava a criação do lead.
 */
export function opcoesDeStatus(funisDoPipeline) {
  if (!Array.isArray(funisDoPipeline) || funisDoPipeline.length === 0) return STATUS_PADRAO
  return funisDoPipeline.map((f) => ({ v: chaveDoFunil(f.nome), l: f.nome }))
}
