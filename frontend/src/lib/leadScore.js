/**
 * leadScore.js — Calcula score 0–100 de um lead com base nos dados disponíveis
 */

/**
 * Retorna score 0–100 para um lead.
 * @param {object} lead
 * @param {object|null} deal  deal associado (opcional)
 */
export function calcLeadScore(lead, deal) {
  let score = 0

  // Dados de contato
  if (lead.nome)      score += 5
  if (lead.empresa)   score += 10
  if (lead.email)     score += 15
  if (lead.telefone)  score += 10
  if (lead.website)   score += 5
  if (lead.instagram || lead.linkedin) score += 5

  // Temperatura
  if (lead.temperatura === 'quente') score += 20
  else if (lead.temperatura === 'morno') score += 10

  // Status de avanço no funil
  const statusBonus = {
    contato:    5,
    proposta:   10,
    negociacao: 15,
    fechado:    0,
    perdido:    0,
  }
  score += statusBonus[lead.status] ?? 0

  // Deal associado
  if (deal?.valor) score += 10

  return Math.min(score, 100)
}

/**
 * Cor baseada no score.
 */
export function scoreColor(s) {
  if (s >= 70) return '#19C37D'
  if (s >= 40) return '#FFD000'
  return '#FF4D6D'
}

/**
 * Label baseado no score.
 */
export function scoreLabel(s) {
  if (s >= 70) return 'Quente'
  if (s >= 40) return 'Morno'
  return 'Frio'
}

/**
 * Formata número de telefone brasileiro como link wa.me.
 * Aceita formatos: (11) 99999-0000, 11999990000, +5511999990000
 */
export function formatWhatsAppUrl(tel) {
  if (!tel) return null
  const digits = tel.replace(/\D/g, '')
  if (digits.length < 8) return null
  const withCountry = digits.startsWith('55') ? digits : `55${digits}`
  return `https://wa.me/${withCountry}`
}

/**
 * Registra uma atividade na tabela lead_atividades.
 * Não lança erro — apenas loga no console se falhar.
 */
export async function registrarAtividade(supabase, { leadId, tipo, descricao, meta = {}, userId }) {
  const { error } = await supabase.from('lead_atividades').insert({
    lead_id: leadId,
    tipo,
    descricao,
    meta,
    created_by: userId ?? null,
  })
  if (error) console.warn('[leadScore] registrarAtividade falhou:', error.message)
}

// Tipos canônicos de atividade
export const ATIVIDADE_TIPOS = {
  criacao:         { label: 'Lead criado',            icon: '✨', cor: '#2222FF' },
  status_change:   { label: 'Status alterado',        icon: '🔄', cor: '#7C3CFF' },
  followup:        { label: 'Follow-up agendado',     icon: '📅', cor: '#FFD000' },
  followup_feito:  { label: 'Follow-up realizado',    icon: '✅', cor: '#19C37D' },
  whatsapp:        { label: 'WhatsApp',               icon: '💬', cor: '#25D366' },
  email:           { label: 'E-mail enviado',         icon: '📧', cor: '#EA4335' },
  ligacao:         { label: 'Ligação',                icon: '📞', cor: '#2222FF' },
  reuniao:         { label: 'Reunião',                icon: '🤝', cor: '#7C3CFF' },
  mensagem:        { label: 'Mensagem',               icon: '✉️', cor: '#72758A' },
  nota:            { label: 'Nota',                   icon: '📝', cor: '#72758A' },
  deal:            { label: 'Deal criado/atualizado', icon: '💼', cor: '#19C37D' },
  deal_fechado:    { label: 'Deal fechado',           icon: '🎉', cor: '#19C37D' },
  deal_perdido:    { label: 'Deal perdido',           icon: '❌', cor: '#FF4D6D' },
}
