/**
 * canais.js — canais de marketing + estratégia editável por canal.
 * Fase 1 (sem API). Fase 2+ pluga GA4/YouTube nas métricas.
 */
import { supabase } from './supabase'

const PADROES = [
  { canal: 'instagram', nome: 'Instagram',      cor: '#E1306C', status: 'ativo',    ordem: 1 },
  { canal: 'blog',      nome: 'Blog',           cor: '#E0A300', status: 'ativo',    ordem: 2 },
  { canal: 'paginas',   nome: 'Páginas / Site', cor: '#2222FF', status: 'ativo',    ordem: 3 },
  { canal: 'youtube',   nome: 'YouTube',        cor: '#FF0000', status: 'ativo',    ordem: 4 },
  { canal: 'linkedin',  nome: 'LinkedIn',       cor: '#0A66C2', status: 'em_breve', ordem: 5 },
]

export async function listarCanais() {
  let { data } = await supabase.from('canais_estrategia').select('*').order('ordem')
  // Garante os canais padrão (multi-tenant / primeiro acesso)
  if (!data || data.length === 0) {
    await supabase.from('canais_estrategia').upsert(PADROES, { onConflict: 'empresa_id,canal', ignoreDuplicates: true })
    const r = await supabase.from('canais_estrategia').select('*').order('ordem')
    data = r.data
  }
  return data ?? []
}

export async function atualizarCanal(id, patch) {
  const { error } = await supabase.from('canais_estrategia')
    .update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id)
  if (error) throw new Error(error.message)
}
