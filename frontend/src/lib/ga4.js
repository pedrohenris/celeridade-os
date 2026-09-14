/**
 * ga4.js — relatórios do Google Analytics 4 (via edge ga4-report + cofre Google).
 */
import { supabase } from './supabase'

export async function ga4Report(escopo = 'todos') {
  const { data, error } = await supabase.functions.invoke('ga4-report', { body: { escopo } })
  if (error) {
    let msg = error.message, need = false
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error; need = !!j?.need_reconnect } catch { /* noop */ }
    const e = new Error(msg); e.needReconnect = need; throw e
  }
  if (data?.error) { const e = new Error(data.error); e.needReconnect = !!data.need_reconnect; throw e }
  return data
}
