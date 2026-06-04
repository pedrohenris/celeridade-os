/**
 * salesIntelligence.js — "IA de Vendas" baseada em regras (zero custo de API).
 * Analisa leads/deals com lógica determinística e dados do próprio banco.
 */
import { calcLeadScore } from './leadScore.js'

const DIA = 86_400_000

function diasDesde(iso) {
  if (!iso) return Infinity
  return Math.floor((Date.now() - new Date(iso).getTime()) / DIA)
}

/**
 * Sugere a próxima melhor ação para um lead.
 * @returns {{ acao, motivo, urgencia, cor }}
 */
export function proximaAcao(lead, deal, ultimaAtividadeISO, followupsPendentes = 0) {
  if (!lead) return null
  if (lead.status === 'fechado') return { acao: 'Lead fechado 🎉', motivo: 'Negócio ganho — registre o onboarding.', urgencia: 'baixa', cor: '#19C37D' }
  if (lead.status === 'perdido') return { acao: 'Lead perdido', motivo: 'Considere reativar daqui a alguns meses.', urgencia: 'baixa', cor: '#94A3B8' }

  const diasContato = diasDesde(ultimaAtividadeISO ?? lead.created_at)
  const diasUpdate = diasDesde(lead.updated_at ?? lead.created_at)
  const temProposta = lead.status === 'proposta' || lead.status === 'negociacao'

  // Lead quente sem proposta → prioridade máxima
  if (lead.temperatura === 'quente' && !temProposta) {
    return { acao: 'Enviar proposta agora', motivo: 'Lead quente ainda sem proposta — alta chance de conversão.', urgencia: 'alta', cor: '#FF4D6D' }
  }

  // Proposta parada
  if (lead.status === 'proposta' && diasUpdate >= 5) {
    return { acao: 'Cobrar retorno da proposta', motivo: `Proposta enviada há ${diasUpdate} dias sem movimento.`, urgencia: 'alta', cor: '#FFD000' }
  }

  // Negociação parada
  if (lead.status === 'negociacao' && diasUpdate >= 7) {
    return { acao: 'Destravar negociação', motivo: `Em negociação há ${diasUpdate} dias — entenda as objeções.`, urgencia: 'alta', cor: '#FF4D6D' }
  }

  // Sem nenhum contato registrado
  if (diasContato === Infinity || (diasContato >= 2 && lead.status === 'novo')) {
    return { acao: 'Fazer primeiro contato', motivo: 'Lead ainda não foi contatado. Inicie uma cadência.', urgencia: 'alta', cor: '#2222FF' }
  }

  // Esfriando
  if (diasContato >= 5) {
    return { acao: 'Retomar contato', motivo: `Sem interação há ${diasContato} dias — o lead está esfriando.`, urgencia: 'media', cor: '#FFD000' }
  }

  // Sem follow-up agendado
  if (followupsPendentes === 0) {
    return { acao: 'Agendar próximo follow-up', motivo: 'Sem follow-up agendado — mantenha o ritmo.', urgencia: 'media', cor: '#2222FF' }
  }

  return { acao: 'Seguir a cadência', motivo: 'Lead em ritmo saudável. Continue o acompanhamento.', urgencia: 'baixa', cor: '#19C37D' }
}

/**
 * Detecta se um deal está em risco.
 * @returns {{ risco: boolean, motivo: string }}
 */
export function dealEmRisco(lead, deal, ultimaAtividadeISO) {
  if (!lead || lead.status === 'fechado' || lead.status === 'perdido') return { risco: false }

  const diasContato = diasDesde(ultimaAtividadeISO ?? lead.created_at)
  const diasUpdate = diasDesde(lead.updated_at ?? lead.created_at)

  if ((lead.status === 'proposta' || lead.status === 'negociacao') && diasUpdate >= 7) {
    return { risco: true, motivo: `${diasUpdate}d sem movimento na ${lead.status}` }
  }
  if (lead.temperatura === 'quente' && diasContato >= 3) {
    return { risco: true, motivo: `Lead quente há ${diasContato}d sem contato` }
  }
  if (deal?.valor && Number(deal.valor) >= 20000 && diasContato >= 5) {
    return { risco: true, motivo: `Deal de alto valor parado há ${diasContato}d` }
  }
  return { risco: false }
}

/**
 * Gera um resumo do lead em bullets (dados agregados).
 * @returns {string[]}
 */
export function resumoLead(lead, deal, { followups = [], ultimaAtividadeISO } = {}) {
  if (!lead) return []
  const score = calcLeadScore(lead, deal)
  const diasNoFunil = diasDesde(lead.created_at)
  const diasContato = diasDesde(ultimaAtividadeISO ?? lead.created_at)
  const pendentes = followups.filter(f => f.status !== 'concluido').length
  const realizados = followups.filter(f => f.status === 'concluido').length

  const tempLabel = { frio: 'frio ❄️', morno: 'morno 🌡️', quente: 'quente 🔥' }[lead.temperatura] ?? lead.temperatura
  const statusLabel = { novo: 'Novo', contato: 'Em contato', proposta: 'Proposta enviada', negociacao: 'Em negociação', fechado: 'Fechado', perdido: 'Perdido' }[lead.status] ?? lead.status

  const bullets = []
  bullets.push(`Score ${score}/100 · ${tempLabel} · ${statusLabel}`)
  bullets.push(`No funil há ${diasNoFunil === 0 ? 'menos de 1 dia' : `${diasNoFunil} dias`}`)
  if (diasContato !== Infinity) {
    bullets.push(`Último contato: ${diasContato === 0 ? 'hoje' : `há ${diasContato} dias`}`)
  } else {
    bullets.push('Nenhum contato registrado ainda')
  }
  if (deal?.valor) bullets.push(`Deal de R$ ${Number(deal.valor).toLocaleString('pt-BR')}${deal.produto ? ` (${deal.produto})` : ''}`)
  bullets.push(`${realizados} follow-up(s) realizados · ${pendentes} pendente(s)`)
  return bullets
}

/**
 * Forecast simples do mês: deals abertos × taxa histórica de conversão.
 */
export function forecastMes(leads, deals) {
  const dealsByLead = {}
  for (const d of deals) { if (d.lead_id && !dealsByLead[d.lead_id]) dealsByLead[d.lead_id] = d }

  const fechados = leads.filter(l => l.status === 'fechado').length
  const perdidos = leads.filter(l => l.status === 'perdido').length
  const finalizados = fechados + perdidos
  const taxa = finalizados > 0 ? fechados / finalizados : 0.2 // fallback 20%

  const abertos = leads.filter(l => !['fechado', 'perdido'].includes(l.status))
  const valorAberto = abertos.reduce((s, l) => s + Number(dealsByLead[l.id]?.valor || 0), 0)

  return {
    taxa: Math.round(taxa * 100),
    valorAberto,
    valorPrevisto: Math.round(valorAberto * taxa),
    dealsAbertos: abertos.length,
  }
}

export const URGENCIA_STYLE = {
  alta:  { bg: '#FEF2F2', color: '#FF4D6D', label: 'Urgente' },
  media: { bg: '#FFFBEB', color: '#D97706', label: 'Em breve' },
  baixa: { bg: '#F0FDF4', color: '#16A34A', label: 'Tranquilo' },
}
