// ════════════════════════════════════════════════════════════════════
// whatsapp-instance — ciclo de vida da instância Evolution (por empresa)
// verify_jwt = true  (apenas admin / socio)
//
// Body: { action: 'connect' | 'status' | 'disconnect' }
//   connect    → recria a instância na Evolution (webhook embutido) e
//                aguarda o QR chegar pelo webhook (last_qr no banco), devolve.
//   status     → consulta o estado da conexão e atualiza o banco.
//   disconnect → faz logout (desconecta o número).
//
// Obs.: a Evolution (Baileys) entrega o QR APENAS via evento QRCODE_UPDATED
// no webhook — nunca na resposta de /create ou /connect. Por isso a função
// dispara a criação e faz polling do last_qr que o whatsapp-webhook grava.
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

const EVENTS = ['QRCODE_UPDATED', 'CONNECTION_UPDATE', 'MESSAGES_UPSERT']
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const mapState = (s?: string) => (s === 'open' ? 'conectado' : s === 'connecting' ? 'conectando' : 'desconectado')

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

    const { data: profile } = await caller.from('profiles')
      .select('empresa_id, role, super_admin').eq('id', user.id).single()
    const empresaId = profile?.empresa_id
    const podeGerenciar = ['admin', 'socio'].includes(profile?.role ?? '') || profile?.super_admin
    if (!empresaId) return json({ error: 'Sem empresa associada.' }, 403)
    if (!podeGerenciar) return json({ error: 'Apenas admin ou sócio podem gerenciar o WhatsApp.' }, 403)

    const { action } = await req.json()

    const admin = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { autoRefreshToken: false, persistSession: false },
    })
    const [{ data: evoUrlRaw }, { data: evoKey }] = await Promise.all([
      admin.rpc('get_app_secret', { p_name: 'evolution_api_url' }),
      admin.rpc('get_app_secret', { p_name: 'evolution_api_key' }),
    ])
    if (!evoUrlRaw || !evoKey) {
      return json({ error: 'Evolution API ainda não configurada. Defina os secrets evolution_api_url e evolution_api_key.' }, 500)
    }
    const evoUrl = String(evoUrlRaw).replace(/\/$/, '')
    const H = { 'Content-Type': 'application/json', apikey: String(evoKey) }

    // Garante a linha da instância (1 por empresa)
    let { data: inst } = await admin.from('whatsapp_instances')
      .select('*').eq('empresa_id', empresaId).eq('ativo', true)
      .order('created_at', { ascending: true }).limit(1).maybeSingle()

    if (!inst) {
      const instanceName = `cel_${String(empresaId).replace(/-/g, '').slice(0, 16)}`
      const { data: created, error: cErr } = await admin.from('whatsapp_instances')
        .insert({ empresa_id: empresaId, instance_name: instanceName })
        .select().single()
      if (cErr) return json({ error: `Falha ao criar instância: ${cErr.message}` }, 500)
      inst = created
    }

    const webhookUrl =
      `${supabaseUrl}/functions/v1/whatsapp-webhook?token=${inst.webhook_token}&instance=${inst.instance_name}`

    // ── DISCONNECT ──────────────────────────────────────────────────
    if (action === 'disconnect') {
      await fetch(`${evoUrl}/instance/logout/${inst.instance_name}`, { method: 'DELETE', headers: H }).catch(() => {})
      await admin.from('whatsapp_instances')
        .update({ status: 'desconectado', numero: null, last_qr: null, updated_at: new Date().toISOString() })
        .eq('id', inst.id)
      return json({ success: true, status: 'desconectado' })
    }

    // ── STATUS ──────────────────────────────────────────────────────
    if (action === 'status') {
      const r = await fetch(`${evoUrl}/instance/connectionState/${inst.instance_name}`, { headers: H }).catch(() => null)
      let status = inst.status
      if (r && r.ok) {
        const d = await r.json().catch(() => ({}))
        status = mapState(d?.instance?.state)
      }
      const patch: Record<string, unknown> = { status, updated_at: new Date().toISOString() }
      if (status === 'conectado') {
        patch.last_qr = null
        const fr = await fetch(`${evoUrl}/instance/fetchInstances?instanceName=${inst.instance_name}`, { headers: H }).catch(() => null)
        if (fr?.ok) {
          const arr = await fr.json().catch(() => [])
          const info = Array.isArray(arr) ? arr[0] : arr
          const owner = info?.ownerJid ?? info?.owner ?? info?.instance?.owner
          if (owner) patch.numero = String(owner).split('@')[0].replace(/\D/g, '')
          const pname = info?.profileName ?? info?.instance?.profileName
          if (pname) patch.profile_name = pname
        }
      }
      await admin.from('whatsapp_instances').update(patch).eq('id', inst.id)
      // devolve também o QR atual (o webhook mantém o last_qr fresco enquanto conecta)
      const { data: cur } = await admin.from('whatsapp_instances').select('last_qr').eq('id', inst.id).maybeSingle()
      return json({ success: true, status, numero: patch.numero ?? inst.numero, qr: status === 'conectando' ? cur?.last_qr ?? null : null, instance_name: inst.instance_name })
    }

    // ── CONNECT (default) ───────────────────────────────────────────
    // 1. Se já está conectado, não recria
    const stRes = await fetch(`${evoUrl}/instance/connectionState/${inst.instance_name}`, { headers: H }).catch(() => null)
    if (stRes?.ok) {
      const st = await stRes.json().catch(() => ({}))
      if (st?.instance?.state === 'open') {
        await admin.from('whatsapp_instances').update({ status: 'conectado', updated_at: new Date().toISOString() }).eq('id', inst.id)
        return json({ success: true, status: 'conectado' })
      }
    }

    // 2. Recria a instância limpa, com o webhook embutido (QR vem por evento)
    await fetch(`${evoUrl}/instance/logout/${inst.instance_name}`, { method: 'DELETE', headers: H }).catch(() => {})
    await fetch(`${evoUrl}/instance/delete/${inst.instance_name}`, { method: 'DELETE', headers: H }).catch(() => {})
    await admin.from('whatsapp_instances').update({ last_qr: null, status: 'conectando', updated_at: new Date().toISOString() }).eq('id', inst.id)
    await sleep(1200)

    await fetch(`${evoUrl}/instance/create`, {
      method: 'POST', headers: H,
      body: JSON.stringify({
        instanceName: inst.instance_name,
        integration: 'WHATSAPP-BAILEYS',
        qrcode: true,
        webhook: { url: webhookUrl, byEvents: false, base64: true, events: EVENTS },
      }),
    }).catch(() => {})

    // 3. Aguarda o QR chegar pelo webhook (gravado em last_qr)
    let qr: string | null = null
    for (let i = 0; i < 12; i++) {
      await sleep(1200)
      const { data: row } = await admin.from('whatsapp_instances').select('last_qr').eq('id', inst.id).maybeSingle()
      if (row?.last_qr) { qr = row.last_qr; break }
    }

    return json({ success: true, status: 'conectando', qr, instance_name: inst.instance_name })
  } catch (err) {
    console.error('[whatsapp-instance]', err)
    return json({ error: String(err) }, 500)
  }
})
