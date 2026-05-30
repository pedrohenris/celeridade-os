/**
 * iaMarketing.js — chama a Edge Function `gerar-copy` (Claude API via servidor).
 * A chave da Anthropic vive só na Edge Function; aqui passa apenas o contexto.
 */
import { supabase } from './supabase'

/**
 * @param {object} p
 * @param {'legenda'|'roteiro'|'copy'|'hashtags'|'ideias'} p.campo
 * @param {string} [p.titulo] @param {string} [p.tipo] @param {string} [p.canal]
 * @param {string} [p.pilar] @param {string} [p.contexto] @param {string} [p.tom]
 * @returns {Promise<string>} texto gerado
 */
export async function gerarCopyIA(p) {
  const { data, error } = await supabase.functions.invoke('gerar-copy', { body: p })

  if (error) {
    let detail = error.message
    try {
      const body = await error.context?.json?.()
      if (body?.error) detail = body.error
    } catch { /* mantém mensagem padrão */ }
    throw new Error(traduzErro(detail))
  }
  if (data?.error) throw new Error(traduzErro(data.error))
  return data?.resultado ?? ''
}

// Deixa erros comuns mais amigáveis
function traduzErro(msg = '') {
  if (/credit balance is too low/i.test(msg))
    return 'A conta Anthropic está sem créditos. Adicione créditos em console.anthropic.com → Plans & Billing para ativar a geração com IA.'
  if (/authentication|invalid x-api-key|401/i.test(msg))
    return 'Chave da Anthropic inválida ou expirada. Atualize o secret no servidor.'
  if (/not_found|model/i.test(msg))
    return 'Modelo de IA indisponível. Avise o suporte para ajustar.'
  return msg
}
