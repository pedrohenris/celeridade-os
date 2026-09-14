// create-user — cria um usuário com senha definida pelo admin.
//
// Reescrita em 26/08/2026, quando a tela de Usuários passou a ficar visível para
// empresas-cliente (plano ND). Até aqui só admins da AI Start chegavam nela, e a
// versão anterior tinha dois defeitos que ninguém sentiu porque todo mundo que
// usava era de casa:
//
// 1. NÃO GRAVAVA empresa_id. O usuário nascia órfão. O handle_new_user só tem o
//    fallback "se só existe 1 empresa, usa ela" — com 5 empresas no banco ele não
//    dispara, e o perfil ficava com empresa_id NULL. Aí a trava RESTRICTIVE
//    (empresa_id = current_empresa_id()) devolve zero linha e a pessoa entra na
//    tela "Seu acesso ainda não está liberado". Já estava quebrado ANTES do ND.
//
// 2. Se o e-mail já existisse, a função TROCAVA A SENHA do dono e dava upsert no
//    perfil dele. Entre admins da mesma casa isso é conveniência; com cliente
//    externo na tela é tomada de conta: bastava digitar o e-mail de alguém de
//    outro tenant para assumir a conta. Agora e-mail de fora da própria empresa é
//    recusado, e só super_admin escapa disso.
//
// A empresa vem de empresa_ativa_id (a que o admin está VENDO) e não de
// empresa_id: quem administra duas empresas — o caso do Nathan, ND — criaria
// todo mundo na empresa errada.
import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import { createClient } from 'jsr:@supabase/supabase-js@2'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SERVICE_KEY  = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

// Papéis que um admin pode atribuir. Lista fechada de propósito: sem ela, um
// admin de empresa-cliente poderia inventar um papel que a RoleRoute não conhece
// (menu vazio) ou colar um papel interno em alguém de fora.
const ROLES_PERMITIDOS = ['admin', 'socio', 'diretora_comercial', 'vendedor', 'social_media', 'rh']

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const userJwt = req.headers.get('Authorization')?.replace('Bearer ', '')
    if (!userJwt) return json({ error: 'Unauthorized' }, 401)

    const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const { data: { user: callerUser }, error: authErr } = await supabaseAdmin.auth.getUser(userJwt)
    if (authErr || !callerUser) return json({ error: 'Unauthorized' }, 401)

    const { data: callerProfile } = await supabaseAdmin
      .from('profiles')
      .select('role, empresa_id, empresa_ativa_id, super_admin')
      .eq('id', callerUser.id)
      .single()

    if (!callerProfile || (callerProfile.role !== 'admin' && !callerProfile.super_admin)) {
      return json({ error: 'Apenas administradores podem criar usuários.' }, 403)
    }

    // A empresa que o admin está vendo agora, não a "casa" dele.
    const empresaAlvo: string | null =
      callerProfile.empresa_ativa_id ?? callerProfile.empresa_id ?? null

    if (!empresaAlvo) {
      return json({ error: 'Seu perfil não está vinculado a uma empresa. Não dá para criar usuários.' }, 400)
    }

    const { email, password, nome, cargo, role } = await req.json()

    if (!email || !password) return json({ error: 'E-mail e senha são obrigatórios.' }, 400)
    if (password.length < 6) return json({ error: 'A senha precisa ter pelo menos 6 caracteres.' }, 400)

    const papel = role ?? 'vendedor'
    if (!ROLES_PERMITIDOS.includes(papel)) return json({ error: 'Papel inválido.' }, 400)

    const emailNorm = String(email).trim().toLowerCase()

    // Quem já existe: recusa antes de mexer em qualquer senha. O perfil é lido com
    // service_role de propósito — precisa enxergar OUTROS tenants justamente para
    // poder dizer "esse e-mail não é seu".
    const { data: perfilExistente } = await supabaseAdmin
      .from('profiles')
      .select('id, empresa_id, nome')
      .ilike('email', emailNorm)
      .limit(1)
      .maybeSingle()

    if (perfilExistente && !callerProfile.super_admin) {
      if (perfilExistente.empresa_id !== empresaAlvo) {
        return json({
          error: 'Esse e-mail já pertence a um usuário de outra empresa. Peça para a pessoa entrar com a conta que já tem.',
        }, 409)
      }
    }

    const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
      email: emailNorm,
      password,
      email_confirm: true,
      // handle_new_user lê daqui. Sem empresa_id o perfil nasce órfão.
      user_metadata: { nome, cargo, role: papel, empresa_id: empresaAlvo },
    })

    let userId: string

    if (createErr) {
      const jaExiste = /already|registered|exists/i.test(createErr.message)
      if (!jaExiste) return json({ error: createErr.message }, 400)

      // Conflito sem perfil correspondente = conta de auth órfã, de dono
      // desconhecido. Trocar a senha dela às cegas é o buraco que esta reescrita
      // veio fechar.
      if (!perfilExistente) {
        return json({
          error: 'Já existe uma conta com esse e-mail, mas ela não pertence a nenhuma empresa. Chame o suporte da AI Start.',
        }, 409)
      }

      const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(perfilExistente.id, {
        password,
        email_confirm: true,
      })
      if (updateErr) return json({ error: updateErr.message }, 400)

      userId = perfilExistente.id
    } else {
      userId = created.user.id
    }

    // handle_new_user já inseriu o perfil no caminho feliz; este update fecha o
    // caso do conflito e corrige perfil que tenha nascido antes desta correção.
    //
    // `role` fica DE FORA de propósito. Existe um trigger protect_role_update()
    // que só deixa mudar o papel quando auth.uid() é de um admin — e chamada com
    // service_role não tem auth.uid(), então incluir role aqui derrubaria a
    // função com "Acesso negado". No caminho normal isso não custa nada: o
    // handle_new_user já gravou o papel certo a partir da metadata. Para trocar o
    // papel de alguém que JÁ existe, use o modal de edição da tela de Usuários,
    // que vai pelo JWT do próprio admin e satisfaz o trigger.
    const { error: profileErr } = await supabaseAdmin
      .from('profiles')
      .update({
        nome: nome ?? emailNorm.split('@')[0],
        cargo: cargo ?? '',
        ativo: true,
        empresa_id: empresaAlvo,
      })
      .eq('id', userId)

    if (profileErr) {
      return json({ error: 'Usuário criado mas o perfil falhou: ' + profileErr.message }, 500)
    }

    return json({
      success: true,
      user_id: userId,
      empresa_id: empresaAlvo,
      // Avisa a tela quando o papel pedido não pôde ser aplicado sozinho.
      aviso: perfilExistente && perfilExistente.empresa_id === empresaAlvo
        ? 'Usuário já existia: a senha foi redefinida, mas o papel continua o mesmo. Ajuste pelo botão de editar, se precisar.'
        : undefined,
    })

  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
