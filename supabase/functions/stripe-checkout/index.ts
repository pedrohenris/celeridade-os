/**
 * stripe-checkout — gera o link de cobrança sem sair do Celeridade.
 *
 * Dois modos:
 *   avulso     — Growth Tech. Uma parcela por vez, com o deal no metadata para
 *                o webhook saber de qual venda é o dinheiro quando ele cair.
 *   assinatura — Celeridade OS. Recorrente, a partir de um price do Stripe.
 *
 * O link volta pronto para mandar no WhatsApp. Nenhum dado de cartão passa
 * por aqui: quem coleta é a página do próprio Stripe.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const APP = 'https://app.celeridadeos.com.br'

/** A API do Stripe é form-encoded com colchetes: line_items[0][price_data][currency] */
function paraForm(obj: any, prefixo = '', saida = new URLSearchParams()): URLSearchParams {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null || v === '') continue
    const chave = prefixo ? `${prefixo}[${k}]` : k
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        if (item && typeof item === 'object') paraForm(item, `${chave}[${i}]`, saida)
        else saida.append(`${chave}[${i}]`, String(item))
      })
    } else if (v && typeof v === 'object') {
      paraForm(v, chave, saida)
    } else {
      saida.append(chave, String(v))
    }
  }
  return saida
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  const url = Deno.env.get('SUPABASE_URL')!
  const service = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: { user }, error: uErr } = await asUser.auth.getUser()
  if (uErr || !user) return json({ error: 'não autenticado' }, 401)

  const { data: prof } = await service.from('profiles').select('role').eq('id', user.id).single()
  if (!prof || !['admin', 'socio'].includes(prof.role)) return json({ error: 'sem permissão' }, 403)

  const { data: chave } = await service.rpc('get_app_secret', { p_name: 'STRIPE_SECRET_KEY' })
  if (!chave) return json({ error: 'Stripe não configurado. Vá em Financeiro → Stripe → Configurar.' }, 400)

  let body: any = {}
  try { body = await req.json() } catch { return json({ error: 'json inválido' }, 400) }

  const {
    modo = 'avulso', valor, descricao, email, nome,
    deal_id = null, parcela = null, produto = null, price_id = null,
  } = body

  const metadata: Record<string, string> = {}
  if (deal_id) metadata.deal_id = String(deal_id)
  if (parcela) metadata.parcela = String(parcela)
  if (produto) metadata.produto = String(produto)
  if (descricao) metadata.descricao = String(descricao)
  metadata.origem = 'celeridade'

  let payload: any

  if (modo === 'assinatura') {
    if (!price_id) {
      return json({ error: 'Falta o price_id. Ele fica no Stripe em Produtos → o preço recorrente → começa com price_.' }, 400)
    }
    payload = {
      mode: 'subscription',
      line_items: [{ price: price_id, quantity: 1 }],
      customer_email: email || undefined,
      success_url: `${APP}/financeiro?stripe=ok`,
      cancel_url: `${APP}/financeiro?stripe=cancelado`,
      metadata,
      subscription_data: { metadata },
      allow_promotion_codes: true,
    }
  } else {
    const n = Number(valor)
    if (!isFinite(n) || n <= 0) return json({ error: 'Valor inválido.' }, 400)

    payload = {
      mode: 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'brl',
          // Stripe cobra em CENTAVOS. Sem o round, 13700.1 vira erro de inteiro.
          unit_amount: Math.round(n * 100),
          product_data: {
            name: descricao || produto || 'Cobrança AI Start',
            description: parcela ? `Parcela ${parcela}` : undefined,
          },
        },
      }],
      customer_email: email || undefined,
      success_url: `${APP}/financeiro?stripe=ok`,
      cancel_url: `${APP}/financeiro?stripe=cancelado`,
      metadata,
      payment_intent_data: { metadata },
    }
  }

  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${chave}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      // Clicar duas vezes no botão não cria duas cobranças.
      'Idempotency-Key': `celer-${deal_id ?? user.id}-${parcela ?? modo}-${Math.round(Number(valor) * 100) || price_id}`,
    },
    body: paraForm(payload).toString(),
  })

  const sessao = await r.json()
  if (!r.ok) {
    return json({ error: sessao?.error?.message ?? 'O Stripe recusou a cobrança.' }, 400)
  }

  return json({
    ok: true,
    url: sessao.url,
    id: sessao.id,
    expira_em: sessao.expires_at ? new Date(sessao.expires_at * 1000).toISOString() : null,
    modo: String(chave).includes('_live_') ? 'live' : 'teste',
  })
})
