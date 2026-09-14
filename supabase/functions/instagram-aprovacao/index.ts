// ════════════════════════════════════════════════════════════════════
// instagram-aprovacao — fluxo de aprovação de conteúdo de marketing.
// verify_jwt = true
//
// Body:
//   { action: 'solicitar', conteudo_id, data_publicacao? }
//     → status='revisao', avisa aprovadores (notificação no app + WhatsApp)
//   { action: 'aprovar', conteudo_id }
//     → status='agendado' (o cron `publicar-agendados` publica na hora marcada)
// ════════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN') ?? 'https://frontend-iota-lovat-53.vercel.app'
const cors = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Vary': 'Origin',
}
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

function normNumero(tel: string): string | null {
  const d = (tel ?? '').replace(/\D/g, '')
  if (d.length < 8) return null
  return d.startsWith('55') ? d : `55${d}`
}
function fmtBR(iso: string): string {
  try {
    return new Date(iso).toLocaleString('pt-BR', {
      timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  } catch { return iso }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'Unauthorized' }, 401)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const caller = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    })
    const { data: { user }, error: uErr } = await caller.auth.getUser()
    if (uErr || !user) return json({ error: 'Unauthorized' }, 401)

    const { data: profile } = await caller.from('profiles').select('empresa_id, nome, role').eq('id', user.id).single()
    const empresaId = profile?.empresa_id
    if (!empresaId) return json({ error: 'Sem empresa associada.' }, 403)

    const body = await req.json()
    const { action, conteudo_id } = body
    if (!conteudo_id) return json({ error: 'conteudo_id é obrigatório.' }, 400)

    // Lê o conteúdo via caller (respeita RLS → garante mesma empresa)
    const { data: conteudo } = await caller.from('conteudos')
      .select('id, titulo, empresa_id, status, data_publicacao, responsavel')
      .eq('id', conteudo_id).single()
    if (!conteudo) return json({ error: 'Conteúdo não encontrado.' }, 404)

    const admin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const sec = async (name: string) => (await admin.rpc('get_app_secret', { p_name: name })).data as string | null

    // ── solicitar aprovação ───────────────────────────────────────────
    if (action === 'solicitar') {
      const dp = body.data_publicacao ?? conteudo.data_publicacao
      if (!dp) return json({ error: 'Defina a data e o horário de publicação antes de enviar para aprovação.' }, 400)

      const baseUrl = (Deno.env.get('ALLOWED_ORIGIN') ?? 'https://frontend-iota-lovat-53.vercel.app').replace(/\/$/, '')
      const link = (typeof body.link === 'string' && body.link.startsWith('http'))
        ? body.link
        : `${baseUrl}/celeridade-marketing?conteudo=${conteudo.id}`

      await admin.from('conteudos').update({
        status: 'revisao', data_publicacao: dp, enviado_aprovacao_em: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq('id', conteudo.id)

      // Notificação no app para os aprovadores (admin/sócio) da empresa
      const { data: aprovadores } = await admin.from('profiles')
        .select('id').eq('empresa_id', empresaId).in('role', ['admin', 'socio']).eq('ativo', true)
      const rows = (aprovadores ?? []).map(a => ({
        user_id: a.id, empresa_id: empresaId, tipo: 'aprovacao_conteudo',
        titulo: 'Conteúdo aguardando aprovação',
        descricao: `"${conteudo.titulo}" — agendar para ${fmtBR(dp)}`,
        link, entidade_tipo: 'conteudo', entidade_id: conteudo.id,
      }))
      if (rows.length) await admin.from('notificacoes').insert(rows)

      // Ping no WhatsApp do aprovador (best-effort — não falha a requisição)
      let waOk = false
      let waErro: string | null = null
      try {
        const approver = await sec('marketing_approver_whatsapp')
        const numero = normNumero(approver ?? '')
        if (!numero) { waErro = 'número do aprovador não configurado' }
        else {
          const { data: inst } = await admin.from('whatsapp_instances')
            .select('instance_name, status').eq('empresa_id', empresaId).eq('ativo', true)
            .eq('status', 'conectado').order('created_at').limit(1).maybeSingle()
          const evoUrl = await sec('evolution_api_url')
          const evoKey = await sec('evolution_api_key')
          if (!inst?.instance_name) { waErro = 'nenhum WhatsApp conectado na empresa' }
          else if (!evoUrl || !evoKey) { waErro = 'Evolution não configurada' }
          else {
            const texto =
              `*Aprovação de conteúdo* 📣\n\n` +
              `"${conteudo.titulo}"\n` +
              `🗓️ Agendar para: ${fmtBR(dp)}\n` +
              `👤 Enviado por: ${profile?.nome ?? 'Social Media'}\n\n` +
              `Abrir o card para aprovar:\n${link}\n\n` +
              `Ao aprovar, é publicado automaticamente no horário.`
            const r = await fetch(`${String(evoUrl).replace(/\/$/, '')}/message/sendText/${inst.instance_name}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', apikey: String(evoKey) },
              body: JSON.stringify({ number: numero, text: texto }),
            })
            waOk = r.ok
            if (!r.ok) waErro = `Evolution HTTP ${r.status}: ${(await r.text().catch(() => '')).slice(0, 180)}`
          }
        }
      } catch (e) { waErro = String(e); console.error('[instagram-aprovacao] whatsapp ping', String(e)) }

      return json({ success: true, status: 'revisao', whatsapp: waOk, whatsapp_erro: waErro })
    }

    // ── aprovar ───────────────────────────────────────────────────────
    if (action === 'aprovar') {
      if (!['admin', 'socio'].includes(profile?.role ?? '')) {
        return json({ error: 'Apenas admin/sócio podem aprovar.' }, 403)
      }
      if (!conteudo.data_publicacao) {
        return json({ error: 'Conteúdo sem data de publicação.' }, 400)
      }
      await admin.from('conteudos').update({
        status: 'agendado', aprovado_por: user.id, aprovado_em: new Date().toISOString(), updated_at: new Date().toISOString(),
      }).eq('id', conteudo.id)

      // Avisa quem enviou (responsável) que foi aprovado
      if (conteudo.responsavel && conteudo.responsavel !== user.id) {
        await admin.from('notificacoes').insert({
          user_id: conteudo.responsavel, empresa_id: empresaId, tipo: 'aprovacao_conteudo',
          titulo: 'Conteúdo aprovado',
          descricao: `"${conteudo.titulo}" foi aprovado e será publicado em ${fmtBR(conteudo.data_publicacao)}.`,
          link: '/celeridade-marketing', entidade_tipo: 'conteudo', entidade_id: conteudo.id,
        })
      }
      return json({ success: true, status: 'agendado' })
    }

    return json({ error: 'Ação inválida.' }, 400)
  } catch (err) {
    console.error('[instagram-aprovacao]', err)
    return json({ error: String(err) }, 500)
  }
})
