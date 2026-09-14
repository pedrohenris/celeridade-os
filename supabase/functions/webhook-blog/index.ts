import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

/**
 * POST /functions/v1/webhook-blog
 * Header: X-Api-Key: sk_wh_xxxx  (mesma chave da aba Webhook API)
 *
 * Body (JSON):
 * {
 *   "title": "...",            // obrigatório
 *   "content": "...",          // obrigatório — corpo em Markdown
 *   "subtitle": "...",
 *   "excerpt": "...",
 *   "category": "slug ou nome", // opcional (default: 1ª categoria)
 *   "author": "slug ou nome",   // opcional (default: 1º autor)
 *   "tags": ["..."],
 *   "tldr": ["..."],
 *   "faq": [{"question":"","answer":""}],
 *   "sources": [{"label":"","url":""}],
 *   "cover_image_url": "https://...", // opcional — baixada e re-hospedada (com timeout)
 *   "seo_title": "...",
 *   "seo_description": "...",
 *   "featured": false,
 *   "status": "published"      // default published; ou draft/scheduled
 * }
 *
 * Resp 201: { success, post_id, slug, url, status }
 */

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, x-api-key, authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

async function hashKey(key: string): Promise<string> {
  const buf = new TextEncoder().encode(key)
  const hash = await crypto.subtle.digest('SHA-256', buf)
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

function slugify(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-+|-+$)/g, '')
    .slice(0, 80)
}

function readingTime(content: string): number {
  const words = (content || '').trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

/**
 * Baixa e re-hospeda a capa no bucket blog-media, com TIMEOUT rígido.
 * Se algo demorar/falhar, retorna a URL original (nunca trava a publicação).
 * Isso evita que o ChatGPT estoure o timeout da Action ("comunicação interrompida").
 */
async function rehospedarCapa(
  admin: ReturnType<typeof createClient>,
  coverUrl: string,
  slug: string,
): Promise<string> {
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 8000) // 8s no máximo no download
    let imgRes: Response
    try {
      imgRes = await fetch(coverUrl, { signal: ctrl.signal })
    } finally {
      clearTimeout(timer)
    }
    if (!imgRes.ok) return coverUrl
    const ct = imgRes.headers.get('content-type') || 'image/jpeg'
    if (!ct.startsWith('image/')) return coverUrl
    const buf = new Uint8Array(await imgRes.arrayBuffer())
    if (buf.byteLength > 6_000_000) return coverUrl // > ~6MB: mantém original (upload seria lento)
    const ext = (ct.split('/')[1] || 'jpg').split(';')[0].replace('jpeg', 'jpg')
    const path = `capas-ia/${Date.now()}-${slug}.${ext}`
    const { error: upErr } = await admin.storage.from('blog-media')
      .upload(path, buf, { contentType: ct, upsert: false })
    if (upErr) return coverUrl
    const { data: pub } = admin.storage.from('blog-media').getPublicUrl(path)
    return pub?.publicUrl || coverUrl
  } catch {
    return coverUrl // timeout/erro → usa a URL original como fallback
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  try {
    const apiKey =
      req.headers.get('x-api-key') ||
      req.headers.get('X-Api-Key') ||
      req.headers.get('authorization')?.replace(/^Bearer\s+/i, '')
    if (!apiKey) return json({ error: 'Autenticação necessária. Envie a chave no header X-Api-Key.' }, 401)

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    })

    const keyHash = await hashKey(apiKey.trim())
    const { data: keyRecord } = await admin
      .from('webhook_api_keys')
      .select('id, ativo')
      .eq('key_hash', keyHash)
      .maybeSingle()
    if (!keyRecord) return json({ error: 'Chave de API inválida.' }, 401)
    if (!keyRecord.ativo) return json({ error: 'Chave de API desativada.' }, 403)

    let body: Record<string, unknown>
    try { body = await req.json() } catch { return json({ error: 'Body inválido (JSON).' }, 400) }

    const title = typeof body.title === 'string' ? body.title.trim() : ''
    const content = typeof body.content === 'string' ? body.content : ''
    if (!title) return json({ error: 'Campo obrigatório: title.' }, 400)
    if (!content) return json({ error: 'Campo obrigatório: content (Markdown).' }, 400)

    // ── Resolve categoria (slug ou nome) ────────────────────────────────────
    const { data: cats } = await admin.from('blog_categories').select('id, name, slug')
    let categoryId: string | null = null
    const catInput = (body.category as string | undefined)?.toLowerCase().trim()
    if (catInput && cats) {
      const m = cats.find((c) => c.slug === catInput || c.name?.toLowerCase() === catInput
        || slugify(c.name) === slugify(catInput))
      categoryId = m?.id ?? null
    }
    if (!categoryId) categoryId = cats?.[0]?.id ?? null

    // ── Resolve autor (slug ou nome) ──────────────────────────────────────
    const { data: authors } = await admin.from('blog_authors').select('id, name, slug')
    let authorId: string | null = null
    const authInput = (body.author as string | undefined)?.toLowerCase().trim()
    if (authInput && authors) {
      const m = authors.find((a) => a.slug === authInput || a.name?.toLowerCase() === authInput
        || slugify(a.name) === slugify(authInput))
      authorId = m?.id ?? null
    }
    if (!authorId) authorId = authors?.[0]?.id ?? null

    // ── Slug único ─────────────────────────────────────────────────────
    const baseSlug = slugify((body.slug as string) || title) || 'post'
    let slug = baseSlug
    for (let i = 2; i < 60; i++) {
      const { data: exists } = await admin.from('blog_posts').select('id').eq('slug', slug).limit(1)
      if (!exists || exists.length === 0) break
      slug = `${baseSlug}-${i}`
    }

    // ── Capa: grava a URL original AGORA e re-hospeda DEPOIS (em segundo plano) ──
    // Responder rápido evita o timeout da Action do ChatGPT ("ClientResponseError").
    const coverUrl = typeof body.cover_image_url === 'string' ? body.cover_image_url.trim() : ''

    // ── Monta payload ──────────────────────────────────────────────────
    const status = ['draft', 'scheduled', 'published'].includes(body.status as string)
      ? (body.status as string) : 'published'
    const arr = (v: unknown) => Array.isArray(v) && v.length ? v : null

    const payload: Record<string, unknown> = {
      title,
      subtitle: typeof body.subtitle === 'string' ? body.subtitle.trim() || null : null,
      slug,
      excerpt: typeof body.excerpt === 'string' ? body.excerpt.trim() || null : null,
      content,
      cover_image_url: coverUrl || null,
      author_id: authorId,
      category_id: categoryId,
      tags: arr(body.tags),
      tldr: arr(body.tldr),
      faq: arr(body.faq),
      sources: arr(body.sources),
      seo_title: typeof body.seo_title === 'string' ? body.seo_title.trim() || null : null,
      seo_description: typeof body.seo_description === 'string' ? body.seo_description.trim() || null : null,
      status,
      reading_time_min: readingTime(content),
      featured: body.featured === true,
    }
    if (status === 'published') payload.published_at = new Date().toISOString()

    const { data: post, error: insErr } = await admin.from('blog_posts')
      .insert(payload).select('id, slug, status').single()
    if (insErr) return json({ error: `Falha ao criar post: ${insErr.message}` }, 400)

    admin.rpc('webhook_post_published', { p_key_id: keyRecord.id }).then(() => {}).catch(() => {})

    // Re-hospeda a capa em segundo plano (não bloqueia a resposta).
    if (coverUrl) {
      const rehost = (async () => {
        const novaUrl = await rehospedarCapa(admin, coverUrl, post.slug)
        if (novaUrl && novaUrl !== coverUrl) {
          await admin.from('blog_posts').update({ cover_image_url: novaUrl }).eq('id', post.id)
        }
      })()
      try { (globalThis as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil(rehost) }
      catch { /* sem waitUntil: segue sem bloquear */ }
    }

    return json({
      success: true,
      post_id: post.id,
      slug: post.slug,
      status: post.status,
      url: `https://blog.aistart.com.br/${post.slug}`,
      message: `Post "${title}" ${status === 'published' ? 'publicado' : 'salvo'} com sucesso.`,
    }, 201)
  } catch (err) {
    return json({ error: (err as Error).message ?? 'Internal server error' }, 500)
  }
})
