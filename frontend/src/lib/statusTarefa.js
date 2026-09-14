/**
 * Os status de tarefa — fonte ÚNICA.
 *
 * Antes desta lista existiam dois vocabulários incompatíveis, escritos à mão em
 * três arquivos: o Kanban dentro do projeto conhecia backlog/fazendo/revisao, e
 * a aba Tarefas junto com o Scrum Unificado conheciam pendente/em_andamento/
 * bloqueado. Só "concluido" existia nos dois.
 *
 * Como todo board filtrava com `t.status === coluna`, o que não casava
 * simplesmente SUMIA — sem coluna "outros", sem aviso. Na prática 34 tarefas
 * eram invisíveis na aba Tarefas e 21 dentro do projeto, e nenhuma tarefa
 * aberta aparecia nas três telas ao mesmo tempo. O sintoma que o Pedro
 * descrevia ("não entendo o kanban, as tarefas não aparecem") era isso.
 *
 * Qualquer board novo DEVE montar as colunas a partir daqui. Se um status
 * precisar existir, ele nasce nesta lista — nunca numa tela.
 */

export const STATUS_TAREFA = [
  { key: 'backlog',   label: 'Backlog',   cor: '#94A3B8', desc: 'Existe, mas não é para agora' },
  { key: 'pendente',  label: 'Pendente',  cor: '#4E8CBE', desc: 'A fazer' },
  { key: 'fazendo',   label: 'Fazendo',   cor: '#2222FF', desc: 'Em execução' },
  { key: 'bloqueado', label: 'Bloqueado', cor: '#E9385C', desc: 'Travado esperando algo de fora' },
  { key: 'revisao',   label: 'Revisão',   cor: '#E0A100', desc: 'Feito, aguardando conferência' },
  { key: 'concluido', label: 'Concluído', cor: '#0FA968', desc: 'Pronto' },
]

export const STATUS_PADRAO = 'pendente'

const PORCHAVE = new Map(STATUS_TAREFA.map((s) => [s.key, s]))

/** Sinônimos herdados. `em_andamento` e `fazendo` sempre foram a mesma coisa. */
const APELIDOS = { em_andamento: 'fazendo', em_progresso: 'fazendo', a_fazer: 'pendente', done: 'concluido' }

/**
 * Devolve sempre uma chave válida.
 *
 * É o que garante que uma tarefa nunca mais desapareça de um board: status
 * desconhecido cai no padrão e aparece em algum lugar, em vez de evaporar.
 */
export function normalizarStatus(status) {
  if (!status) return STATUS_PADRAO
  const s = String(status).trim().toLowerCase()
  if (PORCHAVE.has(s)) return s
  return APELIDOS[s] ?? STATUS_PADRAO
}

export function statusInfo(status) {
  return PORCHAVE.get(normalizarStatus(status))
}

export function labelStatus(status) {
  return statusInfo(status).label
}

/** Agrupa tarefas por coluna, normalizando — nenhuma fica de fora da soma. */
export function agruparPorStatus(tarefas = []) {
  const mapa = Object.fromEntries(STATUS_TAREFA.map((s) => [s.key, []]))
  for (const t of tarefas) mapa[normalizarStatus(t.status)].push(t)
  return mapa
}

/**
 * O patch para gravar uma mudança de status.
 *
 * Marcar 'concluido' sem preencher `data_conclusao` deixa a tarefa concluída
 * mas INVISÍVEL para qualquer coisa que pergunte "o que saiu hoje?" — que é
 * exatamente o que o check-out e o fechamento da semana perguntam. O quadro do
 * projeto e o Dashboard gravavam só o status, e o trabalho do dia sumia do
 * ritual. Todo lugar que muda status usa esta função.
 */
export function patchDeStatus(novoStatus, statusAnterior) {
  const s = normalizarStatus(novoStatus)
  const patch = { status: s }
  if (s === 'concluido') patch.data_conclusao = new Date().toISOString()
  else if (normalizarStatus(statusAnterior) === 'concluido') patch.data_conclusao = null
  return patch
}
