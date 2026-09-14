// ════════════════════════════════════════════════════════════════════
// google-calendar-events — lê e cria eventos na Google Agenda do usuário.
// Reusa o cofre OAuth (oauth_connections) + token-broker (token sempre vivo).
// verify_jwt = true (cada um acessa a própria agenda).
//
// Body:
//   { action: 'list', timeMin, timeMax }                 → eventos da agenda
//   { action: 'create', evento: {...}, comMeet, convidados[] } → cria evento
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
const CAL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'

// Extrai o link do Meet (conferenceData ou hangoutLink) de um evento.
function meetLink(ev: any): string | null {
  if (ev?.hangoutLink) return ev.hangoutLink
  const pts = ev?.conferenceData?.entryPoints ?? []
  const video = pts.find((p: any) => p.entryPointType === 'video')
  return video?.uri ?? null
}

// Mapeia um evento da API para o formato enxuto que o front consome.
function mapEvento(ev: any) {
  const allDay = !!ev?.start?.date
  return {
    id: ev.id,
    titulo: ev.summary ?? '(sem título)',
    descricao: ev.description ?? '',
    inicio: ev.start?.dateTime ?? ev.start?.date ?? null,
    fim: ev.end?.dateTime ?? ev.end?.date ?? null,
    allDay,
    local: ev.location ?? '',
    htmlLink: ev.htmlLink ?? null,
    meet: meetLink(ev),
    organizador: ev.organizer?.email ?? null,
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  try {
    // 1) Quem chama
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
    if (!conn) return json({ error: 'Conecte sua conta Google primeiro.' }, 409)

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
    const auth = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }

    const body = await req.json().catch(() => ({}))
    const action = body.action ?? 'list'

    // ─── LISTAR ──────────────────────────────────────────────────────
    if (action === 'list') {
      const timeMin = body.timeMin ?? new Date(Date.now() - 7 * 864e5).toISOString()
      const timeMax = body.timeMax ?? new Date(Date.now() + 60 * 864e5).toISOString()
      const u = new URL(CAL)
      u.searchParams.set('timeMin', timeMin)
      u.searchParams.set('timeMax', timeMax)
      u.searchParams.set('singleEvents', 'true')
      u.searchParams.set('orderBy', 'startTime')
      u.searchParams.set('maxResults', '250')
      const r = await fetch(u.toString(), { headers: auth })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) return json({ error: data?.error?.message ?? `HTTP ${r.status}` }, 502)
      // Esconde os eventos que o próprio Celeridade espelhou (tarefas/conteúdos),
      // pra não duplicar com o que já é exibido nativamente no calendário.
      const { data: links } = await admin.from('google_calendar_links')
        .select('google_event_id').eq('connection_id', conn.id)
      const espelhados = new Set((links ?? []).map((l: any) => l.google_event_id))
      const eventos = (data.items ?? [])
        .filter((ev: any) => ev.status !== 'cancelled' && !espelhados.has(ev.id))
        .map(mapEvento)
      return json({ eventos, agenda: conn.display_name })
    }

    // ─── CRIAR ───────────────────────────────────────────────────────
    if (action === 'create') {
      const ev = body.evento ?? {}
      if (!ev.titulo || !ev.data) return json({ error: 'Título e data são obrigatórios.' }, 400)

      // Monta start/end: com hora → dateTime; sem hora → dia inteiro
      let start: any, end: any
      if (ev.horaInicio) {
        const h = ev.horaInicio.length === 5 ? `${ev.horaInicio}:00` : ev.horaInicio
        const fim = ev.horaFim && ev.horaFim.length >= 4
          ? (ev.horaFim.length === 5 ? `${ev.horaFim}:00` : ev.horaFim)
          : null
        let fimStr = fim
        if (!fimStr) {
          const d = new Date(`${ev.data}T${h}`)
          d.setHours(d.getHours() + 1)
          fimStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}:00`
        }
        start = { dateTime: `${ev.data}T${h}`, timeZone: TZ }
        end   = { dateTime: `${ev.data}T${fimStr}`, timeZone: TZ }
      } else {
        const d = new Date(`${ev.data}T00:00:00`)
        d.setDate(d.getDate() + 1)
        start = { date: ev.data }
        end   = { date: d.toISOString().slice(0, 10) }
      }

      const payload: any = {
        summary: ev.titulo,
        description: ev.descricao ?? '',
        start,
        end,
        source: { title: 'Celeridade OS', url: 'https://app.celeridadeos.com.br/calendario' },
      }
      if (ev.local) payload.location = ev.local

      const convidados: string[] = Array.isArray(body.convidados) ? body.convidados : []
      if (convidados.length) payload.attendees = convidados.map((email) => ({ email }))

      const u = new URL(CAL)
      u.searchParams.set('sendUpdates', convidados.length ? 'all' : 'none')
      if (body.comMeet) {
        u.searchParams.set('conferenceDataVersion', '1')
        payload.conferenceData = {
          createRequest: {
            requestId: crypto.randomUUID(),
            conferenceSolutionKey: { type: 'hangoutsMeet' },
          },
        }
      }

      const r = await fetch(u.toString(), { method: 'POST', headers: auth, body: JSON.stringify(payload) })
      const data = await r.json().catch(() => ({}))
      if (!r.ok) return json({ error: data?.error?.message ?? `HTTP ${r.status}` }, 502)
      return json({ evento: mapEvento(data) })
    }

    return json({ error: `Ação não suportada: ${action}` }, 400)
  } catch (err) {
    return json({ error: String(err).replace('Error: ', '') }, 500)
  }
})
