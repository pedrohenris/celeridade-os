// participantes.js — participantes múltiplos de uma tarefa (tarefa_participantes).
// Mantém `tasks.responsavel` como dono/owner (filtros e kanban continuam usando ele);
// participantes é o conjunto exibido nos avatares (inclui, tipicamente, o responsável).

import { supabase } from './supabase'

// Busca participantes de várias tarefas de uma vez. Retorna Map(tarefaId -> profile[]).
export async function fetchParticipantesPorTarefas(tarefaIds = []) {
  const ids = [...new Set(tarefaIds.filter(Boolean))]
  const map = new Map()
  if (ids.length === 0) return map

  const { data, error } = await supabase
    .from('tarefa_participantes')
    .select('tarefa_id, profile:profiles(id, nome, email, avatar_url)')
    .in('tarefa_id', ids)

  if (error) { console.error('Erro ao buscar participantes', error); return map }

  for (const row of data ?? []) {
    if (!row.profile) continue
    if (!map.has(row.tarefa_id)) map.set(row.tarefa_id, [])
    map.get(row.tarefa_id).push(row.profile)
  }
  return map
}

// Substitui a lista de participantes de uma tarefa (delete-all + insert).
export async function salvarParticipantes(tarefaId, profileIds = []) {
  const ids = [...new Set(profileIds.filter(Boolean))]

  const { error: delErr } = await supabase.from('tarefa_participantes').delete().eq('tarefa_id', tarefaId)
  if (delErr) throw delErr

  if (ids.length === 0) return

  const { error: insErr } = await supabase
    .from('tarefa_participantes')
    .insert(ids.map(profile_id => ({ tarefa_id: tarefaId, profile_id })))
  if (insErr) throw insErr
}
