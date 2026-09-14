// notificar-tarefa — notifica no WhatsApp o responsavel de uma tarefa.
// Modos:
//   { task_id }          -> na criacao (trigger AFTER INSERT em tasks)
//   { modo: 'lembrete' } -> cron diario: follow-ups (tipo crm_followup) com data de HOJE (BRT), nao concluidos
// verify_jwt=false (X-Cron-Secret = cron_tarefa_secret).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { autoRefreshToken: false, persistSession: false } },
)
const sec = async (n: string) => (await admin.rpc('get_app_secret', { p_name: n })).data
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })

const NL = String.fromCharCode(10)
const noSlash = (s: string) => (s.endsWith('/') ? s.slice(0, -1) : s)

function normNumero(tel?: string | null) {
  const d = (tel ?? '').replace(/[^0-9]/g, '')
  if (d.length < 8) return null
  return d.startsWith('55') ? d : `55${d}`
}
function fmtPrazo(data?: string | null, hora?: string | null) {
  if (!data) return null
  const [y, m, d] = data.split('-')
  let s = `${d}/${m}/${y}`
  if (hora) s += ` as ${String(hora).slice(0, 5)}`
  return s
}

async function instanceFor(empresaId: string, cache: Map<string, string | null>) {
  if (cache.has(empresaId)) return cache.get(empresaId)!
  const { data } = await admin.from('whatsapp_instances')
    .select('instance_name').eq('empresa_id', empresaId).eq('ativo', true).eq('status', 'conectado')
    .order('created_at').limit(1).maybeSingle()
  const name = data?.instance_name ?? null
  cache.set(empresaId, name)
  return name
}

async function sendForTask(t: any, modo: 'novo' | 'lembrete', evoUrl: string, evoKey: string, baseUrl: string, cache: Map<string, string | null>) {
  if (!t.responsavel) return { id: t.id, skip: 'sem responsavel' }
  const { data: resp } = await admin.from('profiles').select('whatsapp').eq('id', t.responsavel).maybeSingle()
  const numero = normNumero(resp?.whatsapp)
  if (!numero) return { id: t.id, skip: 'responsavel sem whatsapp' }
  const inst = await instanceFor(t.empresa_id, cache)
  if (!inst) return { id: t.id, skip: 'sem whatsapp conectado' }

  let criadorNome: string | null = null
  if (modo === 'novo' && t.criado_por && t.criado_por !== t.responsavel) {
    const { data: c } = await admin.from('profiles').select('nome').eq('id', t.criado_por).maybeSingle()
    criadorNome = c?.nome ?? null
  }
  const prazo = fmtPrazo(t.data_vencimento, t.hora_vencimento)
  const prio = (t.prioridade && !['media', 'média', 'normal'].includes(String(t.prioridade).toLowerCase())) ? t.prioridade : null
  const ehFollowup = t.tipo === 'crm_followup'
  const titulo = modo === 'lembrete' ? '*Follow-up de hoje* ⏰' : (ehFollowup ? '*Novo follow-up* 🔔' : '*Nova tarefa* 📋')

  const linhas = [titulo, '', `*${t.titulo}*`]
  if (t.descricao) linhas.push(String(t.descricao).slice(0, 600))
  if (prazo) linhas.push(`🗓️ ${modo === 'lembrete' ? 'Hoje' : 'Prazo'}: ${prazo}`)
  if (prio) linhas.push(`🔺 Prioridade: ${prio}`)
  if (criadorNome) linhas.push(`👤 Enviada por: ${criadorNome}`)
  linhas.push('', 'Abrir a tarefa:', `${noSlash(baseUrl)}/tarefas?tarefa=${t.id}`)
  const texto = linhas.join(NL)

  const r = await fetch(`${noSlash(evoUrl)}/message/sendText/${inst}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: evoKey },
    body: JSON.stringify({ number: numero, text: texto }),
  })
  if (!r.ok) {
    const detail = await r.text().catch(() => '')
    console.error('[notificar-tarefa] evolution', r.status, detail)
    return { id: t.id, ok: false, erro: `Evolution HTTP ${r.status}` }
  }
  return { id: t.id, ok: true }
}

const COLS = 'id, titulo, descricao, prioridade, data_vencimento, hora_vencimento, responsavel, criado_por, empresa_id, tipo'

Deno.serve(async (req) => {
  try {
    const provided = req.headers.get('x-cron-secret') ?? ''
    const expected = await sec('cron_tarefa_secret')
    if (!expected || provided !== expected) return json({ error: 'Unauthorized' }, 401)

    const evoUrl = await sec('evolution_api_url')
    const evoKey = await sec('evolution_api_key')
    if (!evoUrl || !evoKey) return json({ ok: true, skipped: 'evolution ausente' })
    const baseUrl = noSlash(Deno.env.get('ALLOWED_ORIGIN') ?? 'https://app.celeridadeos.com.br')
    const cache = new Map<string, string | null>()

    const payload = await req.json().catch(() => ({}))

    if (payload?.modo === 'lembrete') {
      const brt = new Date(Date.now() - 3 * 3600 * 1000)
      const hojeBRT = `${brt.getUTCFullYear()}-${String(brt.getUTCMonth() + 1).padStart(2, '0')}-${String(brt.getUTCDate()).padStart(2, '0')}`
      const { data: ts } = await admin.from('tasks').select(COLS)
        .eq('tipo', 'crm_followup').eq('data_vencimento', hojeBRT).neq('status', 'concluido')
        .not('responsavel', 'is', null).limit(300)
      const res = []
      for (const t of (ts ?? [])) res.push(await sendForTask(t, 'lembrete', String(evoUrl), String(evoKey), baseUrl, cache))
      return json({ ok: true, modo: 'lembrete', total: res.length, enviados: res.filter((r: any) => r.ok).length, res })
    }

    const { task_id } = payload
    if (!task_id) return json({ error: 'task_id ausente' }, 400)
    const { data: t } = await admin.from('tasks').select(COLS).eq('id', task_id).maybeSingle()
    if (!t) return json({ ok: true, skipped: 'task nao encontrada' })
    const out = await sendForTask(t, 'novo', String(evoUrl), String(evoKey), baseUrl, cache)
    return json({ ok: true, ...out })
  } catch (err) {
    console.error('[notificar-tarefa]', err)
    return json({ error: String(err) }, 500)
  }
})
