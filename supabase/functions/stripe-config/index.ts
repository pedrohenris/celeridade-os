/**
 * stripe-config — admin/sócio salvam as credenciais do Stripe e conferem status.
 *
 * As chaves ficam em private.secrets (schema fora da API REST), lidas só pelas
 * Edge Functions. Nunca voltam para o navegador: o status devolve booleano.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const NOMES = ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'STRIPE_EMPRESA_ID']

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  const url = Deno.env.get('SUPABASE_URL')!
  const service = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })
  const { data: { user }, error: uErr } = await asUser.auth.getUser()
  if (uErr || !user) return json({ error: 'não autenticado' }, 401)

  const { data: prof } = await service.from('profiles')
    .select('role, empresa_id, empresa_ativa_id').eq('id', user.id).single()
  if (!prof || !['admin', 'socio'].includes(prof.role)) return json({ error: 'sem permissão' }, 403)

  let body: any = {}
  try { body = await req.json() } catch { /* status é o padrão */ }
  const action = body.action ?? 'status'

  if (action === 'save') {
    // A chave é validada antes de ser guardada, senão o erro só aparece na
    // primeira venda, que é o pior momento possível.
    //
    // A validação bate em /v1/customers de propósito, e não em /v1/account:
    // chave restrita (rk_) é o jeito certo de fazer isso, e ela não tem acesso
    // aos dados cadastrais da conta. Pedir /v1/account obrigaria a abrir uma
    // permissão que esta integração não usa para nada.
    if (body.secret_key) {
      const chave = String(body.secret_key).trim()
      if (!/^(sk|rk)_(live|test)_/.test(chave)) {
        return json({ error: 'Isso não parece uma chave secreta. Ela começa com sk_ (padrão) ou rk_ (restrita). Se começa com pk_, é a publicável — essa não serve aqui.' }, 400)
      }

      const r = await fetch('https://api.stripe.com/v1/customers?limit=1', {
        headers: { Authorization: `Bearer ${chave}` },
      })
      if (!r.ok) {
        const e = await r.json().catch(() => ({}))
        const msg = String(e?.error?.message ?? r.status)
        // Erro de permissão em chave restrita: diga o que marcar, não só o que falhou.
        if (r.status === 403 || /permission/i.test(msg)) {
          return json({
            error: 'A chave é válida, mas falta permissão nela. No Stripe, edite a chave restrita e marque: '
              + 'Customers (leitura), Subscriptions (leitura), Charges (leitura), PaymentIntents (leitura), '
              + 'Balance transactions (leitura) e Checkout Sessions (escrita). Detalhe do Stripe: ' + msg,
          }, 400)
        }
        return json({ error: 'O Stripe recusou a chave: ' + msg }, 400)
      }
      await service.rpc('set_app_secret', { p_name: 'STRIPE_SECRET_KEY', p_value: chave })
    }

    if (body.webhook_secret) {
      const ws = String(body.webhook_secret).trim()
      if (!ws.startsWith('whsec_')) {
        return json({ error: 'O secret do webhook começa com whsec_. Ele aparece na tela do endpoint no painel do Stripe, em "Signing secret".' }, 400)
      }
      await service.rpc('set_app_secret', { p_name: 'STRIPE_WEBHOOK_SECRET', p_value: ws })
    }

    // De qual empresa é esse dinheiro. O webhook roda como service_role, sem
    // auth.uid(), então não tem como descobrir isso sozinho na hora do evento.
    const empresaId = prof.empresa_ativa_id ?? prof.empresa_id
    if (empresaId) {
      await service.rpc('set_app_secret', { p_name: 'STRIPE_EMPRESA_ID', p_value: String(empresaId) })
    }
  }

  const status: Record<string, boolean> = {}
  for (const nome of NOMES) {
    const { data: tem } = await service.rpc('has_app_secret', { p_name: nome })
    status[nome] = !!tem
  }

  // Modo, para não descobrir que estava em teste só depois de vender.
  // Vem do prefixo da chave, não de /v1/account: chave restrita não lê a conta.
  let conta: { nome: string | null; modo: 'live' | 'teste'; restrita: boolean } | null = null
  if (status.STRIPE_SECRET_KEY) {
    const { data: chave } = await service.rpc('get_app_secret', { p_name: 'STRIPE_SECRET_KEY' })
    if (chave) {
      const k = String(chave)
      conta = { nome: null, modo: k.includes('_live_') ? 'live' : 'teste', restrita: k.startsWith('rk_') }
      // Nome da conta é enfeite: se a chave não tiver acesso, segue sem.
      const r = await fetch('https://api.stripe.com/v1/account', { headers: { Authorization: `Bearer ${k}` } })
      if (r.ok) {
        const a = await r.json()
        conta.nome = a.business_profile?.name ?? a.settings?.dashboard?.display_name ?? a.email ?? null
      }
    }
  }

  const { data: empresaSalva } = await service.rpc('get_app_secret', { p_name: 'STRIPE_EMPRESA_ID' })
  let empresaNome: string | null = null
  if (empresaSalva) {
    const { data: e } = await service.from('empresas').select('nome').eq('id', empresaSalva).maybeSingle()
    empresaNome = e?.nome ?? null
  }

  return json({
    ok: true,
    status,
    conta,
    empresaNome,
    webhookUrl: `${url}/functions/v1/stripe-webhook`,
  })
})
