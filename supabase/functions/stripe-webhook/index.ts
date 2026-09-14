/**
 * stripe-webhook — recebe eventos do Stripe e espelha no Financeiro.
 *
 * verify_jwt = FALSE. Quem autentica é a assinatura HMAC do próprio Stripe.
 *
 * Três coisas aqui não são estilo, são obrigatórias:
 *
 *  1. O corpo tem que ser lido CRU (req.text()). Fazer req.json() e depois
 *     re-serializar muda espaço em branco e a assinatura nunca fecha.
 *  2. O Stripe manda valor em CENTAVOS, sempre inteiro. Dividir por 100.
 *  3. empresa_id explícito. Quem escreve aqui é a service_role, que não tem
 *     auth.uid(), então o default current_empresa_id() gravaria NULL e o
 *     dinheiro sumiria de todas as telas.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2'

const STRIPE_API = 'https://api.stripe.com/v1'
const TOLERANCIA_SEG = 300 // janela anti-replay do Stripe

const centavosParaReais = (c: unknown): number => Math.round(Number(c ?? 0)) / 100

/** Eventos que valem dinheiro entrando. */
const RECEITA = ['checkout.session.completed', 'invoice.paid', 'invoice.payment_succeeded']

// ---------------------------------------------------------------- assinatura

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('')
}

async function hmacSha256(segredo: string, mensagem: string): Promise<string> {
  const enc = new TextEncoder()
  const chave = await crypto.subtle.importKey(
    'raw', enc.encode(segredo), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  return hex(await crypto.subtle.sign('HMAC', chave, enc.encode(mensagem)))
}

function comparaConstante(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let d = 0
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return d === 0
}

/**
 * Header: `t=1700000000,v1=abc...,v1=def...`
 * Assinado: `${t}.${corpoCru}`. Pode vir mais de um v1 durante rotação do secret.
 */
async function assinaturaConfere(cru: string, header: string, segredo: string): Promise<boolean> {
  let t = ''
  const v1: string[] = []
  for (const parte of header.split(',')) {
    const i = parte.indexOf('=')
    if (i < 0) continue
    const chave = parte.slice(0, i).trim()
    const valor = parte.slice(i + 1).trim()
    if (chave === 't') t = valor
    else if (chave === 'v1') v1.push(valor)
  }
  if (!t || v1.length === 0) return false

  const idade = Math.abs(Math.floor(Date.now() / 1000) - Number(t))
  if (!isFinite(idade) || idade > TOLERANCIA_SEG) return false

  const esperado = await hmacSha256(segredo, `${t}.${cru}`)
  return v1.some(s => comparaConstante(s, esperado))
}

// ------------------------------------------------------------------- helpers

async function stripeGet(caminho: string, chave: string): Promise<any | null> {
  try {
    const r = await fetch(`${STRIPE_API}${caminho}`, { headers: { Authorization: `Bearer ${chave}` } })
    return r.ok ? await r.json() : null
  } catch { return null }
}

/**
 * A taxa do Stripe não vem no charge: vem na balance_transaction.
 * Sem ela o DRE mostra receita bruta como se fosse líquida.
 * É best-effort — se falhar, grava só o bruto.
 */
async function buscarTaxa(chargeId: string | null, chave: string) {
  if (!chargeId || !chave) return { taxa: null as number | null, liquido: null as number | null }
  const ch = await stripeGet(`/charges/${chargeId}?expand[]=balance_transaction`, chave)
  const bt = ch?.balance_transaction
  if (!bt || typeof bt !== 'object') return { taxa: null, liquido: null }
  return { taxa: centavosParaReais(bt.fee), liquido: centavosParaReais(bt.net) }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'method not allowed' }), { status: 405 })
  }

  const url = Deno.env.get('SUPABASE_URL')!
  const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  const seg = async (nome: string): Promise<string> => {
    const { data } = await db.rpc('get_app_secret', { p_name: nome })
    return data ? String(data) : ''
  }

  // 1) Assinatura ---------------------------------------------------------
  const cru = await req.text()
  const header = req.headers.get('stripe-signature') ?? ''
  const webhookSecret = await seg('STRIPE_WEBHOOK_SECRET')

  if (!webhookSecret) {
    return new Response(JSON.stringify({ error: 'webhook secret não configurado' }), { status: 503 })
  }
  if (!header || !(await assinaturaConfere(cru, header, webhookSecret))) {
    return new Response(JSON.stringify({ error: 'assinatura inválida' }), { status: 401 })
  }

  let evento: any
  try { evento = JSON.parse(cru) } catch {
    return new Response(JSON.stringify({ error: 'json inválido' }), { status: 400 })
  }

  const empresaId = (await seg('STRIPE_EMPRESA_ID')) || null
  if (!empresaId) {
    return new Response(JSON.stringify({ error: 'STRIPE_EMPRESA_ID não configurado' }), { status: 503 })
  }

  // 2) Idempotência: o Stripe reentrega o mesmo evento em caso de timeout.
  //    A PK é o id do evento, então a segunda entrega bate em conflito e sai.
  const { error: dupErr } = await db.from('stripe_eventos').insert({
    id: evento.id, tipo: evento.type, payload: evento, empresa_id: empresaId,
  })
  if (dupErr) {
    if (dupErr.code === '23505') {
      return new Response(JSON.stringify({ ok: true, repetido: true }), { status: 200 })
    }
    return new Response(JSON.stringify({ error: 'db: ' + dupErr.message }), { status: 500 })
  }

  const marcar = (resultado: string, erro?: string) =>
    db.from('stripe_eventos').update({ resultado, erro: erro ?? null }).eq('id', evento.id)

  try {
    const chaveApi = await seg('STRIPE_SECRET_KEY')
    const obj = evento.data?.object ?? {}
    const tipo: string = evento.type

    // Pagamento de teste NÃO entra no Financeiro. Fica registrado em
    // stripe_pagamentos para dar para conferir que o caminho todo funciona,
    // mas dinheiro de mentira somado ao caixa real já deu problema antes.
    const ehLive = evento.livemode === true

    // --------------------------------------------------------- cliente
    /** Garante a linha do cliente antes de qualquer FK apontar para ela. */
    async function garantirCliente(customerId: string | null | undefined): Promise<string | null> {
      if (!customerId) return null
      const cli = await stripeGet(`/customers/${customerId}`, chaveApi)
      const email = cli?.email ?? obj?.customer_details?.email ?? null

      // Liga na base comercial pelo e-mail, que é o que existe nos dois lados.
      let leadId: string | null = null
      if (email) {
        const { data: lead } = await db.from('leads')
          .select('id').eq('empresa_id', empresaId).ilike('email', email).maybeSingle()
        leadId = lead?.id ?? null
      }

      await db.from('stripe_clientes').upsert({
        id: customerId,
        email,
        nome: cli?.name ?? obj?.customer_details?.name ?? null,
        lead_id: leadId,
        empresa_id: empresaId,
        raw: cli ?? null,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' })
      return customerId
    }

    /** Idem para assinatura: invoice.paid às vezes chega antes do subscription.created. */
    async function garantirAssinatura(subId: string | null | undefined): Promise<string | null> {
      if (!subId) return null
      const { data: existe } = await db.from('stripe_assinaturas').select('id').eq('id', subId).maybeSingle()
      if (existe) return subId
      const sub = await stripeGet(`/subscriptions/${subId}`, chaveApi)
      await db.from('stripe_assinaturas').upsert({
        id: subId,
        cliente_id: await garantirCliente(sub?.customer ?? obj?.customer),
        status: sub?.status ?? 'active',
        empresa_id: empresaId,
        raw: sub ?? null,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id' })
      return subId
    }

    /** Grava o pagamento e espelha no Financeiro (bruto como receita, taxa como despesa). */
    async function registrarPagamento(p: {
      id: string; origem: string; clienteId: string | null; assinaturaId: string | null
      descricao: string; valor: number; pagoEm: string; metodo: string | null
      chargeId: string | null; dealId: string | null; parcela: number | null; reciboUrl: string | null
    }) {
      const { taxa, liquido } = await buscarTaxa(p.chargeId, chaveApi)

      await db.from('stripe_pagamentos').upsert({
        id: p.id, origem: p.origem, cliente_id: p.clienteId, assinatura_id: p.assinaturaId,
        descricao: p.descricao, valor: p.valor, taxa, liquido: liquido ?? p.valor,
        status: ehLive ? 'pago' : 'teste', metodo: p.metodo, pago_em: p.pagoEm,
        deal_id: p.dealId, parcela: p.parcela, recibo_url: p.reciboUrl,
        empresa_id: empresaId, raw: obj, updated_at: new Date().toISOString(),
      }, { onConflict: 'id' })

      if (!ehLive) return

      if (p.valor > 0) {
        await db.from('movimentacoes').upsert({
          tipo: 'entrada',
          descricao: p.descricao,
          valor: p.valor,
          data: p.pagoEm.slice(0, 10),
          categoria: 'Receita',
          status: 'recebido',
          stripe_pagamento_id: p.id,
          empresa_id: empresaId,
        }, { onConflict: 'stripe_pagamento_id' })
      }

      // Taxa vira saída própria: receita fica bruta e o DRE fecha.
      if (taxa && taxa > 0) {
        await db.from('movimentacoes').upsert({
          tipo: 'saida',
          descricao: `Taxa Stripe — ${p.descricao}`,
          valor: taxa,
          data: p.pagoEm.slice(0, 10),
          categoria: 'Taxas',
          forma_pagamento: 'caixa',
          stripe_pagamento_id: `${p.id}:taxa`,
          empresa_id: empresaId,
        }, { onConflict: 'stripe_pagamento_id' })
      }
    }

    switch (tipo) {
      // ------------------------------------------- cobrança avulsa (Growth Tech)
      case 'checkout.session.completed': {
        const clienteId = await garantirCliente(obj.customer)

        // Assinatura fechada via Checkout também dispara este evento. O dinheiro
        // dela entra por invoice.paid — lançar aqui contaria a mesma venda duas vezes.
        if (obj.mode === 'subscription') {
          await garantirAssinatura(obj.subscription)
          await marcar('assinatura vinculada')
          break
        }
        if (obj.payment_status !== 'paid') {
          await marcar(`aguardando pagamento (${obj.payment_status})`)
          break
        }

        const md = obj.metadata ?? {}
        const pi = obj.payment_intent
          ? await stripeGet(`/payment_intents/${obj.payment_intent}`, chaveApi)
          : null

        await registrarPagamento({
          id: String(obj.payment_intent ?? obj.id),
          origem: 'checkout',
          clienteId,
          assinaturaId: null,
          descricao: md.descricao || `Stripe: ${md.produto || 'cobrança'}${md.parcela ? ` (parcela ${md.parcela})` : ''}`,
          valor: centavosParaReais(obj.amount_total),
          pagoEm: new Date((evento.created ?? Date.now() / 1000) * 1000).toISOString(),
          metodo: pi?.payment_method_types?.[0] ?? null,
          chargeId: pi?.latest_charge ?? null,
          dealId: md.deal_id || null,
          parcela: md.parcela ? Number(md.parcela) : null,
          reciboUrl: null,
        })
        await marcar(ehLive ? 'receita lançada' : 'teste — fora do Financeiro')
        break
      }

      // ------------------------------------------- fatura de assinatura (Celeridade)
      case 'invoice.paid':
      case 'invoice.payment_succeeded': {
        const clienteId = await garantirCliente(obj.customer)
        const assinaturaId = await garantirAssinatura(obj.subscription)
        const linha = obj.lines?.data?.[0]

        await registrarPagamento({
          id: String(obj.id),
          origem: 'assinatura',
          clienteId,
          assinaturaId,
          descricao: `Assinatura: ${linha?.description ?? obj.lines?.data?.[0]?.price?.nickname ?? 'Celeridade OS'}`,
          valor: centavosParaReais(obj.amount_paid),
          pagoEm: new Date((obj.status_transitions?.paid_at ?? evento.created) * 1000).toISOString(),
          metodo: 'card',
          chargeId: obj.charge ?? null,
          dealId: obj.metadata?.deal_id || null,
          parcela: null,
          reciboUrl: obj.hosted_invoice_url ?? null,
        })
        await marcar(ehLive ? 'fatura lançada' : 'teste — fora do Financeiro')
        break
      }

      case 'invoice.payment_failed': {
        const assinaturaId = await garantirAssinatura(obj.subscription)
        if (assinaturaId) {
          await db.from('stripe_assinaturas')
            .update({ status: 'past_due', updated_at: new Date().toISOString() })
            .eq('id', assinaturaId)
        }
        // De propósito não lança movimentação: cobrança que falhou não é dinheiro.
        await marcar('pagamento falhou — assinatura marcada past_due')
        break
      }

      // ------------------------------------------- assinaturas
      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted': {
        const clienteId = await garantirCliente(obj.customer)
        const item = obj.items?.data?.[0]
        const preco = item?.price

        await db.from('stripe_assinaturas').upsert({
          id: obj.id,
          cliente_id: clienteId,
          status: tipo.endsWith('deleted') ? 'canceled' : obj.status,
          produto_nome: preco?.nickname ?? item?.plan?.nickname ?? 'Celeridade OS',
          valor: centavosParaReais(preco?.unit_amount ?? item?.plan?.amount),
          intervalo: preco?.recurring?.interval ?? item?.plan?.interval ?? null,
          periodo_inicio: obj.current_period_start
            ? new Date(obj.current_period_start * 1000).toISOString().slice(0, 10) : null,
          periodo_fim: obj.current_period_end
            ? new Date(obj.current_period_end * 1000).toISOString().slice(0, 10) : null,
          cancela_no_fim: !!obj.cancel_at_period_end,
          cancelada_em: obj.canceled_at ? new Date(obj.canceled_at * 1000).toISOString() : null,
          empresa_id: empresaId,
          raw: obj,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'id' })
        await marcar(`assinatura ${obj.status}`)
        break
      }

      // ------------------------------------------- estorno
      case 'charge.refunded': {
        const pagamentoId = String(obj.payment_intent ?? obj.id)
        const devolvido = centavosParaReais(obj.amount_refunded)

        await db.from('stripe_pagamentos')
          .update({ status: 'reembolsado', updated_at: new Date().toISOString() })
          .eq('id', pagamentoId)

        if (devolvido > 0 && ehLive) {
          await db.from('movimentacoes').upsert({
            tipo: 'saida',
            descricao: `Estorno Stripe — ${obj.description ?? pagamentoId}`,
            valor: devolvido,
            data: new Date((evento.created ?? Date.now() / 1000) * 1000).toISOString().slice(0, 10),
            categoria: 'Outros',
            forma_pagamento: 'caixa',
            stripe_pagamento_id: `${pagamentoId}:estorno`,
            empresa_id: empresaId,
          }, { onConflict: 'stripe_pagamento_id' })
        }
        await marcar('estorno lançado')
        break
      }

      default:
        await marcar('ignorado')
    }
  } catch (e) {
    // 200 de propósito: erro nosso não deve fazer o Stripe reentregar em loop.
    // O evento fica gravado com o erro para reprocessar pelo painel.
    await marcar('erro', String(e?.message ?? e))
    return new Response(JSON.stringify({ ok: false, erro: String(e?.message ?? e) }), { status: 200 })
  }

  return new Response(JSON.stringify({ ok: true, tipo: evento.type }), {
    headers: { 'Content-Type': 'application/json' },
  })
})
