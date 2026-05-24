// ─── Mapa centralizado de cores por status ───────────────
// Substitui as 5+ definições duplicadas pelo codebase.

/** Badge classes por status de lead */
export const LEAD_STATUS_COLORS = {
  novo:       'bg-blue/15 text-blue',
  contato:    'bg-purple/15 text-purple',
  proposta:   'bg-yellow/15 text-yellow',
  negociacao: 'bg-teal/15 text-teal',
  fechado:    'bg-green/15 text-green',
  perdido:    'bg-red/15 text-red',
}

/** Badge classes por temperatura de lead */
export const TEMP_COLORS = {
  frio:   'bg-blue/15 text-blue-light border-blue/30',
  morno:  'bg-yellow/15 text-yellow border-yellow/30',
  quente: 'bg-red/15 text-red border-red/30',
}

/** Badge classes por prioridade de tarefa */
export const PRIORIDADE_COLORS = {
  urgente: 'bg-red/15 text-red',
  alta:    'bg-yellow/15 text-yellow',
  media:   'bg-blue/15 text-blue-light',
  baixa:   'bg-white/10 text-gray',
}

/** Badge classes por status de deal */
export const DEAL_STATUS_COLORS = {
  aberto:    'bg-blue/15 text-blue',
  ganho:     'bg-green/15 text-green',
  perdido:   'bg-red/15 text-red',
}

/** Badge classes por status de parcela */
export const PARCELA_STATUS_COLORS = {
  pendente:  'bg-yellow/15 text-yellow',
  pago:      'bg-green/15 text-green',
  atrasado:  'bg-red/15 text-red',
  cancelado: 'bg-gray/15 text-gray',
}

/** Badge classes por status de contrato */
export const CONTRATO_STATUS_COLORS = {
  ativo:     'bg-green/15 text-green',
  encerrado: 'bg-gray/15 text-gray',
  cancelado: 'bg-red/15 text-red',
}

/** Pega a classe correta de qualquer mapa, com fallback */
export function getStatusClass(map, status) {
  return map[status] ?? 'bg-gray/10 text-gray'
}
