/**
 * tarefaTipos.js
 * Configuração centralizada de tipos, prioridades, status e recorrências de tarefas.
 */

import { hojeISO } from './datas'
export const TIPOS_TAREFA = {
  projeto:       { label: 'Projeto',     emoji: '📋', cor: '#2222FF', desc: 'Task do Kanban de um projeto' },
  crm_followup:  { label: 'Follow-up',   emoji: '📞', cor: '#10B981', desc: 'Próximo contato com lead/cliente' },
  marketing:     { label: 'Marketing',   emoji: '📣', cor: '#DB2777', desc: 'Produção/publicação de conteúdo' },
  avulsa:        { label: 'Avulsa',      emoji: '✨', cor: '#8B5CF6', desc: 'Tarefa pontual, sem projeto' },
}

export const STATUS_TAREFA = {
  pendente:    { label: 'Pendente',    cor: '#94A3B8', emoji: '⚪' },
  em_andamento:{ label: 'Em andamento',cor: '#2222FF', emoji: '🔵' },
  bloqueado:   { label: 'Bloqueado',   cor: '#EF4444', emoji: '🔴' },
  concluido:   { label: 'Concluído',   cor: '#10B981', emoji: '🟢' },
}

export const PRIORIDADES = {
  baixa:    { label: 'Baixa',    cor: '#94A3B8', emoji: '↓' },
  media:    { label: 'Média',    cor: '#2222FF', emoji: '→' },
  alta:     { label: 'Alta',     cor: '#E6B800', emoji: '↑' },
  urgente:  { label: 'Urgente',  cor: '#EF4444', emoji: '⚡' },
}

export const RECORRENCIAS = {
  nenhuma:    { label: 'Sem recorrência', emoji: '—' },
  diaria:     { label: 'Diária',          emoji: '📅' },
  semanal:    { label: 'Semanal',         emoji: '📆' },
  quinzenal:  { label: 'Quinzenal',       emoji: '🗓️' },
  mensal:     { label: 'Mensal',          emoji: '📊' },
}

export function tipoTarefaConfig(tipo) {
  return TIPOS_TAREFA[tipo] ?? TIPOS_TAREFA.avulsa
}

export function statusTarefaConfig(status) {
  return STATUS_TAREFA[status] ?? STATUS_TAREFA.pendente
}

export function prioridadeConfig(p) {
  return PRIORIDADES[p] ?? PRIORIDADES.media
}

// Helpers de data
export function isHoje(dateStr) {
  if (!dateStr) return false
  const hoje = hojeISO()
  return dateStr === hoje
}

export function isAtrasada(dateStr, status) {
  if (!dateStr || status === 'concluido') return false
  const hoje = hojeISO()
  return dateStr < hoje
}

export function isEstaSemana(dateStr) {
  if (!dateStr) return false
  const d = new Date(`${dateStr}T00:00:00`)
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const fimSemana = new Date(hoje)
  fimSemana.setDate(fimSemana.getDate() + (7 - hoje.getDay()))
  return d >= hoje && d <= fimSemana
}
