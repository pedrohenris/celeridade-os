/**
 * BlogPostEditor.jsx
 * Drawer de criar/editar post do blog (Marketing → Blog).
 * Grava em blog_posts (Supabase) — o blog público lê em SSR.
 */
import { useEffect, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth.jsx'
import { toast } from '../../lib/toast'
import { IconX } from '../Icons.jsx'
import {
  slugify, calcReadingTime, ensureUniqueSlug, postUrl, revalidateBlog, STATUS_BLOG,
} from '../../lib/blog'

const VAZIO = {
  title: '', subtitle: '', slug: '', excerpt: '', content: '',
  cover_image_url: '', author_id: '', category_id: '', tags: [],
  tldr: [], faq: [], sources: [],
  seo_title: '', seo_description: '', canonical_url: '', og_image_url: '',
  status: 'draft', published_at: null, featured: false,
}

export default function BlogPostEditor({ open, post, categorias, autores, onClose, onSaved }) {
  const { user } = useAuth()
  const isEdit = Boolean(post?.id)

  const [form, setForm]       = useState(VAZIO)
  const [slugTouched, setSlugTouched] = useState(false)
  const [saving, setSaving]   = useState(false)
  const [uploading, setUploading] = useState(false)
  const [tagInput, setTagInput]   = useState('')
  const [previewBody, setPreviewBody] = useState(false)
  const [loadingFull, setLoadingFull] = useState(false)

  function hydrate(full) {
    setForm({
      ...VAZIO, ...full,
      tags: full.tags ?? [], tldr: full.tldr ?? [],
      faq: Array.isArray(full.faq) ? full.faq : [],
      sources: Array.isArray(full.sources) ? full.sources : [],
      featured: !!full.featured,
    })
  }

  useEffect(() => {
    if (!open) return
    let cancel = false
    setTagInput(''); setPreviewBody(false)

    if (post?.id) {
      // EDIÇÃO: a lista traz só um subset de colunas (sem content/tldr/faq/sources).
      // Buscar o registro COMPLETO evita salvar o corpo vazio e apagar o post.
      setSlugTouched(true)
      hydrate(post)            // preenche o que já temos (capa, título…) de imediato
      setLoadingFull(true)
      supabase.from('blog_posts').select('*').eq('id', post.id).single()
        .then(({ data }) => {
          if (cancel) return
          if (data) hydrate(data)
          setLoadingFull(false)
        })
    } else {
      setForm({ ...VAZIO, author_id: autores[0]?.id ?? '', category_id: categorias[0]?.id ?? '' })
      setSlugTouched(false)
      setLoadingFull(false)
    }
    return () => { cancel = true }
  }, [open, post])

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  // Slug automático a partir do título (até o usuário editar o slug)
  useEffect(() => {
    if (!slugTouched) setForm(f => ({ ...f, slug: slugify(f.title) }))
  }, [form.title, slugTouched])

  const readingTime = useMemo(() => calcReadingTime(form.content), [form.content])

  // ── Upload de capa ──────────────────────────────────────────────────────────
  async function handleCover(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const ext = file.name.split('.').pop()
      const path = `capas/${Date.now()}-${slugify(form.slug || form.title || 'post')}.${ext}`
      const { error: upErr } = await supabase.storage.from('blog-media')
        .upload(path, file, { contentType: file.type, upsert: false })
      if (upErr) throw upErr
      const { data } = supabase.storage.from('blog-media').getPublicUrl(path)
      setForm(f => ({ ...f, cover_image_url: data.publicUrl }))
      toast.success('Capa enviada.')
    } catch (err) {
      toast.error(`Falha no upload: ${err.message}`)
    } finally {
      setUploading(false)
      e.target.value = ''
    }
  }

  // ── Tags ──────────────────────────────────────────────────────────────────
  function addTag() {
    const t = tagInput.trim().replace(/^#/, '')
    if (!t || form.tags.includes(t)) return
    setForm(f => ({ ...f, tags: [...f.tags, t] }))
    setTagInput('')
  }
  const removeTag = (t) => setForm(f => ({ ...f, tags: f.tags.filter(x => x !== t) }))

  // ── Listas dinâmicas GEO ────────────────────────────────────────────────────
  const setTldr = (i, v) => setForm(f => ({ ...f, tldr: f.tldr.map((x, idx) => idx === i ? v : x) }))
  const addTldr = () => setForm(f => ({ ...f, tldr: [...f.tldr, ''] }))
  const rmTldr  = (i) => setForm(f => ({ ...f, tldr: f.tldr.filter((_, idx) => idx !== i) }))

  const setFaq = (i, k, v) => setForm(f => ({ ...f, faq: f.faq.map((x, idx) => idx === i ? { ...x, [k]: v } : x) }))
  const addFaq = () => setForm(f => ({ ...f, faq: [...f.faq, { question: '', answer: '' }] }))
  const rmFaq  = (i) => setForm(f => ({ ...f, faq: f.faq.filter((_, idx) => idx !== i) }))

  const setSrc = (i, k, v) => setForm(f => ({ ...f, sources: f.sources.map((x, idx) => idx === i ? { ...x, [k]: v } : x) }))
  const addSrc = () => setForm(f => ({ ...f, sources: [...f.sources, { label: '', url: '' }] }))
  const rmSrc  = (i) => setForm(f => ({ ...f, sources: f.sources.filter((_, idx) => idx !== i) }))

  // ── Salvar ──────────────────────────────────────────────────────────────────
  async function salvar(novoStatus) {
    if (loadingFull) { toast.error('Aguarde o conteúdo carregar antes de salvar.'); return }
    if (!form.title.trim()) { toast.error('Título é obrigatório'); return }
    if (!form.author_id)    { toast.error('Selecione um autor'); return }
    if (!form.category_id)  { toast.error('Selecione uma categoria'); return }
    setSaving(true)
    try {
      const status = novoStatus ?? form.status
      const slugBase = slugify(form.slug || form.title)
      const slug = await ensureUniqueSlug(slugBase, post?.id ?? null)

      const payload = {
        title: form.title.trim(),
        subtitle: form.subtitle?.trim() || null,
        slug,
        excerpt: form.excerpt?.trim() || null,
        content: form.content || '',
        cover_image_url: form.cover_image_url?.trim() || null,
        author_id: form.author_id,
        category_id: form.category_id,
        tags: form.tags.length ? form.tags : null,
        tldr: form.tldr.filter(Boolean).length ? form.tldr.filter(Boolean) : null,
        faq: form.faq.filter(x => x.question?.trim()).length
          ? form.faq.filter(x => x.question?.trim()) : null,
        sources: form.sources.filter(x => x.url?.trim()).length
          ? form.sources.filter(x => x.url?.trim()) : null,
        seo_title: form.seo_title?.trim() || null,
        seo_description: form.seo_description?.trim() || null,
        canonical_url: form.canonical_url?.trim() || null,
        og_image_url: form.og_image_url?.trim() || null,
        status,
        reading_time_min: calcReadingTime(form.content),
        featured: form.featured,
      }

      // published_at: define ao publicar; preserva o existente; agendado usa a data informada
      if (status === 'published') {
        payload.published_at = form.published_at ?? new Date().toISOString()
      } else if (status === 'scheduled') {
        payload.published_at = form.published_at ?? null
      }

      const q = isEdit
        ? supabase.from('blog_posts').update(payload).eq('id', post.id).select().single()
        : supabase.from('blog_posts').insert(payload).select().single()
      const { data, error } = await q
      if (error) throw error

      if (status === 'published') revalidateBlog(slug) // fire-and-forget

      toast.success(
        status === 'published' ? '✅ Post publicado!' :
        status === 'scheduled' ? 'Post agendado.' : 'Rascunho salvo.'
      )
      setForm(f => ({ ...f, slug, status, published_at: payload.published_at ?? f.published_at }))
      onSaved?.(data)
      if (status === 'published') onClose?.()
    } catch (err) {
      toast.error(err.message || 'Erro ao salvar')
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

  const statusCfg = STATUS_BLOG[form.status] ?? STATUS_BLOG.draft

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-[#141B2E]/60 backdrop-blur-sm" />
      <aside onClick={e => e.stopPropagation()}
        className="w-full max-w-[860px] bg-surface border-l border-border h-full flex flex-col shadow-2xl animate-[slideIn_0.2s_ease-out]">

        {/* Header */}
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className="label-uppercase text-blue-light">📝 Blog</span>
              <span className={`badge text-[11px] border ${statusCfg.cls}`}>{statusCfg.label}</span>
              <span className="text-[11px] text-gray">· {readingTime} min de leitura</span>
            </div>
            <h3 className="font-display font-bold text-[15px] truncate">
              {form.title || (isEdit ? 'Editar post' : 'Novo post')}
            </h3>
          </div>
          <button onClick={onClose} className="text-gray hover:text-white p-1.5 rounded hover:bg-surface-2">
            <IconX width={18} height={18} />
          </button>
        </div>

        {/* Corpo scrollável */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">

          {/* ── Identificação ─────────────────────────────────────────────── */}
          <section className="space-y-3">
            <div className="label-uppercase text-blue-light">Identificação</div>
            <div>
              <label className="label-uppercase block mb-2">Título*</label>
              <input className="input" value={form.title} onChange={set('title')}
                placeholder="Título do artigo" />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Subtítulo</label>
              <input className="input" value={form.subtitle} onChange={set('subtitle')}
                placeholder="Linha de apoio (dek)" />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Slug (URL)</label>
              <div className="flex items-center gap-2">
                <span className="text-[12px] text-gray shrink-0">/blog/</span>
                <input className="input font-mono text-[12px]" value={form.slug}
                  onChange={(e) => { setSlugTouched(true); setForm(f => ({ ...f, slug: slugify(e.target.value) })) }}
                  placeholder="meu-artigo" />
              </div>
            </div>
            <div>
              <label className="label-uppercase block mb-2">Resumo (excerpt)</label>
              <textarea className="input min-h-[60px]" value={form.excerpt} onChange={set('excerpt')}
                placeholder="Resumo curto exibido nos cards e na meta description (fallback)." />
            </div>
          </section>

          {/* ── Classificação ─────────────────────────────────────────────── */}
          <section className="space-y-3 border-t border-border pt-5">
            <div className="label-uppercase text-blue-light">Classificação</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-uppercase block mb-2">Categoria*</label>
                <select className="input" value={form.category_id} onChange={set('category_id')}>
                  <option value="">— selecionar —</option>
                  {categorias.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="label-uppercase block mb-2">Autor*</label>
                <select className="input" value={form.author_id} onChange={set('author_id')}>
                  <option value="">— selecionar —</option>
                  {autores.map(a => (
                    <option key={a.id} value={a.id}>{a.name}{a.is_guest ? ' (convidado)' : ''}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="label-uppercase block mb-2">Tags</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {form.tags.map(t => (
                  <span key={t} className="inline-flex items-center gap-1 text-[11px] text-blue-light bg-blue/10 px-2 py-1 rounded-full">
                    {t}
                    <button type="button" onClick={() => removeTag(t)} className="hover:text-red text-[10px]">✕</button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input className="input flex-1 text-[12px]" value={tagInput}
                  onChange={e => setTagInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
                  placeholder="Digite uma tag e Enter" />
                <button type="button" onClick={addTag} className="btn-secondary text-[12px]">+ Adicionar</button>
              </div>
            </div>
          </section>

          {/* ── Capa ──────────────────────────────────────────────────────── */}
          <section className="space-y-3 border-t border-border pt-5">
            <div className="label-uppercase text-blue-light">Imagem de capa</div>
            {form.cover_image_url && (
              <img src={form.cover_image_url} alt="capa"
                className="w-full max-h-52 object-cover rounded-card border border-border" />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <label className="btn-secondary text-[12px] cursor-pointer">
                {uploading ? 'Enviando…' : '⬆ Enviar imagem'}
                <input type="file" accept="image/*" className="hidden" onChange={handleCover} disabled={uploading} />
              </label>
              <span className="text-[11px] text-gray">ou cole uma URL:</span>
              <input className="input flex-1 min-w-[200px] text-[12px]" value={form.cover_image_url}
                onChange={set('cover_image_url')} placeholder="https://…" />
            </div>
          </section>

          {/* ── Corpo (Markdown) ──────────────────────────────────────────── */}
          <section className="space-y-2 border-t border-border pt-5">
            <div className="flex items-center justify-between">
              <div className="label-uppercase text-blue-light">Corpo (Markdown)</div>
              <div className="flex gap-1">
                <button type="button" onClick={() => setPreviewBody(false)}
                  className={['text-[11px] px-2.5 py-1 rounded-full border', !previewBody ? 'bg-blue text-white border-blue' : 'bg-surface-2 text-gray border-border'].join(' ')}>
                  Editar
                </button>
                <button type="button" onClick={() => setPreviewBody(true)}
                  className={['text-[11px] px-2.5 py-1 rounded-full border', previewBody ? 'bg-blue text-white border-blue' : 'bg-surface-2 text-gray border-border'].join(' ')}>
                  Pré-visualizar
                </button>
              </div>
            </div>
            {previewBody ? (
              <div className="blog-prose prose-sm max-w-none card p-4 min-h-[300px] text-[13px]">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{form.content || '_Nada para mostrar ainda._'}</ReactMarkdown>
              </div>
            ) : (
              <textarea className="input min-h-[300px] font-mono text-[13px] leading-relaxed"
                value={form.content} onChange={set('content')}
                placeholder={'## Subtítulo\n\nEscreva em **Markdown**. Suporta listas, links, código, tabelas (GFM)…'} />
            )}
          </section>

          {/* ── GEO ───────────────────────────────────────────────────────── */}
          <section className="space-y-4 border-t border-border pt-5">
            <div>
              <div className="label-uppercase text-blue-light">🤖 GEO — Otimização para IAs</div>
              <p className="text-[11px] text-gray mt-1">Ajuda ChatGPT, Perplexity e AI Overviews a citarem o artigo.</p>
            </div>

            {/* TL;DR */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="label-uppercase">TL;DR — Resumo rápido (3–5 bullets)</label>
                <button type="button" onClick={addTldr} className="text-[11px] text-blue-light hover:underline">+ bullet</button>
              </div>
              <div className="space-y-2">
                {form.tldr.map((b, i) => (
                  <div key={i} className="flex gap-2">
                    <input className="input flex-1 text-[12px]" value={b} onChange={e => setTldr(i, e.target.value)}
                      placeholder={`Ponto ${i + 1}`} />
                    <button type="button" onClick={() => rmTldr(i)} className="text-gray hover:text-red px-2">✕</button>
                  </div>
                ))}
                {form.tldr.length === 0 && <p className="text-[11px] text-gray">Nenhum bullet. Clique em "+ bullet".</p>}
              </div>
            </div>

            {/* FAQ */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="label-uppercase">FAQ — Perguntas e respostas</label>
                <button type="button" onClick={addFaq} className="text-[11px] text-blue-light hover:underline">+ pergunta</button>
              </div>
              <div className="space-y-3">
                {form.faq.map((f, i) => (
                  <div key={i} className="card p-3 space-y-2">
                    <div className="flex gap-2">
                      <input className="input flex-1 text-[12px]" value={f.question} onChange={e => setFaq(i, 'question', e.target.value)}
                        placeholder="Pergunta" />
                      <button type="button" onClick={() => rmFaq(i)} className="text-gray hover:text-red px-2">✕</button>
                    </div>
                    <textarea className="input min-h-[56px] text-[12px]" value={f.answer} onChange={e => setFaq(i, 'answer', e.target.value)}
                      placeholder="Resposta" />
                  </div>
                ))}
                {form.faq.length === 0 && <p className="text-[11px] text-gray">Nenhuma pergunta.</p>}
              </div>
            </div>

            {/* Fontes */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="label-uppercase">Fontes / Citações</label>
                <button type="button" onClick={addSrc} className="text-[11px] text-blue-light hover:underline">+ fonte</button>
              </div>
              <div className="space-y-2">
                {form.sources.map((s, i) => (
                  <div key={i} className="flex gap-2">
                    <input className="input flex-1 text-[12px]" value={s.label} onChange={e => setSrc(i, 'label', e.target.value)}
                      placeholder="Rótulo (ex: Estudo McKinsey 2024)" />
                    <input className="input flex-1 text-[12px]" value={s.url} onChange={e => setSrc(i, 'url', e.target.value)}
                      placeholder="https://…" />
                    <button type="button" onClick={() => rmSrc(i)} className="text-gray hover:text-red px-2">✕</button>
                  </div>
                ))}
                {form.sources.length === 0 && <p className="text-[11px] text-gray">Nenhuma fonte.</p>}
              </div>
            </div>
          </section>

          {/* ── SEO ───────────────────────────────────────────────────────── */}
          <section className="space-y-3 border-t border-border pt-5">
            <div className="label-uppercase text-blue-light">SEO</div>
            <div>
              <label className="label-uppercase block mb-2">Título SEO <span className="text-gray normal-case">(opcional, cai pro título)</span></label>
              <input className="input" value={form.seo_title} onChange={set('seo_title')} placeholder={form.title || 'Título para o Google'} />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Meta description <span className="text-gray normal-case">(opcional, cai pro resumo)</span></label>
              <textarea className="input min-h-[56px]" value={form.seo_description} onChange={set('seo_description')} placeholder={form.excerpt || 'Descrição para resultados de busca'} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-uppercase block mb-2">Canonical URL</label>
                <input className="input text-[12px]" value={form.canonical_url} onChange={set('canonical_url')} placeholder="opcional" />
              </div>
              <div>
                <label className="label-uppercase block mb-2">OG image URL</label>
                <input className="input text-[12px]" value={form.og_image_url} onChange={set('og_image_url')} placeholder="opcional (auto se vazio)" />
              </div>
            </div>
          </section>

          {/* ── Publicação ────────────────────────────────────────────────── */}
          <section className="space-y-3 border-t border-border pt-5">
            <div className="label-uppercase text-blue-light">Publicação</div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="label-uppercase block mb-2">Status</label>
                <select className="input" value={form.status} onChange={set('status')}>
                  <option value="draft">Rascunho</option>
                  <option value="scheduled">Agendado</option>
                  <option value="published">Publicado</option>
                </select>
              </div>
              {form.status === 'scheduled' && (
                <div>
                  <label className="label-uppercase block mb-2">Data de publicação</label>
                  <input type="datetime-local" className="input"
                    value={form.published_at ? form.published_at.slice(0, 16) : ''}
                    onChange={e => setForm(f => ({ ...f, published_at: e.target.value ? new Date(e.target.value).toISOString() : null }))} />
                </div>
              )}
            </div>
            <label className="flex items-center gap-2 cursor-pointer text-[13px]">
              <input type="checkbox" className="accent-blue" checked={form.featured}
                onChange={e => setForm(f => ({ ...f, featured: e.target.checked }))} />
              <span className="text-gray">⭐ Destaque na home do blog</span>
            </label>
          </section>
        </div>

        {/* Footer fixo */}
        <div className="px-5 py-3 border-t border-border flex items-center justify-between gap-2 shrink-0 bg-surface">
          <div className="flex items-center gap-3">
            {isEdit && form.slug && (
              <a href={postUrl(form.slug)} target="_blank" rel="noreferrer"
                className="text-[12px] text-gray hover:text-blue-light">↗ Ver no site</a>
            )}
          </div>
          <div className="flex items-center gap-2">
            {loadingFull && <span className="text-[11px] text-gray">carregando conteúdo…</span>}
            <button onClick={() => salvar('draft')} disabled={saving || loadingFull} className="btn-secondary text-[13px]">
              {saving ? 'Salvando…' : 'Salvar rascunho'}
            </button>
            {form.status === 'scheduled' ? (
              <button onClick={() => salvar('scheduled')} disabled={saving || loadingFull} className="btn-primary text-[13px]"
                style={{ background: '#E6B800', borderColor: '#E6B800' }}>
                Agendar
              </button>
            ) : (
              <button onClick={() => salvar('published')} disabled={saving || loadingFull} className="btn-primary text-[13px]"
                style={{ background: '#10B981', borderColor: '#10B981' }}>
                {saving ? 'Publicando…' : '🚀 Publicar'}
              </button>
            )}
          </div>
        </div>

        <style>{`
          @keyframes slideIn { from { transform:translateX(100%); } to { transform:translateX(0); } }
          .blog-prose h2 { font-size: 1.25rem; font-weight: 700; margin: 1rem 0 .5rem; }
          .blog-prose h3 { font-size: 1.1rem; font-weight: 700; margin: .9rem 0 .4rem; }
          .blog-prose p { margin: .5rem 0; line-height: 1.7; }
          .blog-prose ul { list-style: disc; padding-left: 1.3rem; margin: .5rem 0; }
          .blog-prose ol { list-style: decimal; padding-left: 1.3rem; margin: .5rem 0; }
          .blog-prose a { color: #2440ff; text-decoration: underline; }
          .blog-prose code { background: rgba(0,0,0,.06); padding: .1rem .3rem; border-radius: 4px; font-size: .85em; }
          .blog-prose pre { background: rgba(0,0,0,.06); padding: .75rem; border-radius: 8px; overflow-x: auto; }
          .blog-prose blockquote { border-left: 3px solid #2440ff55; padding-left: .75rem; color: #6b7280; margin: .5rem 0; }
          .blog-prose table { border-collapse: collapse; width: 100%; margin: .5rem 0; }
          .blog-prose th, .blog-prose td { border: 1px solid var(--border, #e6e8f0); padding: .35rem .5rem; text-align: left; }
          .blog-prose img { max-width: 100%; border-radius: 8px; }
        `}</style>
      </aside>
    </div>
  )
}
