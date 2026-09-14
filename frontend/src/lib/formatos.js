/**
 * formatos.js — CRUD dos Formatos editoriais (categorias reutilizáveis de conteúdo).
 * Ex.: "Corte de Podcast", "React", "Notícia". Isolado por empresa via RLS.
 */
import { supabase } from './supabase'

export async function listarFormatos({ incluirInativos = false } = {}) {
  let q = supabase.from('formatos').select('*').order('ordem').order('nome')
  if (!incluirInativos) q = q.eq('ativo', true)
  const { data, error } = await q
  if (error) { console.warn('[formatos] listar', error.message); return [] }
  return data ?? []
}

export async function criarFormato({ nome, cor = '#2222FF', icone = null, descricao = null }) {
  const limpo = (nome || '').trim()
  if (!limpo) throw new Error('Dê um nome ao formato.')
  const { data, error } = await supabase.from('formatos')
    .insert({ nome: limpo, cor, icone, descricao })
    .select().single()
  if (error) throw new Error(error.message)
  return data
}

export async function atualizarFormato(id, patch) {
  const { data, error } = await supabase.from('formatos')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('id', id).select().single()
  if (error) throw new Error(error.message)
  return data
}

export const arquivarFormato = (id) => atualizarFormato(id, { ativo: false })

export async function excluirFormato(id) {
  const { error } = await supabase.from('formatos').delete().eq('id', id)
  if (error) throw new Error(error.message)
}
