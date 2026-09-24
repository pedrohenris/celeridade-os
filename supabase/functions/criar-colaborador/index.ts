/**
 * criar-colaborador — o admin cadastra a pessoa com e-mail, nome e função.
 * Sem senha: a própria pessoa define no "Primeiro acesso", dentro de 48h.
 *
 * A senha inicial é aleatória e NUNCA sai daqui. Ela existe só porque o
 * Supabase exige alguma, e é descartada quando a pessoa cria a dela.
 *
 * verify_jwt = true. Só admin, e só dentro da própria empresa.
 */
import { createClient } from 'jsr:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

const PAPEIS = ['admin', 'socio', 'rh', 'diretora_comercial', 'vendedor', 'social_media']
const JANELA_HORAS = 48

const url = Deno.env.get('SUPABASE_URL')!
const db = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { autoRefreshToken: false, persistSession: false },
})

function senhaDescartavel(): string {
  const a = new Uint32Array(24)
  crypto.getRandomValues(a)
  return [...a].map(n => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#%'[n % 59]).join('')
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405)

  const auth = req.headers.get('Authorization') ?? ''
  const comoUsuario = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  })
  const { data: { user }, error: uErr } = await comoUsuario.auth.getUser()
  if (uErr || !user) return json({ error: 'não autenticado' }, 401)

  const { data: eu } = await db.from('profiles')
    .select('role, super_admin, empresa_id, empresa_ativa_id').eq('id', user.id).single()
  if (!eu || (eu.role !== 'admin' && !eu.super_admin)) {
    return json({ error: 'Só o administrador pode cadastrar pessoas.' }, 403)
  }

  const empresaId = eu.empresa_ativa_id ?? eu.empresa_id
  if (!empresaId) return json({ error: 'Sua conta não está ligada a uma empresa.' }, 422)

  let body: any = {}
  try { body = await req.json() } catch { return json({ error: 'json inválido' }, 400) }

  const email = String(body.email ?? '').trim().toLowerCase()
  const nome = String(body.nome ?? '').trim()
  const cargo = String(body.cargo ?? '').trim() || null
  const papel = String(body.papel ?? 'vendedor')

  if (!email.includes('@')) return json({ error: 'E-mail inválido.' }, 400)
  if (nome.length < 2) return json({ error: 'Escreva o nome da pessoa.' }, 400)
  if (!PAPEIS.includes(papel)) return json({ error: 'Função inválida.' }, 400)

  const { data: jaTem } = await db.from('profiles').select('id').ilike('email', email).maybeSingle()
  if (jaTem) return json({ error: `Já existe uma conta com ${email}.` }, 409)

  const ate = new Date(Date.now() + JANELA_HORAS * 3600 * 1000).toISOString()

  const { data: criado, error: cErr } = await db.auth.admin.createUser({
    email,
    password: senhaDescartavel(),
    email_confirm: true,
    user_metadata: { nome, cargo, role: papel, empresa_id: empresaId },
  })
  if (cErr) return json({ error: 'Não consegui criar o acesso: ' + cErr.message }, 400)

  const { error: pErr } = await db.from('profiles').update({
    nome, cargo, role: papel, empresa_id: empresaId,
    empresa_ativa_id: empresaId, ativo: true,
    primeiro_acesso_ate: ate,
  }).eq('id', criado.user!.id)

  if (pErr) {
    // Perfil torto deixa a pessoa entrando sem empresa: melhor desfazer.
    await db.auth.admin.deleteUser(criado.user!.id)
    return json({ error: 'Falha ao montar o perfil: ' + pErr.message }, 500)
  }

  return json({
    ok: true,
    id: criado.user!.id,
    email, nome, cargo, papel,
    primeiro_acesso_ate: ate,
  })
})
