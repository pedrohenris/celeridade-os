// notificar-followup — notifica no WhatsApp o responsavel por um follow-up (tabela followups, Prospeccao/CRM).
// Dois modos:
//   { followup_id }      -> na criacao (trigger AFTER INSERT em followups)
//   { modo: 'lembrete' } -> cron diario: follow-ups com data de HOJE (BRT) ainda nao realizados
// Destinatario = dono do lead/prospect (owner_id) ou, na falta, subido_por/criado_por.
// verify_jwt=false (X-Cron-Secret = cron_tarefa_secret, reaproveitado).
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
function fmtDataBRT(iso?: string | null) {
  if (!iso) return null
  const b = new Date(new Date(iso).getTime() - 3 * 3600 * 1000) // UTC -> BRT
  const dd = String(b.getUTCDate()).padStart(2, '0')
  const mm = String(b.getUTCMonth() + 1).padStart(2, '0')
  const yy = b.getUTCFullYear()
  const hh = String(b.getUTCHours()).padStart(2, '0')
  const mi = String(b.getUTCMinutes()).padStart(2, '0')
  const hora = (hh === '00' && mi === '00') ? '' : ` as ${hh}:${mi}`
  return `${dd}/${mm}/${yy}${hora}`
}

async function recipientFor(f: any) {
  if (f.lead_id) {
    const { data } = await admin.from('leads').select('owner_id, nome, empresa').eq('id', f.lead_id).maybeSingle()
    return { uid: data?.owner_id ?? f.criado_por, contato: data?.nome ?? data?.empresa ?? null, pagina: 'crm' }
  }
  if (f.prospect_id) {
    const { data } = await admin.from('prospects').select('owner_id, subido_por, nome, empresa').eq('id', f.prospect_id).maybeSingle()
    return { uid: data?.owner_id ?? data?.subido_por ?? f.criado_por, contato: data?.nome ?? data?.empresa ?? null, pagina: 'prospeccao' }
  }
  return { uid: f.criado_por, contato: null, pagina: 'crm' }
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

async function enviar(f: any, modo: 'novo' | 'lembrete', evoUrl: string, evoKey: string, baseUrl: string, cache: Map<string, string | null>) {
  const rec = await recipientFor(f)
  if (!rec.uid) return { id: f.id, skip: 'sem responsavel' }
  const { data: prof } = await admin.from('profiles').select('whatsapp').eq('id', rec.uid).maybeSingle()
  const numero = normNumero(prof?.whatsapp)
  if (!numero) return { id: f.id, skip: 'responsavel sem whatsapp' }
  const inst = await instanceFor(f.empresa_id, cache)
  if (!inst) return { id: f.id, skip: 'sem whatsapp conectado' }

  const linhas = [modo === 'lembrete' ? '*Follow-up de hoje* ⏰' : '*Novo follow-up agendado* 🔔', '']
  if (rec.contato) linhas.push(`📇 ${rec.contato}`)
  if (f.tipo) linhas.push(`🏷️ Tipo: ${f.tipo}`)
  const quando = fmtDataBRT(f.data_agendada)
  if (quando) linhas.push(`🗓️ ${modo === 'lembrete' ? 'Agendado para hoje' : 'Quando'}: ${quando}`)
  if (f.anotacoes) linhas.push(`📝 ${String(f.anotacoes).slice(0, 500)}`)
  linhas.push('', 'Abrir:', `${noSlash(baseUrl)}/${rec.pagina}`)
  const texto = linhas.join(NL)

  const r = await fetch(`${noSlash(evoUrl)}/message/sendText/${inst}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: evoKey },
    body: JSON.stringify({ number: numero, text: texto }),
  })
  if (!r.ok) {
    const detail = await r.text().catch(() => '')
    console.error('[notificar-followup] evolution', r.status, detail)
    return { id: f.id, ok: false, erro: `Evolution HTTP ${r.status}` }
  }
  return { id: f.id, ok: true }
}

const COLS = 'id, lead_id, prospect_id, tipo, data_agendada, anotacoes, criado_por, empresa_id'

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
      // Janela do dia em BRT (00h BRT = 03h UTC)
      const brt = new Date(Date.now() - 3 * 3600 * 1000)
      const start = new Date(Date.UTC(brt.getUTCFullYear(), brt.getUTCMonth(), brt.getUTCDate(), 3, 0, 0))
      const end = new Date(start.getTime() + 24 * 3600 * 1000)
      const { data: fups } = await admin.from('followups').select(COLS)
        .eq('realizado', false)
        .gte('data_agendada', start.toISOString())
        .lt('data_agendada', end.toISOString())
        .limit(300)
      const res = []
      for (const f of (fups ?? [])) res.push(await enviar(f, 'lembrete', String(evoUrl), String(evoKey), baseUrl, cache))
      return json({ ok: true, modo: 'lembrete', total: res.length, enviados: res.filter((r: any) => r.ok).length, res })
    }

    const followup_id = payload?.followup_id
    if (!followup_id) return json({ error: 'followup_id ausente' }, 400)
    const { data: f } = await admin.from('followups').select(COLS).eq('id', followup_id).maybeSingle()
    if (!f) return json({ ok: true, skipped: 'followup nao encontrado' })
    const out = await enviar(f, 'novo', String(evoUrl), String(evoKey), baseUrl, cache)
    return json({ ok: true, ...out })
  } catch (err) {
    console.error('[notificar-followup]', err)
    return json({ error: String(err) }, 500)
  }
})
