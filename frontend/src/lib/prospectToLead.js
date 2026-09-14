import { supabase } from './supabase'

// Converte um prospect em lead no CRM:
// 1. Cria lead copiando nome/empresa/email/telefone, origem = 'prospecção'
// 2. Marca o prospect como 'convertido'
// Não há transação — se o passo 2 falhar, ao menos o lead já existe
export async function converterProspectParaLead(prospect) {
  // Quem clicou em converter vira o dono do lead. Antes o payload não trazia
  // nem owner_id nem responsavel, então o lead nascia órfão e sumia da tela de
  // quem o trouxe. owner_id é o que a RLS usa; responsavel é o que aparece.
  const { data: auth } = await supabase.auth.getUser()
  const donoId = auth?.user?.id ?? null
  if (!donoId) throw new Error('Sessão expirada — entre de novo para converter.')

  const leadPayload = {
    owner_id: donoId,
    responsavel: donoId,
    nome: prospect.nome,
    empresa: prospect.empresa || null,
    email: prospect.email || null,
    telefone: prospect.telefone || null,
    telefone2: prospect.telefone2 || null,
    whatsapp: prospect.whatsapp || null,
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
