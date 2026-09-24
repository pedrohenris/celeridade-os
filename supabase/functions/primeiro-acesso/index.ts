/**
 * primeiro-acesso — o colaborador define a própria senha na primeira entrada.
 *
 * verify_jwt = FALSE: quem chega aqui ainda não tem login.
 *
 * ⚠️ RISCO ACEITO (Pedro, 12/08/2026, com o trade-off na mesa): o e-mail
 * sozinho NÃO prova identidade. Dentro da janela de 48h, quem souber o
 * endereço de um colega pode criar a senha antes dele. A janela limita a
 * exposição; não fecha o buraco. Fecha de vez com link mágico por e-mail
 * transacional, ou código repassado fora do sistema.
 *
 * Por isso tudo aqui é registrado em primeiro_acesso_log.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const db = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { autoRefreshToken: false, persistSession: false } },
)

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  let body: any = {}
  try { body = await req.json() } catch { return json({ error: 'json inválido' }, 400) }

  const email = String(body.email ?? '').trim().toLowerCase()
  if (!email || !email.includes('@')) return json({ error: 'Digite seu e-mail.' }, 400)

  const ip = req.headers.get('x-forwarded-for') ?? null
  const ua = req.headers.get('user-agent') ?? null
  const registrar = (resultado: string, empresa_id: string | null = null) =>
    db.from('primeiro_acesso_log').insert({ email, empresa_id, resultado, ip, user_agent: ua })

  const { data: perfil } = await db.from('profiles')
    .select('id, nome, email, empresa_id, primeiro_acesso_ate, ativo')
    .ilike('email', email).maybeSingle()

  // Mesma resposta para "não existe" e "não elegível": quem está sondando não
  // descobre quais e-mails existem na base.
  const recusa = 'Esse e-mail não está liberado para primeiro acesso. Fale com o administrador da sua empresa.'

  if (!perfil || !perfil.ativo || !perfil.primeiro_acesso_ate) {
    await registrar(perfil ? 'fora_da_janela' : 'nao_encontrado', perfil?.empresa_id ?? null)
    return json({ error: recusa }, 403)
  }
  if (new Date(perfil.primeiro_acesso_ate) < new Date()) {
    await registrar('fora_da_janela', perfil.empresa_id)
    return json({ error: 'O prazo do seu primeiro acesso expirou. Peça ao administrador para liberar de novo.' }, 403)
  }

  const acao = body.acao ?? 'verificar'

  if (acao === 'verificar') {
    await registrar('liberado', perfil.empresa_id)
    return json({ ok: true, nome: perfil.nome, email: perfil.email })
  }

  if (acao === 'definir_senha') {
    const senha = String(body.senha ?? '')
    if (senha.length < 8) return json({ error: 'A senha precisa de pelo menos 8 caracteres.' }, 400)

    const { error } = await db.auth.admin.updateUserById(perfil.id, {
      password: senha,
      email_confirm: true,
    })
    if (error) return json({ error: 'Não consegui definir a senha: ' + error.message }, 400)

    // Fecha a janela na hora. Sem isso o e-mail continuaria valendo como
    // credencial e daria para trocar a senha de novo depois.
    await db.from('profiles')
      .update({ primeiro_acesso_ate: null })
      .eq('id', perfil.id)

    await registrar('senha_definida', perfil.empresa_id)
    return json({ ok: true, email: perfil.email })
  }

  return json({ error: 'ação desconhecida' }, 400)
})
