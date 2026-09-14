/**
 * googleVault.js — conexão da conta Google via cofre OAuth server-side (Fase 1).
 * Diferente do googleCalendar.js (client-side antigo): aqui o token fica cifrado
 * no Supabase e renova sozinho. Cobre Calendar + Gmail + Drive.
 */
import { supabase } from './supabase'

// Inicia o consentimento: pega a URL do oauth-start e redireciona o navegador.
export async function conectarGoogle() {
  const { data, error } = await supabase.functions.invoke('oauth-start', { body: { provider: 'google' } })
  if (error) {
    let msg = error.message
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error } catch { /* noop */ }
    throw new Error(msg)
  }
  if (data?.error) throw new Error(data.error)
  if (!data?.url) throw new Error('Não recebi a URL de consentimento.')
  window.location.href = data.url
}

// Conexão Google do usuário atual (cada um conecta a própria conta).
export async function statusGoogle(userId) {
  let q = supabase.from('oauth_connections')
    .select('id, display_name, status, expires_at, scopes, conectado_por, updated_at')
    .eq('provider', 'google').eq('status', 'ativo')
    .order('updated_at', { ascending: false })
  if (userId) q = q.eq('conectado_por', userId)
  const { data } = await q.limit(1).maybeSingle()
  return data ?? null
}

export async function desconectarGoogle(id) {
  const { error } = await supabase.from('oauth_connections').update({ status: 'revogado' }).eq('id', id)
  if (error) throw new Error(error.message)
}
