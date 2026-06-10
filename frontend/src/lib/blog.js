/**
 * blog.js — utilitários do CMS do blog (Marketing → Blog).
 * O blog público (Next.js SSR) lê estas mesmas tabelas do Supabase.
 */
import { supabase } from './supabase'

export const BLOG_BASE_URL = 'https://blog.aistart.com.br'

export const STATUS_BLOG = {
  draft:     { label: 'Rascunho',  cls: 'bg-white/10 text-gray border-border' },
  scheduled: { label: 'Agendado',  cls: 'bg-yellow/15 text-yellow border-yellow/30' },
  published: { label: 'Publicado', cls: 'bg-green/15 text-green border-green/30' },
}

// Título → slug kebab-case sem acento
export function slugify(str) {
  return (str || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-+|-+$)/g, '')
    .slice(0, 80)
}

// ~200 palavras/min sobre o corpo Markdown
export function calcReadingTime(content) {
  const words = (content || '').trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(words / 200))
}

/**
 * Garante slug único em blog_posts. Se já existe, anexa -2, -3, …
 * @param {string} base slug candidato
 * @param {string|null} ignoreId id do próprio post (em edição)
 */
export async function ensureUniqueSlug(base, ignoreId = null) {
  let slug = base || 'post'
  let n = 1
  // até 50 tentativas (mais que suficiente)
  for (let i = 0; i < 50; i++) {
    let q = supabase.from('blog_posts').select('id').eq('slug', slug).limit(1)
    if (ignoreId) q = q.neq('id', ignoreId)
    const { data } = await q
    if (!data || data.length === 0) return slug
    n += 1
    slug = `${base}-${n}`
  }
  return `${base}-${Date.now().toString(36)}`
}

export function postUrl(slug) {
  return `${BLOG_BASE_URL}/${slug}`
}

/**
 * Revalidação instantânea (opcional). Sem segredo no front → no-op silencioso.
 * O blog SSR já atualiza sozinho em ~60s.
 */
export async function revalidateBlog(slug) {
  try {
    await fetch(`${BLOG_BASE_URL}/api/revalidate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slug }),
    })
  } catch { /* silencioso — SSR cobre */ }
}
