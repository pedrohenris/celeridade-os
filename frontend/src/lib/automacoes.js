/**
 * automacoes.js — motor de automações "quando X → faça Y" (Workflow Builder).
 * Executado no client após eventos (ex: mudança de status de lead).
 * Sem custo de API — usa apenas Supabase.
 */
import { supabase } from './supabase'
import { registrarAtividade } from './leadScore.js'

export const GATILHOS = [
  { v: 'lead_status_change', l: 'Quando o status do lead mudar' },
]

export const ACOES = [
  { v: 'criar_tarefa',        l: 'Criar uma tarefa de follow-up' },
  { v: 'notificar',           l: 'Notificar o responsável do lead' },
  { v: 'registrar_atividade', l: 'Registrar nota na timeline' },
]

const STATUS = ['novo', 'contato', 'proposta', 'negociacao', 'fechado', 'perdido']
export const STATUS_OPTS = STATUS

function matchCondicao(cond = {}, { lead, de, para }) {
  if (cond.de && cond.de !== de) return false
  if (cond.para && cond.para !== para) return false
  if (cond.temperatura && cond.temperatura !== lead?.temperatura) return false
  if (cond.pipeline && cond.pipeline !== (lead?.pipeline ?? 'Principal')) return false
  return true
}

/**
 * Aplica todas as automações ativas de um gatilho.
 * @returns {Promise<number>} quantidade de automações executadas
 */
export async function aplicarAutomacoes({ gatilho, lead, de, para, userId }) {
  const { data: regras } = await supabase
    .from('automacoes')
    .select('*')
    .eq('gatilho', gatilho)
    .eq('ativo', true)
  if (!regras?.length) return 0

  let executadas = 0
  for (const r of regras) {
    if (!matchCondicao(r.condicao ?? {}, { lead, de, para })) continue
    try {
      await executarAcao(r, { lead, userId })
      executadas++
    } catch (e) {
      console.warn('[automacoes] falha ao executar', r.nome, e)
    }
  }
  return executadas
}

async function executarAcao(regra, { lead, userId }) {
  const cfg = regra.acao_config ?? {}

  if (regra.acao === 'criar_tarefa') {
    const venc = new Date()
    venc.setDate(venc.getDate() + (Number(cfg.dias_offset) || 0))
    await supabase.from('tasks').insert({
      titulo: (cfg.titulo || 'Follow-up automático').replaceAll('{nome}', lead?.nome ?? ''),
      tipo: 'crm_followup',
      lead_id: lead?.id,
      status: 'pendente',
      prioridade: cfg.prioridade || 'media',
      data_vencimento: venc.toISOString().slice(0, 10),
      criado_por: userId ?? null,
    })
  }

  else if (regra.acao === 'notificar') {
    const destino = lead?.owner_id || userId
    if (destino) {
      await supabase.from('notificacoes').insert({
        user_id: destino,
        tipo: 'lead_transferido',
        titulo: (cfg.titulo || 'Automação do CRM').replaceAll('{nome}', lead?.nome ?? ''),
        descricao: (cfg.descricao || '').replaceAll('{nome}', lead?.nome ?? ''),
        link: '/crm',
        entidade_tipo: 'lead',
        entidade_id: lead?.id,
      })
    }
  }

  else if (regra.acao === 'registrar_atividade') {
    await registrarAtividade(supabase, {
      leadId: lead?.id,
      tipo: 'nota',
      descricao: `🤖 ${(cfg.descricao || 'Automação acionada').replaceAll('{nome}', lead?.nome ?? '')}`,
      userId,
    })
  }
}
