// ════════════════════════════════════════════════════════════════════
// gmail-send — envia um e-mail pela conta Google conectada do usuário
// (scope gmail.send), via Gmail API. Usa o token-broker (token sempre vivo).
// Opcional: registra a atividade na timeline do lead (lead_atividades).
// verify_jwt = true.
// Body: { to, subject, html, cc?, replyTo?, leadId? }
// ════════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY  = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ANON_KEY     = Deno.env.get('SUPABASE_ANON_KEY')!

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { autoRefreshToken: false, persistSession: false } })
const sec = async (name: string) => (await admin.rpc('get_app_secret', { p_name: name })).data as string | null

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const GMAIL_SCOPE = 'https://www.googleapis.com/auth/gmail.send'

// base64 (UTF-8 seguro, em blocos) e base64url
function bytesToB64(bytes: Uint8Array): string {
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return btoa(bin)
}
const b64utf8 = (s: string) => bytesToB64(new TextEncoder().encode(s))
const b64url  = (s: string) => b64utf8(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const encWord = (s: string) => `=?UTF-8?B?${b64utf8(s)}?=`   // RFC 2047 (assunto)

function montarMime({ from, to, cc, replyTo, subject, html }: Record<string, string>) {
  const headers = [
    `From: ${from}`,
    `To: ${to}`,
    cc ? `Cc: ${cc}` : '',
    replyTo ? `Reply-To: ${replyTo}` : '',
    `Subject: ${encWord(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
  ].filter(Boolean).join('\r\n')
  // corpo em base64 (quebrado em linhas de 76 p/ compatibilidade)
  const bodyB64 = b64utf8(html).replace(/(.{76})/g, '$1\r\n')
  return `${headers}\r\n\r\n${bodyB64}`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  try {
    const { to, subject, html, cc, replyTo, leadId } = await req.json()
    if (!to || !subject || !html) return json({ error: 'Faltam to, subject ou html.' }, 400)

    // 1) Quem chama
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
      auth: { persistSession: false },
    })
    const { data: { user } } = await userClient.auth.getUser()
    if (!user) return json({ error: 'Não autenticado.' }, 401)

    // 2) Conexão Google c/ permissão de e-mail
    const { data: conn } = await admin.from('oauth_connections')
      .select('id, empresa_id, display_name, scopes')
      .eq('provider', 'google').eq('status', 'ativo').eq('conectado_por', user.id)
      .order('updated_at', { ascending: false }).limit(1).maybeSingle()
    if (!conn) return json({ error: 'Conecte sua conta Google em Integrações primeiro.' }, 409)
    if (!(conn.scopes ?? []).includes(GMAIL_SCOPE)) {
      return json({ error: 'Sua conexão Google não tem permissão de e-mail. Reconecte em Integrações.' }, 409)
    }

    // 3) Token vivo
    const brokerSecret = await sec('oauth_broker_secret')
    const br = await fetch(`${SUPABASE_URL}/functions/v1/token-broker`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SERVICE_KEY}`, 'X-Broker-Secret': brokerSecret ?? '' },
      body: JSON.stringify({ connection_id: conn.id }),
    })
    const brData = await br.json().catch(() => ({}))
    if (!br.ok || !brData.access_token) {
      return json({ error: brData.error || 'Não consegui obter o token do Google. Reconecte a conta.' }, 502)
    }

    // 4) Monta e envia
    const raw = b64url(montarMime({ from: conn.display_name, to, cc, replyTo, subject, html }))
    const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${brData.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
    })
    const sent = await r.json().catch(() => ({}))
    if (!r.ok) return json({ error: sent?.error?.message || 'Falha ao enviar pelo Gmail.' }, 502)

    // 5) Loga atividade no lead (opcional)
    if (leadId) {
      const { data: lead } = await admin.from('leads').select('empresa_id').eq('id', leadId).maybeSingle()
      await admin.from('lead_atividades').insert({
        lead_id: leadId, tipo: 'email',
        descricao: `E-mail enviado: ${subject}`,
        meta: { to, subject, gmail_id: sent.id, de: conn.display_name },
        created_by: user.id,
        empresa_id: lead?.empresa_id ?? conn.empresa_id,
      })
    }

    return json({ id: sent.id, threadId: sent.threadId, de: conn.display_name })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
