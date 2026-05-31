/**
 * cakto.js — integração com o gateway Cakto via Edge Functions.
 * Credenciais ficam só no servidor (private.secrets); aqui só orquestramos.
 */
import { supabase } from './supabase'

async function invoke(fn, body) {
  const { data, error } = await supabase.functions.invoke(fn, { body })
  if (error) {
    let detail = error.message
    try { const b = await error.context?.json?.(); if (b?.error) detail = b.error } catch { /* */ }
    throw new Error(detail)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

/** Status da conexão + URL do webhook (admin/sócio) */
export function caktoStatus() {
  return invoke('cakto-config', { action: 'status' })
}

/** Salva credenciais da Cakto (admin/sócio) */
export function caktoSalvarConfig({ client_id, client_secret, webhook_secret }) {
  return invoke('cakto-config', { action: 'save', client_id, client_secret, webhook_secret })
}

/** Sincroniza pedidos da Cakto → cakto_transacoes + movimentações (entradas) */
export function caktoSincronizar() {
  return invoke('cakto-sync', {})
}
