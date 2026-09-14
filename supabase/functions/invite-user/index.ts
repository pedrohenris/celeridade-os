// invite-user — convida um usuario por e-mail. Cria o usuario (generateLink type=invite)
// e envia o convite pelo GMAIL do admin chamador (cofre OAuth). Fallback: e-mail padrao do Supabase.
// verify_jwt = true. Só admin/super_admin. CORS via ALLOWED_ORIGIN.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL   = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY    = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ANON_KEY       = Deno.env.get('SUPABASE_ANON_KEY')!
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? 'https://app.celeridadeos.com.br'

const cors = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Vary': 'Origin',
}
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.send'
const CRLF = String.fromCharCode(13, 10)
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
const sec = async (n: string) => (await admin.rpc('get_app_secret', { p_name: n })).data

function bytesToB64(bytes: Uint8Array): string {
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(bin)
}
const b64utf8 = (s: string) => bytesToB64(new TextEncoder().encode(s))
function b64url(s: string): string {
  let b = b64utf8(s).replaceAll('+', '-').replaceAll('/', '_')
  while (b.endsWith('=')) b = b.slice(0, -1)
  return b
}
const encWord = (s: string) => '=?UTF-8?B?' + b64utf8(s) + '?='
function chunk76(s: string): string {
  const parts: string[] = []
  for (let i = 0; i < s.length; i += 76) parts.push(s.slice(i, i + 76))
  return parts.join(CRLF)
}
function montarMime({ from, to, subject, html }: Record<string, string>): string {
  const headers = [
    'From: ' + from,
    'To: ' + to,
    'Subject: ' + encWord(subject),
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
  ].join(CRLF)
  return headers + CRLF + CRLF + chunk76(b64utf8(html))
}

function inviteHtml(nome: string, cargo: string, convidadoPor: string | null, link: string): string {
  const ola = nome ? ('Olá, ' + nome + '!') : 'Olá!'
  const cargoTxt = cargo ? (' como <strong>' + cargo + '</strong>') : ''
  const quem = convidadoPor ? (convidadoPor + ' convidou você') : 'Você foi convidado'
  return [
    `<div style='font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;color:#11121A;line-height:1.6'>`,
    `<h2 style='color:#2222FF;margin:0 0 8px'>Celeridade OS</h2>`,
    `<p>${ola}</p>`,
    `<p>${quem} para acessar o <strong>Celeridade OS</strong>${cargoTxt}. Clique abaixo para definir sua senha e entrar:</p>`,
    `<p style='margin:22px 0'><a href='${link}' style='background:#2222FF;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block'>Aceitar convite</a></p>`,
    `<p style='color:#8b8fa3;font-size:12px'>Se o botão não funcionar, copie e cole este link no navegador:<br>${link}</p>`,
    `</div>`,
  ].join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'Unauthorized' }, 401)

    const caller = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: authHeader } } })
    const { data: { user }, error: uErr } = await caller.auth.getUser()
    if (uErr || !user) return json({ error: 'Unauthorized' }, 401)

    const { data: prof } = await caller.from('profiles').select('role, empresa_id, empresa_ativa_id, super_admin, nome').eq('id', user.id).single()
    if (prof?.role !== 'admin' && !prof?.super_admin) return json({ error: 'Forbidden — only admins can invite users' }, 403)

    const { email, nome, cargo, role } = await req.json()
    if (!email) return json({ error: 'email is required' }, 400)
    const ROLES_PERMITIDOS = ['admin', 'socio', 'diretora_comercial', 'vendedor', 'social_media', 'rh']
    if (role && !ROLES_PERMITIDOS.includes(role)) return json({ error: 'Papel invalido.' }, 400)

    // A empresa do convite e a que o admin esta VENDO agora (empresa_ativa_id),
    // nao a "casa" dele. Quem administra mais de uma empresa - o caso do admin da
    // parceria ND, que responde por duas - convidaria todo mundo para a empresa
    // errada, calado, se isso saisse de empresa_id.
    const empresaAlvo = prof?.empresa_ativa_id ?? prof?.empresa_id ?? null
    if (!empresaAlvo) return json({ error: 'Seu perfil nao esta vinculado a uma empresa.' }, 400)

    const metadata = { nome: nome ?? '', cargo: cargo ?? '', role: role ?? 'vendedor', empresa_id: empresaAlvo }
    const redirectTo = ALLOWED_ORIGIN + '/aceitar-convite'

    // Conexao Google do admin (para enviar pelo Gmail)
    const { data: conn } = await admin.from('oauth_connections')
      .select('id, display_name, scopes')
      .eq('provider', 'google').eq('status', 'ativo').eq('conectado_por', user.id)
      .order('updated_at', { ascending: false }).limit(1).maybeSingle()
    const canGmail = !!conn && (conn.scopes ?? []).includes(GMAIL_SCOPE)

    if (!canGmail) {
      // Fallback: e-mail padrao do Supabase
      const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: metadata, redirectTo })
      if (error) return json({ error: error.message }, 400)
      return json({ success: true, via: 'supabase', user: data.user })
    }

    // Cria o usuario + gera o link de convite (NAO envia e-mail do Supabase)
    const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
      type: 'invite', email, options: { data: metadata, redirectTo },
    })
    if (linkErr) return json({ error: linkErr.message }, 400)
    const actionLink = linkData?.properties?.action_link
    if (!actionLink) return json({ error: 'Nao consegui gerar o link de convite.' }, 500)

    // Token vivo do Google (token-broker)
    const brokerSecret = await sec('oauth_broker_secret')
    const br = await fetch(SUPABASE_URL + '/functions/v1/token-broker', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + SERVICE_KEY, 'X-Broker-Secret': brokerSecret ?? '' },
      body: JSON.stringify({ connection_id: conn.id }),
    })
    const brData = await br.json().catch(() => ({}))
    if (!br.ok || !brData.access_token) {
      return json({ success: true, via: 'link', action_link: actionLink, aviso: 'Usuario criado, mas nao consegui o token do Google. Envie o link de convite manualmente.' })
    }

    const html = inviteHtml(nome ?? '', cargo ?? '', prof?.nome ?? null, actionLink)
    const raw = b64url(montarMime({ from: conn.display_name, to: email, subject: 'Convite para o Celeridade OS', html }))
    const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + brData.access_token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
    })
    const sent = await r.json().catch(() => ({}))
    if (!r.ok) {
      return json({ success: true, via: 'link', action_link: actionLink, aviso: 'Usuario criado, mas o envio pelo Gmail falhou (' + (sent?.error?.message || r.status) + '). Envie o link manualmente.' })
    }

    return json({ success: true, via: 'gmail', de: conn.display_name, user: linkData.user })
  } catch (err) {
    return json({ error: (err as Error)?.message ?? 'Internal server error' }, 500)
  }
})
