import { supabase } from './supabase'

// =============================================================
// Automação de fechamento de deal
// Quando um deal é marcado como "ganho", dispara em cascata:
//   1. Atualiza/cria o deal em status 'ganho'
//   2. Cria projeto vinculado
//   3. Cria onboarding com checklist padrão
//   4. Cria contrato
//   5. Cria N parcelas mensais
//   6. Marca o lead como 'fechado'
//
// NOTA: hoje roda no client. Em produção, o ideal é migrar para
// uma Edge Function do Supabase disparada por trigger no deal.
// Quando migrar, basta substituir esta função por um invoke().
// =============================================================

// Checklist padrão de onboarding — customize conforme seu processo
const ETAPAS_ONBOARDING_PADRAO = [
  'Kickoff agendado com o cliente',
  'Acesso aos sistemas do cliente liberado',
  'Diagnóstico inicial concluído',
  'Plano de trabalho aprovado',
  'Treinamento da equipe do cliente',
  'Primeira entrega validada',
  'Onboarding concluído',
]

// Soma meses a uma data (retorna nova Date)
function somarMeses(dataBase, meses) {
  const d = new Date(dataBase)
  d.setMonth(d.getMonth() + meses)
  return d
}

// Formata data para yyyy-mm-dd (formato aceito pelo Postgres DATE)
function toISODate(date) {
  return date.toISOString().slice(0, 10)
}

/**
 * Executa a automação completa de fechamento.
 *
 * @param {object} params
 * @param {string} params.leadId
 * @param {string|null} params.dealId    Deal existente (se houver); se null, cria novo
 * @param {string} params.cliente        Nome do cliente (para projeto/onboarding/contrato)
 * @param {string} params.titulo         Título do deal
 * @param {number} params.valor          Valor total do contrato
 * @param {string} params.produto        Growth Tech (único produto vendável hoje)
 * @param {string} params.dataFechamento yyyy-mm-dd
 * @param {string} params.dataInicio     yyyy-mm-dd — início do projeto
 * @param {number} params.numParcelas    Quantidade de parcelas
 * @param {number} params.diaVencimento  Dia do mês (1-28)
 * @param {number} params.slaDias        SLA do onboarding em dias
 */
export async function fecharDealEAutomatizar(params) {
  const {
    leadId,
    dealId,
    cliente,
    titulo,
    valor,
    produto,
    dataFechamento,
    dataInicio,
    numParcelas,
    diaVencimento,
    slaDias,
    etapasTemplate,
  } = params

  // 1. Upsert do deal em status 'ganho'
  const dealPayload = {
    lead_id: leadId,
    titulo,
    valor,
    produto,
    status: 'ganho',
    data_fechamento: dataFechamento,
  }

  const dealQuery = dealId
    ? supabase.from('deals').update(dealPayload).eq('id', dealId).select().single()
    : supabase.from('deals').insert(dealPayload).select().single()

  const { data: deal, error: dealErr } = await dealQuery
  if (dealErr) throw new Error(`Falha ao salvar deal: ${dealErr.message}`)

  // 2. Cria projeto vinculado
  const { data: projeto, error: projErr } = await supabase
    .from('projetos')
    .insert({
      nome: `${produto} — ${cliente}`,
      cliente,
      deal_id: deal.id,
      data_inicio: dataInicio,
      status: 'ativo',
      // Deal ganho é entrega para cliente: nasce na aba Serviços, não em Projetos.
      categoria: 'servico',
    })
    .select()
    .single()
  if (projErr) throw new Error(`Falha ao criar projeto: ${projErr.message}`)

  // 3. Cria onboarding + etapas padrão
  const { data: onboarding, error: onbErr } = await supabase
    .from('onboardings')
    .insert({
      deal_id: deal.id,
      cliente,
      sla_dias: slaDias,
      data_inicio: dataInicio,
      status: 'iniciado',
    })
    .select()
    .single()
  if (onbErr) throw new Error(`Falha ao criar onboarding: ${onbErr.message}`)

  // Usa o template de etapas do produto (Portfólio) quando houver; senão, o padrão.
  const etapasBase =
    Array.isArray(etapasTemplate) && etapasTemplate.length ? etapasTemplate : ETAPAS_ONBOARDING_PADRAO
  const etapasRows = etapasBase
    .map((t) => (typeof t === 'string' ? t.trim() : ''))
    .filter(Boolean)
    .map((titulo, idx) => ({
      onboarding_id: onboarding.id,
      titulo,
      ordem: idx,
      concluido: false,
    }))
  const { error: etapasErr } = await supabase.from('onboarding_etapas').insert(etapasRows)
  if (etapasErr) throw new Error(`Falha ao criar etapas: ${etapasErr.message}`)

  // 4. Cria contrato
  const { data: contrato, error: contErr } = await supabase
    .from('contratos')
    .insert({
      deal_id: deal.id,
      cliente,
      valor_total: valor,
      produto,
      data_inicio: dataInicio,
      status: 'ativo',
    })
    .select()
    .single()
  if (contErr) throw new Error(`Falha ao criar contrato: ${contErr.message}`)

  // 5. Cria N parcelas mensais iguais
  const valorParcela = Math.round((Number(valor) / numParcelas) * 100) / 100
  const base = new Date(`${dataInicio}T00:00:00`)
  const parcelasRows = []
  for (let i = 0; i < numParcelas; i++) {
    const venc = somarMeses(base, i)
    venc.setDate(Math.min(diaVencimento, 28))
    parcelasRows.push({
      contrato_id: contrato.id,
      numero: i + 1,
      valor: valorParcela,
      data_vencimento: toISODate(venc),
      status: 'pendente',
    })
  }
  const { error: parcErr } = await supabase.from('parcelas').insert(parcelasRows)
  if (parcErr) throw new Error(`Falha ao criar parcelas: ${parcErr.message}`)

  // 6. Atualiza status do lead para 'fechado'
  const { error: leadErr } = await supabase
    .from('leads')
    .update({ status: 'fechado', updated_at: new Date().toISOString() })
    .eq('id', leadId)
  if (leadErr) throw new Error(`Falha ao atualizar lead: ${leadErr.message}`)

  return { deal, projeto, onboarding, contrato, parcelas: parcelasRows.length }
}

/**
 * Marca o lead como perdido (e eventual deal associado como 'perdido').
 */
export async function marcarLeadComoPerdido({ leadId, dealId, motivo }) {
  const { error: leadErr } = await supabase
    .from('leads')
    .update({ status: 'perdido', updated_at: new Date().toISOString() })
    .eq('id', leadId)
  if (leadErr) throw new Error(leadErr.message)

  if (dealId) {
    await supabase
      .from('deals')
      .update({ status: 'perdido' })
      .eq('id', dealId)
  }

  return { ok: true, motivo }
}
