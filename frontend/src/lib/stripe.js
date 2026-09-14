/**
 * stripe.js — integração com o Stripe via Edge Functions.
 * As chaves vivem só no servidor (private.secrets); aqui só orquestramos.
 */
import { supabase } from './supabase'

async function invoke(fn, body) {
  const { data, error } = await supabase.functions.invoke(fn, { body })
  if (error) {
    let detalhe = error.message
    try { const b = await error.context?.json?.(); if (b?.error) detalhe = b.error } catch { /* */ }
    throw new Error(detalhe)
  }
  if (data?.error) throw new Error(data.error)
  return data
}

/** Status da conexão, modo (live/teste) e URL do webhook. Admin/sócio. */
export function stripeStatus() {
  return invoke('stripe-config', { action: 'status' })
}

/** Salva as credenciais. Campo em branco mantém o valor atual. */
export function stripeSalvarConfig({ secret_key, webhook_secret }) {
  return invoke('stripe-config', { action: 'save', secret_key, webhook_secret })
}

/**
 * Gera o link de cobrança.
 * Avulso:     { valor, descricao, email, deal_id?, parcela?, produto? }
 * Assinatura: { modo: 'assinatura', price_id, email }
 */
export function stripeCobrar(params) {
  return invoke('stripe-checkout', params)
}

/** MRR = soma das assinaturas ativas normalizada para mês. */
export function calcularMRR(assinaturas = []) {
  return assinaturas
    .filter(a => ['active', 'trialing'].includes(a.status))
    .reduce((s, a) => {
      const v = Number(a.valor || 0)
      return s + (a.intervalo === 'year' ? v / 12 : v)
    }, 0)
}
