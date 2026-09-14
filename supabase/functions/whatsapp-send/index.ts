// ════════════════════════════════════════════════════════════════════
// whatsapp-send — envia mensagem (texto ou mídia) pelo WhatsApp (Evolution)
// verify_jwt = true
//
// Body texto : { texto, lead_id? , prospect_id? , numero? , instance_id? }
// Body mídia : { media_url, mediatype:'image'|'video'|'document', mime?,
//                filename?, caption?, lead_id? , prospect_id? , numero? }
//   - informe lead_id OU prospect_id (pega o telefone) OU numero direto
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

// (11) 99999-0000 / 11999990000 / +55… → 5511999990000
function normNumero(tel: string): string | null {
  const d = (tel ?? '').replace(/\D/g, '')
  if (d.length < 8) return null
  return d.startsWith('55') ? d : `55${d}`
}

// mediatype da Evolution → tipo interno
const TIPO_BY_MEDIA: Record<string, string> = { image: 'imagem', video: 'video', document: 'documento', audio: 'audio' }
const PLACEHOLDER: Record<string, string> = { imagem: '[imagem]', video: '[vídeo]', documento: '[documento]', audio: '[áudio]' }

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

    const { data: profile } = await caller.from('profiles').select('empresa_id, nome').eq('id', user.id).single()
    const empresaId = profile?.empresa_id
    if (!empresaId) return json({ error: 'Sem empresa associada.' }, 403)

    const body = await req.json()
    const { texto, lead_id, prospect_id, instance_id } = body
    const mediaUrl: string | null = body.media_url ?? null
    const mediatype: string | null = body.mediatype ?? null
    const isMedia = !!mediaUrl

    if (!isMedia && (!texto || !String(texto).trim())) return json({ error: 'texto é obrigatório.' }, 400)
    if (isMedia && !['image', 'video', 'document', 'audio'].includes(mediatype ?? '')) {
      return json({ error: 'mediatype inválido.' }, 400)
    }

    // Prefixa com o nome de quem está enviando (número de atendimento é compartilhado).
    const remetente = (profile?.nome ?? '').trim()
    const captionRaw = isMedia ? String(body.caption ?? '').trim() : String(texto)
    const textoFinal = remetente
      ? (captionRaw ? `*${remetente}:*\n${captionRaw}` : `*${remetente}:*`)
      : captionRaw

    // Resolve o número de destino + entidade vinculada (via caller → respeita RLS)
    let numeroRaw: string | null = body.numero ?? null
    const leadId: string | null = lead_id ?? null
    const prospectId: string | null = prospect_id ?? null

    if (!numeroRaw && leadId) {
      const { data: l } = await caller.from('leads').select('telefone').eq('id', leadId).single()
      numeroRaw = l?.telefone ?? null
    }
    if (!numeroRaw && prospectId) {
      const { data: p } = await caller.from('prospects').select('telefone').eq('id', prospectId).single()
      numeroRaw = p?.telefone ?? null
    }
    const numero = normNumero(numeroRaw ?? '')
    if (!numero) return json({ error: 'Número de destino inválido ou ausente.' }, 400)

    // Instância conectada da empresa
    let instQuery = caller.from('whatsapp_instances')
      .select('id, instance_name, status').eq('ativo', true)
    if (instance_id) instQuery = instQuery.eq('id', instance_id)
    const { data: insts } = await instQuery.order('created_at', { ascending: true }).limit(1)
    const inst = insts?.[0]
    if (!inst) return json({ error: 'Nenhuma instância de WhatsApp configurada.' }, 409)
    if (inst.status !== 'conectado') return json({ error: 'WhatsApp desconectado. Reconecte na configuração.' }, 409)

    // Credenciais da Evolution (private.secrets via RPC SECURITY DEFINER)
    const admin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const [{ data: evoUrl }, { data: evoKey }] = await Promise.all([
      admin.rpc('get_app_secret', { p_name: 'evolution_api_url' }),
      admin.rpc('get_app_secret', { p_name: 'evolution_api_key' }),
    ])
    if (!evoUrl || !evoKey) return json({ error: 'Evolution API não configurada (secrets ausentes).' }, 500)
    const base = String(evoUrl).replace(/\/$/, '')

    // ── Envia via Evolution ───────────────────────────────────────────
    let sendRes: Response
    if (isMedia) {
      const mediaBody: Record<string, unknown> = {
        number: numero,
        mediatype,
        media: mediaUrl,
        caption: textoFinal,
      }
      if (body.mime) mediaBody.mimetype = body.mime
      if (body.filename) mediaBody.fileName = body.filename
      sendRes = await fetch(`${base}/message/sendMedia/${inst.instance_name}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: String(evoKey) },
        body: JSON.stringify(mediaBody),
      })
    } else {
      sendRes = await fetch(`${base}/message/sendText/${inst.instance_name}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: String(evoKey) },
        body: JSON.stringify({ number: numero, text: textoFinal }),
      })
    }
    const sendData = await sendRes.json().catch(() => ({}))
    if (!sendRes.ok) {
      console.error('[whatsapp-send] evolution erro', sendRes.status, sendData)
      return json({ error: 'Falha ao enviar pela Evolution.', detail: sendData }, 502)
    }

    const waId = sendData?.key?.id ?? sendData?.id ?? null
    const tipo = isMedia ? (TIPO_BY_MEDIA[mediatype!] ?? 'documento') : 'texto'
    const conteudo = isMedia && !captionRaw ? (PLACEHOLDER[tipo] ?? '[mídia]') : textoFinal

    // Grava a mensagem enviada (idempotente)
    const row = {
      empresa_id: empresaId,
      instance_id: inst.id,
      lead_id: leadId,
      prospect_id: prospectId,
      remote_jid: `${numero}@s.whatsapp.net`,
      numero,
      from_me: true,
      tipo,
      conteudo,
      media_url: isMedia ? mediaUrl : null,
      media_mime: isMedia ? (body.mime ?? null) : null,
      media_filename: isMedia ? (body.filename ?? null) : null,
      wa_message_id: waId,
      status: 'enviada',
      enviada_por: user.id,
      timestamp_wa: new Date().toISOString(),
    }
    const { data: saved, error: insErr } = await admin
      .from('whatsapp_messages')
      .upsert(row, { onConflict: 'instance_id,wa_message_id', ignoreDuplicates: false })
      .select()
      .maybeSingle()
    if (insErr) console.error('[whatsapp-send] insert msg', insErr)

    return json({ success: true, message: saved ?? row })
  } catch (err) {
    console.error('[whatsapp-send]', err)
    return json({ error: String(err) }, 500)
  }
})
