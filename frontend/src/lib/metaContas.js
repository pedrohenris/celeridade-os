/**
 * metaContas.js — gerenciar VÁRIAS contas de Instagram (AI Start + sócios).
 * Cada login do Instagram conecta uma conta; cada conteúdo aponta para uma delas.
 */
import { supabase } from './supabase'
import { requestFBLogin, resolveIGAccount } from './metaGraph'

const DIAS = 55

export async function listarContasIG() {
  // RPC: contas ATIVAS da empresa (compartilhadas com o time, sem expor o token).
  const { data } = await supabase.rpc('listar_contas_ig')
  return data ?? []
}

// Abre o login do Instagram (popup) e adiciona/atualiza a conta escolhida.
export async function conectarContaIG(userId) {
  const userToken = await requestFBLogin()
  const acc = await resolveIGAccount(userToken)
  const { data, error } = await supabase.from('meta_accounts').upsert({
    user_id: userId,
    ig_user_id: acc.igUserId,
    ig_name: acc.igUsername,
    page_token: acc.pageToken,
    expires_at: new Date(Date.now() + DIAS * 86_400_000).toISOString(),
    is_active: true,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,ig_user_id' }).select('id, ig_name, ig_user_id').single()
  if (error) throw new Error(error.message)
  return data
}

// Desconecta (mantém o registro p/ histórico, invalida o token).
export async function desconectarContaIG(id) {
  const { error } = await supabase.from('meta_accounts')
    .update({ is_active: false, page_token: null, updated_at: new Date().toISOString() }).eq('id', id)
  if (error) throw new Error(error.message)
}
