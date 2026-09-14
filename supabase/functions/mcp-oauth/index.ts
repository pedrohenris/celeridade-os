// mcp-oauth — Servidor de autorização OAuth 2.1 do conector MCP do Celeridade.
// Endpoints (servidos sob app.celeridadeos.com.br via rewrites do Vercel):
//   GET  /.well-known/oauth-protected-resource   -> metadata do recurso (RFC 9728)
//   GET  /.well-known/oauth-authorization-server -> metadata do AS (RFC 8414)
//   POST /oauth/register                          -> Dynamic Client Registration (RFC 7591)
//   GET  /oauth/authorize                         -> 302 p/ a página de login estática (/conectar.html)
//   POST /oauth/authorize                         -> autentica (Supabase) e emite o code (PKCE)
//   POST /oauth/token                             -> troca code/refresh por access token
// A página de login é estática no Vercel (o Supabase rebaixa text/html -> text/plain).
// verify_jwt=false (faz a própria validação).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const BASE = 'https://app.celeridadeos.com.br'
const MCP_RESOURCE = `${BASE}/mcp`
const ISSUER = BASE
const LOGIN_PAGE = `${BASE}/conectar.html`

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, content-type',
}
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })
const textErr = (msg: string, status = 400) =>
  new Response(msg, { status, headers: { ...CORS, 'Content-Type': 'text/plain; charset=utf-8' } })
const redirect = (loc: string) => new Response(null, { status: 302, headers: { ...CORS, Location: loc } })

const admin = () => createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } })

function b64url(bytes: Uint8Array) {
  let s = btoa(String.fromCharCode(...bytes))
  return s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
async function sha256bytes(s: string) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))
}
async function sha256hex(s: string) {
  return [...(await sha256bytes(s))].map((b) => b.toString(16).padStart(2, '0')).join('')
}
function rnd(prefix: string) {
  const a = new Uint8Array(32)
  crypto.getRandomValues(a)
  return prefix + [...a].map((b) => b.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const url = new URL(req.url)
  const route = url.pathname.split('/').filter(Boolean).pop()

  // ----- Discovery: Protected Resource Metadata (RFC 9728) -----
  if (route === 'oauth-protected-resource') {
    return json({
      resource: MCP_RESOURCE,
      authorization_servers: [ISSUER],
      bearer_methods_supported: ['header'],
    })
  }

  // ----- Discovery: Authorization Server Metadata (RFC 8414) -----
  if (route === 'oauth-authorization-server') {
    return json({
      issuer: ISSUER,
      authorization_endpoint: `${BASE}/oauth/authorize`,
      token_endpoint: `${BASE}/oauth/token`,
      registration_endpoint: `${BASE}/oauth/register`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['mcp'],
    })
  }

  // ----- Dynamic Client Registration (RFC 7591) -----
  if (route === 'register' && req.method === 'POST') {
    let body: any = {}
    try {
      body = await req.json()
    } catch { /* vazio */ }
    const redirect_uris: string[] = Array.isArray(body.redirect_uris) ? body.redirect_uris : []
    const client_id = rnd('cel_client_')
    await admin().from('mcp_oauth_clients').insert({
      client_id,
      client_name: body.client_name ?? 'MCP Client',
      redirect_uris,
      token_endpoint_auth_method: 'none',
    })
    return json(
      {
        client_id,
        client_name: body.client_name ?? 'MCP Client',
        redirect_uris,
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      },
      201,
    )
  }

  // ----- Authorize (GET = redireciona p/ a página de login estática) -----
  if (route === 'authorize' && req.method === 'GET') {
    const p = Object.fromEntries(url.searchParams.entries())
    const { data: client } = await admin()
      .from('mcp_oauth_clients')
      .select('redirect_uris')
      .eq('client_id', p.client_id ?? '')
      .maybeSingle()
    if (!client) return textErr('client_id inválido.', 400)
    if (!p.redirect_uri || !(client.redirect_uris as string[]).includes(p.redirect_uri)) {
      return textErr('redirect_uri não registrado para este cliente.', 400)
    }
    if (p.code_challenge_method && p.code_challenge_method !== 'S256') {
      return textErr('Apenas PKCE S256 é suportado.', 400)
    }
    return redirect(`${LOGIN_PAGE}?${url.searchParams.toString()}`)
  }

  // ----- Authorize (POST = autentica e emite code) -----
  if (route === 'authorize' && req.method === 'POST') {
    const form = await req.formData()
    const p: Record<string, string> = {}
    for (const [k, v] of form.entries()) p[k] = String(v)
    const sb = admin()
    const { data: client } = await sb
      .from('mcp_oauth_clients')
      .select('redirect_uris')
      .eq('client_id', p.client_id ?? '')
      .maybeSingle()
    if (!client || !(client.redirect_uris as string[]).includes(p.redirect_uri)) {
      return textErr('Cliente/redirect inválido.', 400)
    }

    const backToLogin = (erro: string) => {
      const qs = new URLSearchParams({
        client_id: p.client_id ?? '',
        redirect_uri: p.redirect_uri ?? '',
        code_challenge: p.code_challenge ?? '',
        code_challenge_method: p.code_challenge_method ?? 'S256',
        state: p.state ?? '',
        scope: p.scope ?? 'mcp',
        resource: p.resource ?? MCP_RESOURCE,
        error: erro,
      })
      return redirect(`${LOGIN_PAGE}?${qs.toString()}`)
    }

    const authClient = createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false } })
    const { data: signin, error: signErr } = await authClient.auth.signInWithPassword({
      email: p.email,
      password: p.password,
    })
    if (signErr || !signin?.user) return backToLogin('1')
    const userId = signin.user.id
    const { data: prof } = await sb.from('profiles').select('empresa_id').eq('id', userId).maybeSingle()
    if (!prof?.empresa_id) return backToLogin('sememp')

    const code = rnd('cel_code_')
    await sb.from('mcp_oauth_codes').insert({
      code,
      client_id: p.client_id,
      user_id: userId,
      empresa_id: prof.empresa_id,
      redirect_uri: p.redirect_uri,
      code_challenge: p.code_challenge,
      resource: p.resource ?? MCP_RESOURCE,
      scope: p.scope ?? 'mcp',
      expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    })
    const sep = p.redirect_uri.includes('?') ? '&' : '?'
    const loc = `${p.redirect_uri}${sep}code=${encodeURIComponent(code)}${p.state ? `&state=${encodeURIComponent(p.state)}` : ''}`
    return redirect(loc)
  }

  // ----- Token endpoint -----
  if (route === 'token' && req.method === 'POST') {
    let p: Record<string, string> = {}
    const ct = req.headers.get('content-type') ?? ''
    if (ct.includes('application/json')) {
      p = await req.json()
    } else {
      const form = await req.formData()
      for (const [k, v] of form.entries()) p[k] = String(v)
    }
    const sb = admin()

    async function emitir(client_id: string, user_id: string, empresa_id: string, resource: string, scope: string) {
      const access = rnd('cel_at_')
      const refresh = rnd('cel_rt_')
      await sb.from('mcp_oauth_tokens').insert({
        access_token_hash: await sha256hex(access),
        refresh_token_hash: await sha256hex(refresh),
        client_id,
        user_id,
        empresa_id,
        resource,
        scope,
        expires_at: new Date(Date.now() + 3600 * 1000).toISOString(),
      })
      return json({ access_token: access, token_type: 'Bearer', expires_in: 3600, refresh_token: refresh, scope })
    }

    if (p.grant_type === 'authorization_code') {
      const { data: row } = await sb.from('mcp_oauth_codes').select('*').eq('code', p.code ?? '').maybeSingle()
      if (!row || row.used || new Date(row.expires_at) < new Date()) return json({ error: 'invalid_grant' }, 400)
      if (row.redirect_uri !== p.redirect_uri) return json({ error: 'invalid_grant', error_description: 'redirect_uri' }, 400)
      const challenge = b64url(await sha256bytes(p.code_verifier ?? ''))
      if (challenge !== row.code_challenge) return json({ error: 'invalid_grant', error_description: 'pkce' }, 400)
      await sb.from('mcp_oauth_codes').update({ used: true }).eq('code', row.code)
      return await emitir(row.client_id, row.user_id, row.empresa_id, row.resource, row.scope)
    }

    if (p.grant_type === 'refresh_token') {
      const hash = await sha256hex(p.refresh_token ?? '')
      const { data: row } = await sb
        .from('mcp_oauth_tokens')
        .select('*')
        .eq('refresh_token_hash', hash)
        .eq('revoked', false)
        .maybeSingle()
      if (!row) return json({ error: 'invalid_grant' }, 400)
      await sb.from('mcp_oauth_tokens').update({ revoked: true }).eq('id', row.id)
      return await emitir(row.client_id, row.user_id, row.empresa_id, row.resource, row.scope)
    }

    return json({ error: 'unsupported_grant_type' }, 400)
  }

  return json({ error: 'not_found', route }, 404)
})
