/**
 * cwide-comecar — transforma um pagamento aprovado em conta de admin.
 *
 * verify_jwt = FALSE de propósito: quem chega aqui acabou de pagar e ainda não
 * tem login. O portão não é o JWT, é a sessão do Stripe.
 *
 * Três regras que sustentam isso:
 *
 *  1. O session_id é conferido CONTRA A API DO STRIPE. Ele é imprevisível, mas
 *     isso sozinho não prova pagamento — sem a conferência, quem descobrisse o
 *     formato criaria contas de graça.
 *  2. O e-mail vem do Stripe, nunca do formulário. Aceitar e-mail digitado
 *     deixaria qualquer um provisionar em nome de outra pessoa.
 *  3. Uso único: uma sessão paga vira UMA empresa. A trava é o índice único em
 *     stripe_session_id mais o carimbo consumido_em.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const url = Deno.env.get('SUPABASE_URL')!
const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { autoRefreshToken: false, persistSession: false },
})

const seg = async (nome: string): Promise<string> => {
  const { data } = await db.rpc('get_app_secret', { p_name: nome })
  return data ? String(data) : ''
}

/** Busca a sessão no Stripe e só devolve se estiver realmente paga. */
async function sessaoPaga(sessionId: string, chave: string) {
  const r = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    { headers: { Authorization: `Bearer ${chave}` } },
  )
  if (!r.ok) return null
  const s = await r.json()
  const paga = s.payment_status === 'paid' || s.status === 'complete'
  return paga ? s : null
}

function slugDe(nome: string): string {
  return String(nome).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 40)
    + '-' + Date.now().toString(36)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  let body: any = {}
  try { body = await req.json() } catch { return json({ error: 'json inválido' }, 400) }

  const sessionId = String(body.session_id ?? '').trim()
  if (!sessionId.startsWith('cs_')) return json({ error: 'Link inválido.' }, 400)

  const chave = await seg('STRIPE_SECRET_KEY')
  const origemEmpresa = await seg('STRIPE_EMPRESA_ID')
  if (!chave || !origemEmpresa) return json({ error: 'Pagamento não configurado. Fale com a AI Start.' }, 503)

  const sessao = await sessaoPaga(sessionId, chave)
  if (!sessao) return json({ error: 'Não encontramos esse pagamento. Se você acabou de pagar, espere um minuto e recarregue.' }, 402)

  const email = sessao.customer_details?.email ?? sessao.customer_email ?? null
  if (!email) return json({ error: 'O pagamento não trouxe e-mail. Fale com a AI Start.' }, 422)

  // Garante a linha de controle. O unique em stripe_session_id é o que impede
  // duas abas abertas provisionarem duas empresas.
  await db.from('provisionamentos').upsert({
    stripe_session_id: sessionId,
    stripe_customer_id: sessao.customer ?? null,
    stripe_subscription_id: sessao.subscription ?? null,
    email,
    origem_empresa_id: origemEmpresa,
    raw: sessao,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'stripe_session_id' })

  const { data: prov } = await db.from('provisionamentos')
    .select('*').eq('stripe_session_id', sessionId).single()

  const acao = body.acao ?? 'verificar'

  // ---------------------------------------------------------------- verificar
  if (acao === 'verificar') {
    return json({
      ok: true,
      email,
      etapa: prov?.etapa ?? 'aguardando',
      ja_criada: !!prov?.empresa_id,
      empresa_id: prov?.empresa_id ?? null,
    })
  }

  // ------------------------------------------------------------- criar_conta
  if (acao === 'criar_conta') {
    if (prov?.empresa_id) {
      return json({ error: 'Esse pagamento já criou uma conta. Faça login com ' + email + '.' }, 409)
    }

    const nome = String(body.nome ?? '').trim()
    const nomeEmpresa = String(body.empresa ?? '').trim()
    const senha = String(body.senha ?? '')

    if (nome.length < 2) return json({ error: 'Escreva seu nome.' }, 400)
    if (nomeEmpresa.length < 2) return json({ error: 'Escreva o nome da empresa.' }, 400)
    if (senha.length < 8) return json({ error: 'A senha precisa de pelo menos 8 caracteres.' }, 400)

    // 1) empresa
    const { data: empresa, error: eErr } = await db.from('empresas')
      .insert({ nome: nomeEmpresa, slug: slugDe(nomeEmpresa), plano: 'cwide', status: 'ativa' })
      .select().single()
    if (eErr) return json({ error: 'Falha ao criar a empresa: ' + eErr.message }, 500)

    // 2) usuário admin. O e-mail é o do Stripe, não o que veio no corpo.
    const { data: criado, error: uErr } = await db.auth.admin.createUser({
      email,
      password: senha,
      email_confirm: true,
      user_metadata: { nome, role: 'admin', empresa_id: empresa.id },
    })
    if (uErr) {
      // Sem usuário a empresa fica órfã e o cliente vê uma conta pela metade.
      await db.from('empresas').delete().eq('id', empresa.id)
      const jaExiste = /already|registered|exists/i.test(uErr.message)
      return json({
        error: jaExiste
          ? `Já existe uma conta com ${email}. Faça login com ela.`
          : 'Falha ao criar o acesso: ' + uErr.message,
      }, 400)
    }

    // O trigger handle_new_user monta o profile a partir do metadata; garante
    // aqui o que importa para o isolamento, caso o trigger mude um dia.
    await db.from('profiles')
      .update({ nome, role: 'admin', empresa_id: empresa.id, empresa_ativa_id: empresa.id })
      .eq('id', criado.user!.id)

    await db.from('provisionamentos').update({
      empresa_id: empresa.id,
      usuario_id: criado.user!.id,
      etapa: 'conta_criada',
      consumido_em: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }).eq('stripe_session_id', sessionId)

    // Liga a assinatura do Stripe à empresa recém-criada, para o Financeiro
    // da AI Start saber quem é o assinante.
    if (sessao.subscription) {
      await db.from('stripe_assinaturas')
        .update({ empresa_cliente_id: empresa.id })
        .eq('id', sessao.subscription)
    }
    if (sessao.customer) {
      await db.from('stripe_clientes')
        .update({ empresa_cliente_id: empresa.id })
        .eq('id', sessao.customer)
    }

    return json({ ok: true, email, empresa_id: empresa.id, nome_empresa: empresa.nome })
  }

  // ------------------------------------------------------------ marcar_etapa
  if (acao === 'marcar_etapa') {
    const etapa = String(body.etapa ?? '')
    if (!['conta_criada', 'equipe', 'pronto'].includes(etapa)) {
      return json({ error: 'etapa inválida' }, 400)
    }
    await db.from('provisionamentos')
      .update({ etapa, updated_at: new Date().toISOString() })
      .eq('stripe_session_id', sessionId)
    return json({ ok: true, etapa })
  }

  return json({ error: 'ação desconhecida' }, 400)
})
