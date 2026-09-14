/**
 * googleEvents.js — lê e cria eventos na Google Agenda do usuário, via a
 * edge function google-calendar-events (cofre OAuth server-side + token-broker).
 * Diferente do googleCalendar.js (GIS client-side, usado só no Marketing).
 */
import { supabase } from './supabase'

async function invoke(body) {
  const { data, error } = await supabase.functions.invoke('google-calendar-events', { body })
  if (error) {
    let msg = error.message
    try { const j = await error.context?.json?.(); if (j?.error) msg = j.error } catch { /* noop */ }
    throw new Error(msg)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

// Lista eventos da agenda numa janela (ISO strings). Retorna [{id, titulo, inicio, fim, allDay, meet, htmlLink, ...}]
export async function listarEventosGoogle(timeMin, timeMax) {
  const data = await invoke({ action: 'list', timeMin, timeMax })
  return data?.eventos ?? []
}

// Cria um evento. evento = { titulo, data, horaInicio?, horaFim?, descricao?, local? }
export async function criarEventoGoogle({ evento, comMeet = false, convidados = [] }) {
  const data = await invoke({ action: 'create', evento, comMeet, convidados })
  return data?.evento ?? null
}
