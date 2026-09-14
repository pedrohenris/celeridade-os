// ════════════════════════════════════════════════════════════════════
// whatsapp-webhook — recebe eventos da Evolution API
// verify_jwt = false  (autenticada pelo ?token= da instância)
//
// Eventos tratados:
//   messages.upsert   → grava mensagem recebida e vincula lead/prospect
//                       (mídia: baixa da Evolution e sobe no Storage)
//   connection.update → atualiza status da instância (conectado/…)
//   qrcode.updated    → guarda o último QR (efêmero)
// ════════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { autoRefreshToken: false, persistSession: false } },
)

const BUCKET = 'whatsapp-midia'

const ok = (body: unknown = { ok: true }) =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

// Normaliza o nome do evento: "messages.upsert" | "MESSAGES_UPSERT" → "messages.upsert"
function normEvent(e?: string) {
  return (e ?? '').toLowerCase().replace(/_/g, '.')
}

// Extensão a partir do mimetype
function extFromMime(mime: string): string {
  const m = (mime || '').split(';')[0].trim().toLowerCase()
  const map: Record<string, string> = {
    'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp',
    'image/gif': 'gif', 'video/mp4': 'mp4', 'video/3gpp': '3gp', 'video/quicktime': 'mov',
    'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/amr': 'amr',
    'application/pdf': 'pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
    'application/msword': 'doc', 'application/vnd.ms-excel': 'xls', 'text/plain': 'txt',
    'application/zip': 'zip',
  }
  return map[m] ?? 'bin'
}

function b64ToBytes(b64: string): Uint8Array {
  const clean = b64.includes(',') ? b64.split(',')[1] : b64
  const bin = atob(clean)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

type Parsed = { tipo: string; conteudo: string; mime: string | null; filename: string | null; isMedia: boolean }

// Extrai texto/tipo/mídia de uma mensagem da Evolution (Baileys)
function parseMensagem(m: Record<string, unknown> | undefined): Parsed {
  const base: Parsed = { tipo: 'outro', conteudo: '', mime: null, filename: null, isMedia: false }
  if (!m) return base
  if (typeof m.conversation === 'string') return { ...base, tipo: 'texto', conteudo: m.conversation }
  const ext = m.extendedTextMessage as { text?: string } | undefined
  if (ext?.text) return { ...base, tipo: 'texto', conteudo: ext.text }
  const img = m.imageMessage as { caption?: string; mimetype?: string } | undefined
  if (img) return { tipo: 'imagem', conteudo: img.caption ?? '', mime: img.mimetype ?? 'image/jpeg', filename: null, isMedia: true }
  const vid = m.videoMessage as { caption?: string; mimetype?: string } | undefined
  if (vid) return { tipo: 'video', conteudo: vid.caption ?? '', mime: vid.mimetype ?? 'video/mp4', filename: null, isMedia: true }
  const aud = m.audioMessage as { mimetype?: string } | undefined
  if (aud) return { tipo: 'audio', conteudo: '', mime: aud.mimetype ?? 'audio/ogg', filename: null, isMedia: true }
  const doc = m.documentMessage as { fileName?: string; mimetype?: string; caption?: string } | undefined
  if (doc) return { tipo: 'documento', conteudo: doc.caption ?? '', mime: doc.mimetype ?? 'application/octet-stream', filename: doc.fileName ?? null, isMedia: true }
  // documento enviado com caption às vezes vem em documentWithCaptionMessage
  const docCap = (m.documentWithCaptionMessage as { message?: { documentMessage?: { fileName?: string; mimetype?: string; caption?: string } } } | undefined)?.message?.documentMessage
  if (docCap) return { tipo: 'documento', conteudo: docCap.caption ?? '', mime: docCap.mimetype ?? 'application/octet-stream', filename: docCap.fileName ?? null, isMedia: true }
  if (m.stickerMessage) return { ...base, conteudo: '[figurinha]' }
  if (m.locationMessage) return { ...base, conteudo: '[localização]' }
  return { ...base, conteudo: '[mensagem não suportada]' }
}

// Placeholder textual quando não houver mídia baixável
const PLACEHOLDER: Record<string, string> = {
  imagem: '[imagem]', video: '[vídeo]', audio: '[áudio]', documento: '[documento]',
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return ok({ ignored: 'method' })

  try {
    const url = new URL(req.url)
    const token = url.searchParams.get('token') ?? ''
    const payload = await req.json().catch(() => ({})) as Record<string, unknown>

    const event = normEvent(payload.event as string)
    const instanceName = (payload.instance as string) ?? url.searchParams.get('instance') ?? ''
    if (!instanceName) return ok({ ignored: 'no-instance' })

    // Autentica a instância pelo token
    const { data: inst } = await admin
      .from('whatsapp_instances')
      .select('id, empresa_id, webhook_token, instance_name')
      .eq('instance_name', instanceName)
      .maybeSingle()

    if (!inst) return ok({ ignored: 'unknown-instance' })
    if (!token || token !== inst.webhook_token) {
      return new Response(JSON.stringify({ error: 'token inválido' }), { status: 401 })
    }

    const data = (payload.data ?? {}) as Record<string, unknown>

    // ── connection.update ──────────────────────────────────────────
    if (event === 'connection.update') {
      const state = (data.state as string) ?? ''
      const status = state === 'open' ? 'conectado' : state === 'connecting' ? 'conectando' : 'desconectado'
      const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() }
      if (status === 'conectado') patch.last_qr = null
      if (status === 'desconectado') patch.numero = null
      await admin.from('whatsapp_instances').update(patch).eq('id', inst.id)
      return ok()
    }

    // ── qrcode.updated ─────────────────────────────────────────────
    if (event === 'qrcode.updated') {
      const qr = (data.qrcode as { base64?: string })?.base64 ?? (data.base64 as string) ?? null
      await admin.from('whatsapp_instances')
        .update({ last_qr: qr, status: 'conectando', updated_at: new Date().toISOString() })
        .eq('id', inst.id)
      return ok()
    }

    // ── messages.upsert ────────────────────────────────────────────
    if (event === 'messages.upsert') {
      // data pode ser 1 mensagem ou { messages: [...] }
      const msgs = Array.isArray((data as { messages?: unknown[] }).messages)
        ? (data as { messages: Record<string, unknown>[] }).messages
        : [data]

      // Credenciais da Evolution carregadas sob demanda (só quando há mídia)
      let evoCreds: { url: string; key: string } | null | undefined
      async function getEvoCreds() {
        if (evoCreds !== undefined) return evoCreds
        const [{ data: u }, { data: k }] = await Promise.all([
          admin.rpc('get_app_secret', { p_name: 'evolution_api_url' }),
          admin.rpc('get_app_secret', { p_name: 'evolution_api_key' }),
        ])
        evoCreds = (u && k) ? { url: String(u).replace(/\/$/, ''), key: String(k) } : null
        return evoCreds
      }

      // Baixa a mídia decriptada da Evolution e sobe no Storage → retorna URL pública
      async function rehostMedia(msg: Record<string, unknown>, p: Parsed): Promise<string | null> {
        try {
          const creds = await getEvoCreds()
          if (!creds) return null
          const key = (msg.key ?? {}) as Record<string, unknown>
          const ctrl = new AbortController()
          const t = setTimeout(() => ctrl.abort(), 20000)
          const res = await fetch(`${creds.url}/chat/getBase64FromMediaMessage/${inst.instance_name}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: creds.key },
            body: JSON.stringify({ message: { key }, convertToMp4: false }),
            signal: ctrl.signal,
          }).finally(() => clearTimeout(t))
          if (!res.ok) { console.error('[webhook] getBase64', res.status, await res.text().catch(() => '')); return null }
          const j = await res.json().catch(() => ({})) as Record<string, unknown>
          const b64 = (j.base64 as string) ?? (j.media as string) ?? null
          if (!b64) return null
          const mime = (j.mimetype as string) ?? p.mime ?? 'application/octet-stream'
          const bytes = b64ToBytes(b64)
          const path = `${inst.empresa_id}/in/${crypto.randomUUID()}.${extFromMime(mime)}`
          const up = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: mime, upsert: false })
          if (up.error) { console.error('[webhook] upload', up.error.message); return null }
          return admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
        } catch (e) {
          console.error('[webhook] rehostMedia', String(e))
          return null
        }
      }

      for (const msg of msgs) {
        const key = (msg.key ?? {}) as { remoteJid?: string; fromMe?: boolean; id?: string }
        const remoteJid = key.remoteJid ?? ''
        // Ignora grupos e status
        if (!remoteJid || remoteJid.endsWith('@g.us') || remoteJid.includes('broadcast')) continue

        const numero = remoteJid.split('@')[0].replace(/\D/g, '')
        if (!numero) continue

        const fromMe = !!key.fromMe
        const p = parseMensagem(msg.message as Record<string, unknown>)
        const ts = msg.messageTimestamp
          ? new Date(Number(msg.messageTimestamp) * 1000).toISOString()
          : new Date().toISOString()

        // Mídia: tenta baixar e re-hospedar
        let mediaUrl: string | null = null
        if (p.isMedia) {
          mediaUrl = await rehostMedia(msg, p)
        }
        // Texto exibível: caption (se houver) ou placeholder para mídia
        const conteudo = p.conteudo && p.conteudo.trim()
          ? p.conteudo
          : (p.isMedia ? (PLACEHOLDER[p.tipo] ?? '[mídia]') : p.conteudo)

        // Vincula a lead/prospect pelo número
        const { data: match } = await admin.rpc('wa_match_contato', {
          p_empresa: inst.empresa_id,
          p_numero: numero,
        })
        const link = Array.isArray(match) ? match[0] : match

        // Idempotência: upsert por (instance_id, wa_message_id)
        const row = {
          empresa_id: inst.empresa_id,
          instance_id: inst.id,
          lead_id: link?.lead_id ?? null,
          prospect_id: link?.prospect_id ?? null,
          remote_jid: remoteJid,
          numero,
          from_me: fromMe,
          push_name: (msg.pushName as string) ?? null,
          tipo: p.tipo,
          conteudo,
          media_url: mediaUrl,
          media_mime: p.isMedia ? p.mime : null,
          media_filename: p.filename,
          wa_message_id: key.id ?? null,
          status: fromMe ? 'enviada' : 'recebida',
          timestamp_wa: ts,
        }

        await admin.from('whatsapp_messages')
          .upsert(row, { onConflict: 'instance_id,wa_message_id', ignoreDuplicates: true })
      }
      return ok()
    }

    // Outros eventos: aceita e ignora
    return ok({ ignored: event })
  } catch (err) {
    console.error('[whatsapp-webhook]', err)
    // Sempre 200 para a Evolution não ficar reenfileirando
    return ok({ error: String(err) })
  }
})
