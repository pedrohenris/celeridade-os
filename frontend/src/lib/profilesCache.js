/**
 * profilesCache.js — cache compartilhado da lista de perfis.
 *
 * Por que existe: o Supabase deste projeto roda em us-west-2 e o time está no
 * Brasil, então cada round-trip custa caro (medido: 2–4s quando várias
 * requisições disparam juntas, embora a query leve ~13ms no banco).
 * `profiles` é dado de referência (dezenas de linhas, muda raramente) e era
 * buscado independentemente por ~20 componentes — cada tela abria várias
 * chamadas idênticas. Aqui uma só vai à rede; as demais reaproveitam.
 *
 * Requisições concorrentes compartilham a MESMA promise (evita estouro no
 * primeiro render, quando vários componentes montam ao mesmo tempo).
 */
import { supabase } from './supabase'

const TTL = 5 * 60 * 1000 // 5 min: perfil novo/renomeado aparece rápido o bastante
const COLUNAS = 'id, nome, email, avatar_url, cargo, role, ativo'

let cache = null      // { dados, em }
let voando = null     // promise em andamento

export function invalidarProfiles() {
  cache = null
  voando = null
}

/** Lista de perfis ativos. Use em vez de `supabase.from('profiles')...`. */
export async function getProfiles({ force = false } = {}) {
  const agora = Date.now()
  if (!force && cache && agora - cache.em < TTL) return cache.dados
  if (!force && voando) return voando

  voando = supabase
    .from('profiles')
    .select(COLUNAS)
    .eq('ativo', true)
    .order('nome')
    .then(({ data, error }) => {
      voando = null
      if (error) throw error
      cache = { dados: data ?? [], em: Date.now() }
      return cache.dados
    })
    .catch((e) => {
      voando = null
      // Falhou? devolve o que houver em cache em vez de quebrar a tela.
      if (cache) return cache.dados
      throw e
    })

  return voando
}

/** Mapa id → perfil, para lookup O(1) sem refazer a busca. */
export async function getProfilesMap() {
  const lista = await getProfiles()
  return new Map(lista.map((p) => [p.id, p]))
}
