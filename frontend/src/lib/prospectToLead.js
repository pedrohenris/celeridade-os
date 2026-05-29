import { supabase } from './supabase'

// Converte um prospect em lead no CRM:
// 1. Cria lead copiando nome/empresa/email/telefone, origem = 'prospecção'
// 2. Marca o prospect como 'convertido'
// Não há transação — se o passo 2 falhar, ao menos o lead já existe
export async function converterProspectParaLead(prospect) {
  const leadPayload = {
    nome: prospect.nome,
    empresa: prospect.empresa || null,
    email: prospect.email || null,
    telefone: prospect.telefone || null,
    website: prospect.website || null,
    instagram: prospect.instagram || null,
    linkedin: prospect.linkedin || null,
    origem: prospect.segmento ? `Prospecção · ${prospect.segmento}` : 'Prospecção',
    status: 'novo',
    temperatura: 'morno', // já teve contato, merece "morno"
  }

  const { data: lead, error: leadErr } = await supabase
    .from('leads')
    .insert(leadPayload)
    .select()
    .single()
  if (leadErr) throw new Error(`Falha ao criar lead: ${leadErr.message}`)

  const { error: updErr } = await supabase
    .from('prospects')
    .update({ status: 'convertido' })
    .eq('id', prospect.id)
  if (updErr) throw new Error(`Lead criado, mas falha ao marcar prospect como convertido: ${updErr.message}`)

  return lead
}
