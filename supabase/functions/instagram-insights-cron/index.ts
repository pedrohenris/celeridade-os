// ════════════════════════════════════════════════════════════════════
// instagram-insights-cron — atualiza métricas + comentários dos posts
// publicados e mantém o token do Instagram renovado.
// verify_jwt = false (auth via header X-Cron-Secret = cron_insights_secret)
// Chamada pelo pg_cron a cada 2h.
// ════════════════════════════════════════════════════════════════════
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const IG_BASE = 'https://graph.instagram.com/v22.0'
const admin = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { autoRefreshToken: false, persistSession: false } },
)
const sec = async (name: string) => (await admin.rpc('get_app_secret', { p_name: name })).data as string | null
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } })
const pick = (...vals: unknown[]) => { for (const v of vals) if (v !== undefined && v !== null) return Number(v) || 0; return 0 }

async function getJson(url: string) {
  const r = await fetch(url, { cache: 'no-store' })
  return r.json().catch(() => ({}))
}

// Insights com fallback de conjuntos de métricas (porta do metaGraph.getMediaInsightsFull)
async function getInsights(token: string, mediaId: string, mediaType: string, productType: string) {
  const mt = (mediaType ?? 'IMAGE').toUpperCase()
  const pt = (productType ?? 'POST').toUpperCase()
  const isReel = pt === 'REELS' || pt === 'REEL'
  const isCarousel = mt === 'CAROUSEL_ALBUM'
  let sets: string[]
  if (isReel) sets = ['reach,plays,likes,comments,shares,saved,total_interactions', 'reach,plays,likes,comments,shares,saved', 'reach,likes,comments,shares,saved']
  else if (isCarousel) sets = ['impressions,reach,likes,comments,shares,saved,total_interactions', 'impressions,reach,likes,comments,shares,saved', 'reach,likes,comments,shares,saved']
  else sets = ['impressions,reach,likes,comments,shares,saved,total_interactions', 'impressions,reach,likes,comments,shares,saved', 'reach,likes,comments,shares,saved']

  for (const metrics of sets) {
    const data = await getJson(`${IG_BASE}/${mediaId}/insights?metric=${metrics}&access_token=${token}`)
    if (data.error) continue
    const out: Record<string, number> = {}
    ;(data.data ?? []).forEach((m: { name: string; value?: number; values?: { value: number }[] }) => {
      out[m.name] = m.value ?? m.values?.[0]?.value ?? 0
    })
    return out
  }
  return {}
}

async function sincronizarComentarios(token: string, post: { id: string; ig_media_id: string; empresa_id: string }) {
  try {
    const data = await getJson(`${IG_BASE}/${post.ig_media_id}/comments?fields=id,username,text,like_count,timestamp&limit=50&access_token=${token}`)
    if (data.error || !Array.isArray(data.data)) return 0
    const rows = data.data.map((c: Record<string, unknown>) => ({
      empresa_id: post.empresa_id, conteudo_id: post.id, ig_media_id: post.ig_media_id,
      ig_comment_id: c.id as string, username: (c.username as string) ?? null, texto: (c.text as string) ?? null,
      like_count: Number(c.like_count ?? 0), timestamp_ig: (c.timestamp as string) ?? null,
    }))
    if (rows.length) await admin.from('instagram_comentarios').upsert(rows, { onConflict: 'empresa_id,ig_comment_id' })
    return rows.length
  } catch { return 0 }
}

async function refreshTokenSeNecessario(acc: { id: string; page_token: string; expires_at: string | null }) {
  try {
    const dias = acc.expires_at ? (new Date(acc.expires_at).getTime() - Date.now()) / 86_400_000 : 0
    if (acc.expires_at && dias > 10) return // ainda longe de expirar
    const j = await getJson(`${IG_BASE}/refresh_access_token?grant_type=ig_refresh_token&access_token=${acc.page_token}`)
    if (j.access_token) {
      const expiresAt = new Date(Date.now() + (Number(j.expires_in) || 5_184_000) * 1000).toISOString()
      await admin.from('meta_accounts').update({ page_token: j.access_token, expires_at: expiresAt, updated_at: new Date().toISOString() }).eq('id', acc.id)
      return j.access_token as string
    }
  } catch { /* ignora */ }
  return acc.page_token
}

Deno.serve(async (req) => {
  const provided = req.headers.get('x-cron-secret') ?? ''
  const expected = await sec('cron_insights_secret')
  if (!expected || provided !== expected) return json({ error: 'Unauthorized' }, 401)

  const hoje = new Date().toISOString().slice(0, 10)
  const { data: contas } = await admin.from('meta_accounts')
    .select('id, empresa_id, ig_user_id, page_token, expires_at, is_active')
    .eq('is_active', true)

  let postsAtualizados = 0, comentarios = 0
  const erros: string[] = []

  for (const acc of contas ?? []) {
    if (!acc.page_token) continue
    const token = await refreshTokenSeNecessario(acc)

    const { data: posts } = await admin.from('conteudos')
      .select('id, ig_media_id, empresa_id, kpi_alcance, kpi_impressoes, kpi_engajamento, kpi_curtidas, kpi_comentarios, kpi_compartilhamentos, kpi_salvamentos, kpi_visualizacoes')
      .eq('empresa_id', acc.empresa_id).eq('status', 'postado').not('ig_media_id', 'is', null)
      .order('data_postagem_real', { ascending: false, nullsFirst: false }).limit(50)

    for (const post of posts ?? []) {
      try {
        const media = await getJson(`${IG_BASE}/${post.ig_media_id}?fields=media_type,media_product_type,like_count,comments_count,media_url,thumbnail_url&access_token=${token}`)
        if (media.error) { erros.push(`media ${post.id}: ${media.error.message}`); continue }
        const ins = await getInsights(token, post.ig_media_id, media.media_type, media.media_product_type)

        const patch: Record<string, unknown> = {
          kpi_alcance:          pick(ins.reach, post.kpi_alcance),
          kpi_impressoes:       pick(ins.impressions, post.kpi_impressoes),
          kpi_curtidas:         pick(media.like_count, ins.likes, post.kpi_curtidas),
          kpi_comentarios:      pick(media.comments_count, ins.comments, post.kpi_comentarios),
          kpi_compartilhamentos: pick(ins.shares, post.kpi_compartilhamentos),
          kpi_salvamentos:      pick(ins.saved, post.kpi_salvamentos),
          kpi_visualizacoes:    pick(ins.plays, ins.video_views, post.kpi_visualizacoes),
          ig_synced_at:         new Date().toISOString(),
        }
        const thumb = media.thumbnail_url || media.media_url
        if (thumb) patch.ig_thumbnail_url = thumb
        patch.kpi_engajamento = pick(
          ins.total_interactions,
          Number(patch.kpi_curtidas) + Number(patch.kpi_comentarios) + Number(patch.kpi_compartilhamentos) + Number(patch.kpi_salvamentos),
          post.kpi_engajamento,
        )

        await admin.from('conteudos').update(patch).eq('id', post.id)

        // Snapshot diário (para gráficos no tempo)
        await admin.from('conteudo_metricas_historico').upsert({
          conteudo_id: post.id, empresa_id: post.empresa_id, captured_on: hoje,
          kpi_alcance: patch.kpi_alcance, kpi_impressoes: patch.kpi_impressoes, kpi_engajamento: patch.kpi_engajamento,
          kpi_curtidas: patch.kpi_curtidas, kpi_comentarios: patch.kpi_comentarios,
          kpi_salvamentos: patch.kpi_salvamentos, kpi_visualizacoes: patch.kpi_visualizacoes,
        }, { onConflict: 'conteudo_id,captured_on' })

        comentarios += await sincronizarComentarios(token, post)
        postsAtualizados++
      } catch (e) {
        erros.push(`${post.id}: ${String(e)}`)
      }
    }
  }

  return json({ ok: true, posts: postsAtualizados, comentarios, erros: erros.slice(0, 10) })
})
