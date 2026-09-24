import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Gera/redefine uma senha aleatória para o usuário admin de uma empresa-cliente.
// Apenas super-admin. Confirma o e-mail e marca senha_temporaria=true. Devolve a senha em texto 1x.
function corsFor(o: string | null) {
  return { 'Access-Control-Allow-Origin': o ?? '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Vary': 'Origin' }
}
function genPassword(len = 12) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#%'
  const a = new Uint32Array(len); crypto.getRandomValues(a)
  return [...a].map((n) => chars[n % chars.length]).join('')
}

Deno.serve(async (req) => {
  const cors = corsFor(req.headers.get('origin'))
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } })
  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'Unauthorized' }, 401)
    const url = Deno.env.get('SUPABASE_URL')!, srk = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, anon = Deno.env.get('SUPABASE_ANON_KEY')!
    const caller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } })
    const { data: { user } } = await caller.auth.getUser()
    if (!user) return json({ error: 'Unauthorized' }, 401)
    const { data: prof } = await caller.from('profiles').select('super_admin').eq('id', user.id).single()
    if (!prof?.super_admin) return json({ error: 'Forbidden — apenas super-admin' }, 403)

    const { empresa_id, user_id } = await req.json()
    const admin = createClient(url, srk, { auth: { autoRefreshToken: false, persistSession: false } })

    let targetId: string | undefined = user_id
    if (!targetId) {
      if (!empresa_id) return json({ error: 'empresa_id ou user_id obrigatório' }, 400)
      const { data: profs } = await admin.from('profiles').select('id, role, created_at').eq('empresa_id', empresa_id).order('created_at', { ascending: true })
      const pick = (profs || []).find((p: any) => p.role === 'admin') || (profs || [])[0]
      if (!pick) return json({ error: 'Nenhum usuário encontrado para esta empresa' }, 404)
      targetId = pick.id as string
    }

    const { data: got } = await admin.auth.admin.getUserById(targetId)
    const senha = genPassword(12)
    const { error: upErr } = await admin.auth.admin.updateUserById(targetId, {
      password: senha, email_confirm: true,
      user_metadata: { ...(got?.user?.user_metadata || {}), senha_temporaria: true },
    })
    if (upErr) return json({ error: upErr.message }, 400)
    return json({ success: true, email: got?.user?.email ?? null, senha })
  } catch (e) {
    return json({ error: (e as Error).message ?? 'Internal error' }, 500)
  }
})
