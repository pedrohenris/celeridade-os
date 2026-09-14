import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

/**
 * publicar-agendados
 * Chamada por pg_cron (a cada 5 min) via pg_net. Publica no Instagram os
 * conteudos que estão agendados e cuja hora chegou.
 *
 * Multi-conta: publica na conta escolhida no conteúdo (conteudos.meta_account_id);
 * se não houver, cai na conta ativa mais recente da empresa (retrocompat).
 */

const IG_BASE = 'https://graph.instagram.com/v22.0'

async function waitForContainer(token: string, containerId: string, maxAttempts = 20): Promise<void> {
  for (let i = 0; i < maxAttempts; i++) {
    const res = await fetch(`${IG_BASE}/${containerId}?fields=status_code&access_token=${token}`)
    const data = await res.json()
    if (data.status_code === 'FINISHED') return
    if (data.status_code === 'ERROR') throw new Error('Meta retornou ERROR ao processar a mídia')
    await new Promise((r) => setTimeout(r, 3000))
  }
  throw new Error('Timeout no processamento da mídia (Reel) pela Meta')
}

async function getPermalink(token: string, mediaId: string): Promise<string | null> {
  try {
    const res = await fetch(`${IG_BASE}/${mediaId}?fields=permalink&access_token=${token}`)
    const data = await res.json()
    return data.permalink ?? null
  } catch {
    return null
  }
}

async function publishPhoto(token: string, igUserId: string, imageUrl: string, caption: string) {
  const cRes = await fetch(`${IG_BASE}/${igUserId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image_url: imageUrl, caption, access_token: token }),
  })
  const container = await cRes.json()
  if (container.error) throw new Error(`[Meta] ${container.error.message}`)

  const pRes = await fetch(`${IG_BASE}/${igUserId}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creation_id: container.id, access_token: token }),
  })
  const publish = await pRes.json()
  if (publish.error) throw new Error(`[Meta] ${publish.error.message}`)

  return { mediaId: publish.id, permalink: await getPermalink(token, publish.id) }
}

async function publishReel(token: string, igUserId: string, videoUrl: string, caption: string) {
  const cRes = await fetch(`${IG_BASE}/${igUserId}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ media_type: 'REELS', video_url: videoUrl, caption, access_token: token }),
  })
  const container = await cRes.json()
  if (container.error) throw new Error(`[Meta] ${container.error.message}`)

  await waitForContainer(token, container.id)

  const pRes = await fetch(`${IG_BASE}/${igUserId}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ creation_id: container.id, access_token: token }),
  })
  const publish = await pRes.json()
  if (publish.error) throw new Error(`[Meta] ${publish.error.message}`)

  return { mediaId: publish.id, permalink: await getPermalink(token, publish.id) }
}

Deno.serve(async (req) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const provided = req.headers.get('x-cron-secret') ?? ''
  const { data: expected } = await admin.rpc('get_app_secret', { p_name: 'cron_publicar_secret' })
  if (!expected || provided !== expected) {
    return json({ error: 'Unauthorized' }, 401)
  }

  const nowISO = new Date().toISOString()
  const { data: pendentes, error: qErr } = await admin
    .from('conteudos')
    .select('id, titulo, tipo, canal, legenda, copy, hashtags, data_publicacao, empresa_id, ig_media_id, status, meta_account_id')
    .eq('status', 'agendado')
    .eq('canal', 'instagram')
    .is('ig_media_id', null)
    .lte('data_publicacao', nowISO)
    .limit(10)

  if (qErr) return json({ error: qErr.message }, 500)
  if (!pendentes || pendentes.length === 0) {
    return json({ ok: true, publicados: 0, msg: 'Nada para publicar' })
  }

  const resultados: Array<Record<string, unknown>> = []

  for (const c of pendentes) {
    try {
      // Conta escolhida no conteúdo; senão a conta ativa mais recente da empresa.
      let accQuery = admin.from('meta_accounts').select('ig_user_id, page_token, expires_at, is_active')
      if (c.meta_account_id) {
        accQuery = accQuery.eq('id', c.meta_account_id)
      } else {
        accQuery = accQuery.eq('empresa_id', c.empresa_id).eq('is_active', true).order('updated_at', { ascending: false })
      }
      const { data: acc } = await accQuery.limit(1).maybeSingle()

      if (!acc?.page_token || !acc?.ig_user_id) {
        throw new Error('Conta de Instagram não conectada (escolha a conta no conteúdo ou reconecte em Integrações)')
      }
      if (acc.expires_at && new Date(acc.expires_at).getTime() < Date.now()) {
        throw new Error('Token do Instagram expirado — reconecte em Integrações')
      }

      const { data: midias } = await admin
        .from('conteudo_midias')
        .select('tipo, url_publica, ordem')
        .eq('conteudo_id', c.id)
        .order('ordem')
        .limit(10)

      const videos = (midias ?? []).filter((m) => m.tipo === 'video' && m.url_publica)
      const imagens = (midias ?? []).filter((m) => m.tipo === 'imagem' && m.url_publica)

      const legenda =
        c.legenda || [c.copy, c.hashtags].filter(Boolean).join(String.fromCharCode(10, 10)) || c.titulo || ''

      let result
      if (videos.length > 0) {
        result = await publishReel(acc.page_token, acc.ig_user_id, videos[0].url_publica, legenda)
      } else if (imagens.length > 0) {
        result = await publishPhoto(acc.page_token, acc.ig_user_id, imagens[0].url_publica, legenda)
      } else {
        throw new Error('Nenhuma mídia (imagem/vídeo) anexada ao conteúdo')
      }

      const now = new Date().toISOString()
      await admin
        .from('conteudos')
        .update({
          ig_media_id: result.mediaId,
          ig_permalink: result.permalink,
          ig_synced_at: now,
          status: 'postado',
          data_postagem_real: now,
          link_post: result.permalink,
          agendamento_erro: null,
          agendamento_tentado: now,
          updated_at: now,
        })
        .eq('id', c.id)

      resultados.push({ id: c.id, titulo: c.titulo, ok: true, permalink: result.permalink })
    } catch (err) {
      const msg = (err as Error).message ?? 'Erro desconhecido'
      await admin
        .from('conteudos')
        .update({ agendamento_erro: msg, agendamento_tentado: new Date().toISOString() })
        .eq('id', c.id)
      resultados.push({ id: c.id, titulo: c.titulo, ok: false, erro: msg })
    }
  }

  const publicados = resultados.filter((r) => r.ok).length
  return json({ ok: true, publicados, total: resultados.length, resultados })
})
