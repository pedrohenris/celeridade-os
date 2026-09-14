/**
 * aprovacao.js — fluxo de aprovação de conteúdo (Instagram).
 * solicitar: Social Media envia para aprovação (avisa o aprovador no WhatsApp + sino).
 * aprovar:   admin/sócio aprova → status 'agendado' → o cron publica no horário.
 */
import { supabase } from './supabase'

async function invoke(action, payload) {
  const { data, error } = await supabase.functions.invoke('instagram-aprovacao', { body: { action, ...payload } })
  if (error) {
    let msg = error.message
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error } catch { /* noop */ }
    throw new Error(msg)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

export const solicitarAprovacao = (conteudoId, dataPublicacao, link) =>
  invoke('solicitar', { conteudo_id: conteudoId, data_publicacao: dataPublicacao, link })

export const aprovarConteudo = (conteudoId) =>
  invoke('aprovar', { conteudo_id: conteudoId })
