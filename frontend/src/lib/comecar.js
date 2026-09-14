/**
 * comecar.js — provisionamento pós-pagamento e primeiro acesso.
 *
 * As duas primeiras funções rodam SEM login (a pessoa acabou de pagar, ou
 * ainda não tem senha), então batem na edge function via fetch direto em vez
 * de supabase.functions.invoke, que injeta a sessão.
 */
import { supabase } from './supabase'

const BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`
const ANON = import.meta.env.VITE_SUPABASE_ANON_KEY

async function publico(fn, body) {
  const r = await fetch(`${BASE}/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: ANON },
    body: JSON.stringify(body),
  })
  const data = await r.json().catch(() => ({}))
  if (!r.ok || data?.error) throw new Error(data?.error || 'Algo deu errado. Tente de novo.')
  return data
}

/* ---------------------------------------------- pós-pagamento (sem login) */

/** Confere a sessão do Stripe e devolve o e-mail de quem pagou. */
export function verificarPagamento(sessionId) {
  return publico('cwide-comecar', { session_id: sessionId, acao: 'verificar' })
}

/** Cria a empresa e o usuário admin. O e-mail vem do Stripe, não daqui. */
export function criarConta({ session_id, nome, empresa, senha }) {
  return publico('cwide-comecar', { session_id, acao: 'criar_conta', nome, empresa, senha })
}

/** Guarda em que passo o wizard parou, para quem fechar a aba voltar nele. */
export function marcarEtapa(session_id, etapa) {
  return publico('cwide-comecar', { session_id, acao: 'marcar_etapa', etapa })
}

/* --------------------------------------------- primeiro acesso (sem login) */

export function verificarPrimeiroAcesso(email) {
  return publico('primeiro-acesso', { email, acao: 'verificar' })
}

export function definirPrimeiraSenha(email, senha) {
  return publico('primeiro-acesso', { email, acao: 'definir_senha', senha })
}

/* ------------------------------------------------- equipe (já logado como admin) */

/** Cadastra a pessoa sem senha; ela mesma define no primeiro acesso. */
export async function criarColaborador({ email, nome, cargo, papel }) {
  const { data, error } = await supabase.functions.invoke('criar-colaborador', {
    body: { email, nome, cargo, papel },
  })
  if (error) {
    let detalhe = error.message
    try { const b = await error.context?.json?.(); if (b?.error) detalhe = b.error } catch { /* */ }
    throw new Error(detalhe)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

export const PAPEIS = [
  { valor: 'vendedor',           label: 'Vendedor',            desc: 'CRM, tarefas, prospecção' },
  { valor: 'diretora_comercial', label: 'Diretor comercial',   desc: 'Tudo do vendedor, mais projetos' },
  { valor: 'social_media',       label: 'Social media',        desc: 'Marketing e conteúdo' },
  { valor: 'rh',                 label: 'RH',                  desc: 'Pessoas e tarefas' },
  { valor: 'socio',              label: 'Sócio',               desc: 'Quase tudo, sem configurações' },
  { valor: 'admin',              label: 'Administrador',       desc: 'Acesso total, incluindo cobrança' },
]
