import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Provisiona um novo tenant (empresa) + convida o dono. Apenas super-admin (AI Start).
const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? 'https://frontend-iota-lovat-53.vercel.app'
const corsHeaders = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Vary': 'Origin',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'Unauthorized' }, 401)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

    const caller = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: userErr } = await caller.auth.getUser()
    if (userErr || !user) return json({ error: 'Unauthorized' }, 401)

    const { data: prof } = await caller.from('profiles').select('super_admin').eq('id', user.id).single()
    if (!prof?.super_admin) return json({ error: 'Forbidden — only super admins can provision tenants' }, 403)

    const { empresa_nome, owner_email, owner_nome, plano } = await req.json()
    if (!empresa_nome || !owner_email) return json({ error: 'empresa_nome and owner_email are required' }, 400)

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    // 1) Cria a empresa
    const slug = String(empresa_nome).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 40) + '-' + Date.now().toString(36)
    const { data: empresa, error: empErr } = await admin.from('empresas')
      .insert({ nome: empresa_nome, slug, plano: plano ?? 'trial', status: 'ativa' })
      .select().single()
    if (empErr) return json({ error: `Falha ao criar empresa: ${empErr.message}` }, 400)

    // 2) Convida o dono (vira admin da empresa via trigger handle_new_user)
    const { data: invited, error: invErr } = await admin.auth.admin.inviteUserByEmail(owner_email, {
      data: { nome: owner_nome ?? '', role: 'admin', empresa_id: empresa.id },
      redirectTo: `${ALLOWED_ORIGIN}/aceitar-convite`,
    })
    if (invErr) {
      // rollback da empresa se o convite falhar
      await admin.from('empresas').delete().eq('id', empresa.id)
      return json({ error: `Empresa criada mas convite falhou: ${invErr.message}` }, 400)
    }

    return json({ success: true, empresa, owner: invited.user })
  } catch (err) {
    return json({ error: (err as Error).message ?? 'Internal server error' }, 500)
  }
})
