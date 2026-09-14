/**
 * gmail.js — envio de e-mail pela conta Google conectada (cofre/broker).
 * O servidor (edge gmail-send) usa o scope gmail.send e registra a atividade
 * no lead quando leadId é informado.
 */
import { supabase } from './supabase'

const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.send'

// Texto simples (com quebras de linha) → HTML básico e seguro
export function textoParaHtml(txt = '') {
  const esc = txt
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#1a1a1a;white-space:pre-wrap">${esc}</div>`
}

export async function enviarEmailGmail({ to, subject, html, text, cc, replyTo, leadId }) {
  const body = { to, subject, cc, replyTo, leadId, html: html ?? textoParaHtml(text ?? '') }
  const { data, error } = await supabase.functions.invoke('gmail-send', { body })
  if (error) {
    let msg = error.message
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error } catch { /* noop */ }
    throw new Error(msg)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

// A conexão Google do usuário tem permissão de e-mail?
export async function gmailDisponivel(userId) {
  if (!userId) return false
  const { data } = await supabase.from('oauth_connections')
    .select('scopes').eq('provider', 'google').eq('status', 'ativo').eq('conectado_por', userId)
    .order('updated_at', { ascending: false }).limit(1).maybeSingle()
  return Boolean(data && (data.scopes ?? []).includes(GMAIL_SCOPE))
}
