// ════════════════════════════════════════════════════════════════════
// google-calendar-sync — espelha tarefas (responsável = quem chama) e
// conteúdos agendados na Google Agenda da conta conectada pelo usuário.
// Usa o token-broker (token sempre vivo) e uma tabela de vínculo
// (google_calendar_links) p/ ser idempotente por conexão+item.
// verify_jwt = true (cada um sincroniza na própria agenda).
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

const TZ = 'America/Sao_Paulo'
const GCAL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'

// Etiqueta → colorId do Google Calendar
function corTarefa(t: any): string {
  if (t.status === 'concluido') return '8'           // Graphite (cinza)
  const venc = t.hora_vencimento
    ? new Date(`${t.data_vencimento}T${t.hora_vencimento}`)
    : new Date(`${t.data_vencimento}T23:59:59`)
  if (venc < new Date()) return '11'                 // Tomato (vermelho) — atrasada
  return '9'                                          // Blueberry (azul)
}
function corConteudo(c: any): string {
  return c.status === 'postado' ? '10' : '3'         // Basil (verde) / Grape (roxo)
}

// Constrói start/end do evento
function quandoTarefa(t: any) {
  if (t.hora_vencimento) {
    const hora = t.hora_vencimento.length === 5 ? `${t.hora_vencimento}:00` : t.hora_vencimento
    const start = `${t.data_vencimento}T${hora}`
    const endDt = new Date(`${start}`); endDt.setHours(endDt.getHours() + 1)
    const end = `${t.data_vencimento}T${String(endDt.getHours()).padStart(2,'0')}:${String(endDt.getMinutes()).padStart(2,'0')}:00`
    return { start: { dateTime: start, timeZone: TZ }, end: { dateTime: end, timeZone: TZ } }
  }
  const d = new Date(`${t.data_vencimento}T00:00:00`)
  const next = new Date(d); next.setDate(next.getDate() + 1)
  return { start: { date: t.data_vencimento }, end: { date: next.toISOString().slice(0, 10) } }
}
function quandoConteudo(c: any) {
  const start = new Date(c.data_publicacao)
  const end = new Date(start.getTime() + 30 * 60000)
  return { start: { dateTime: start.toISOString(), timeZone: TZ }, end: { dateTime: end.toISOString(), timeZone: TZ } }
}

async function gcalUpsert(token: string, eventId: string | null, payload: unknown): Promise<{ id: string } | null> {
  const url = eventId ? `${GCAL}/${eventId}` : GCAL
  const r = await fetch(url, {
    method: eventId ? 'PATCH' : 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  if (r.ok) return await r.json()
  // Evento foi apagado na agenda → recria
  if (eventId && (r.status === 404 || r.status === 410)) {
    const r2 = await fetch(GCAL, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    return r2.ok ? await r2.json() : null
  }
  return null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  try {
    // 1) Quem está chamando
    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
      auth: { persistSession: false },
    })
    const { data: { user } } = await userClient.auth.getUser()
    if (!user) return json({ error: 'Não autenticado.' }, 401)

    // 2) Conexão Google do usuário
    const { data: conn } = await admin.from('oauth_connections')
      .select('id, empresa_id, display_name')
      .eq('provider', 'google').eq('status', 'ativo').eq('conectado_por', user.id)
      .order('updated_at', { ascending: false }).limit(1).maybeSingle()
    if (!conn) return json({ error: 'Conecte sua conta Google em Integrações primeiro.' }, 409)

    // 3) Token vivo via broker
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
    const token: string = brData.access_token

    const ORIGIN = (await sec('app_base_url')) || 'https://frontend-iota-lovat-53.vercel.app'
    const desde = new Date(Date.now() - 30 * 864e5)
    const desdeDate = desde.toISOString().slice(0, 10)

    // 4) Itens a sincronizar
    const [{ data: tarefas }, { data: conteudos }] = await Promise.all([
      admin.from('tasks')
        .select('id, titulo, descricao, status, prioridade, data_vencimento, hora_vencimento')
        .eq('responsavel', user.id).eq('empresa_id', conn.empresa_id)
        .not('data_vencimento', 'is', null).gte('data_vencimento', desdeDate)
        .order('data_vencimento').limit(150),
      admin.from('conteudos')
        .select('id, titulo, status, canal, tipo, data_publicacao')
        .eq('empresa_id', conn.empresa_id)
        .not('data_publicacao', 'is', null).gte('data_publicacao', desde.toISOString())
        .order('data_publicacao').limit(120),
    ])

    // 5) Vínculos existentes (eventId por item)
    const { data: links } = await admin.from('google_calendar_links')
      .select('item_type, item_id, google_event_id').eq('connection_id', conn.id)
    const linkMap = new Map<string, string>()
    for (const l of links ?? []) linkMap.set(`${l.item_type}:${l.item_id}`, l.google_event_id)

    const itens: { tipo: 'tarefa' | 'conteudo'; row: any }[] = [
      ...((tarefas ?? []).map(row => ({ tipo: 'tarefa' as const, row }))),
      ...((conteudos ?? []).map(row => ({ tipo: 'conteudo' as const, row }))),
    ]

    let ok = 0, erros = 0
    // processa em lotes p/ não estourar tempo nem rate limit
    const LOTE = 6
    for (let i = 0; i < itens.length; i += LOTE) {
      const slice = itens.slice(i, i + LOTE)
      await Promise.all(slice.map(async ({ tipo, row }) => {
        const eventId = linkMap.get(`${tipo}:${row.id}`) ?? null
        const ehTarefa = tipo === 'tarefa'
        const link = ehTarefa ? `${ORIGIN}/tarefas?tarefa=${row.id}` : `${ORIGIN}/celeridade-marketing?conteudo=${row.id}`
        const payload: any = ehTarefa
          ? {
              summary: `Tarefa: ${row.titulo ?? 'Sem título'}`,
              description: `${row.descricao ? row.descricao + '\n\n' : ''}Status: ${row.status ?? '—'}${row.prioridade ? ' · Prioridade: ' + row.prioridade : ''}\nAbrir no Celeridade: ${link}`,
              colorId: corTarefa(row),
              ...quandoTarefa(row),
              source: { title: 'Celeridade OS', url: link },
            }
          : {
              summary: `Conteúdo: ${row.titulo ?? 'Sem título'}${row.canal ? ` (${row.canal})` : ''}`,
              description: `Tipo: ${row.tipo ?? '—'} · Status: ${row.status ?? '—'}\nAbrir no Celeridade: ${link}`,
              colorId: corConteudo(row),
              ...quandoConteudo(row),
              source: { title: 'Celeridade OS', url: link },
            }
        const ev = await gcalUpsert(token, eventId, payload)
        if (!ev?.id) { erros++; return }
        ok++
        if (ev.id !== eventId) {
          await admin.from('google_calendar_links').upsert(
            { connection_id: conn.id, empresa_id: conn.empresa_id, item_type: tipo, item_id: row.id, google_event_id: ev.id, updated_at: new Date().toISOString() },
            { onConflict: 'connection_id,item_type,item_id' },
          )
        }
      }))
    }

    return json({ sincronizados: ok, erros, tarefas: tarefas?.length ?? 0, conteudos: conteudos?.length ?? 0, agenda: conn.display_name })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
