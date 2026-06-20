/**
 * BlogManager.jsx
 * Lista de posts do blog (Marketing → Blog) com filtros, tabela e ações.
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { toast } from '../../lib/toast'
import { IconPlus, IconSearch } from '../Icons.jsx'
import { STATUS_BLOG, postUrl } from '../../lib/blog'
import BlogPostEditor from './BlogPostEditor.jsx'
import BlogApiPanel from './BlogApiPanel.jsx'

function fmtData(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' })
}

export default function BlogManager() {
  const [posts, setPosts]           = useState([])
  const [categorias, setCategorias] = useState([])
  const [autores, setAutores]       = useState([])
  const [subsCount, setSubsCount]   = useState(0)
  const [loading, setLoading]       = useState(true)

  const [fStatus, setFStatus]   = useState('todos')
  const [fCat, setFCat]         = useState('todos')
  const [fAutor, setFAutor]     = useState('todos')
  const [busca, setBusca]       = useState('')

  const [editor, setEditor] = useState({ open: false, post: null })
  const [view, setView] = useState('posts') // 'posts' | 'api'

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const [pQ, cQ, aQ, sQ] = await Promise.all([
      supabase.from('blog_posts')
        .select('id, slug, title, cover_image_url, author_id, category_id, status, published_at, updated_at, created_at, view_count, featured')
        .order('updated_at', { ascending: false }),
      supabase.from('blog_categories').select('*').order('name'),
      supabase.from('blog_authors').select('*').order('name'),
      supabase.from('blog_subscribers').select('id', { count: 'exact', head: true }),
    ])
    setPosts(pQ.data ?? [])
    setCategorias(cQ.data ?? [])
    setAutores(aQ.data ?? [])
    setSubsCount(sQ.count ?? 0)
    setLoading(false)
  }

  const catMap = useMemo(() => new Map(categorias.map(c => [c.id, c])), [categorias])
  const autMap = useMemo(() => new Map(autores.map(a => [a.id, a])), [autores])

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return posts.filter(p => {
      if (fStatus !== 'todos' && p.status !== fStatus) return false
      if (fCat !== 'todos' && p.category_id !== fCat) return false
      if (fAutor !== 'todos' && p.author_id !== fAutor) return false
      if (q && !p.title?.toLowerCase().includes(q) && !p.slug?.toLowerCase().includes(q)) return false
      return true
    })
  }, [posts, fStatus, fCat, fAutor, busca])

  const stats = useMemo(() => ({
    publicados: posts.filter(p => p.status === 'published').length,
    rascunhos:  posts.filter(p => p.status === 'draft').length,
    agendados:  posts.filter(p => p.status === 'scheduled').length,
  }), [posts])

  async function duplicar(p) {
    const { data: full } = await supabase.from('blog_posts').select('*').eq('id', p.id).single()
    if (!full) return
    const { id, created_at, updated_at, published_at, view_count, slug, title, ...rest } = full
    const { error } = await supabase.from('blog_posts').insert({
      ...rest,
      title: `Cópia de ${title}`,
      slug: `${slug}-copia-${Date.now().toString(36)}`,
      status: 'draft',
      published_at: null,
      featured: false,
    })
    if (error) toast.error(error.message)
    else { toast.success('Post duplicado como rascunho.'); load() }
  }

  async function despublicar(p) {
    if (!confirm(`Despublicar "${p.title}"? Sairá do ar (vira rascunho).`)) return
    const { error } = await supabase.from('blog_posts').update({ status: 'draft' }).eq('id', p.id)
    if (error) toast.error(error.message)
    else { toast.success('Post despublicado.'); load() }
  }

  return (
    <div className="space-y-4">
      {/* Stats + ação */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-3 flex-wrap text-[12px]">
          <span className="card px-3 py-1.5">📄 {posts.length} posts</span>
          <span className="card px-3 py-1.5 text-green">● {stats.publicados} publicados</span>
          <span className="card px-3 py-1.5 text-gray">○ {stats.rascunhos} rascunhos</span>
          {stats.agendados > 0 && <span className="card px-3 py-1.5 text-yellow">◷ {stats.agendados} agendados</span>}
          <span className="card px-3 py-1.5">✉ {subsCount} inscritos</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex gap-1 p-1 bg-surface-2 rounded-pill border border-border">
            <button onClick={() => setView('posts')}
              className={['text-[12px] px-3 py-1.5 rounded-pill font-semibold transition-all', view === 'posts' ? 'bg-surface shadow-sm text-white' : 'text-gray hover:text-white'].join(' ')}>
              📄 Posts
            </button>
            <button onClick={() => setView('api')}
              className={['text-[12px] px-3 py-1.5 rounded-pill font-semibold transition-all', view === 'api' ? 'bg-surface shadow-sm text-white' : 'text-gray hover:text-white'].join(' ')}>
              🤖 API / GPT
            </button>
          </div>
          {view === 'posts' && (
            <button className="btn-primary" onClick={() => setEditor({ open: true, post: null })}>
              <IconPlus width={14} height={14} /> Novo post
            </button>
          )}
        </div>
      </div>

      {view === 'api' && <BlogApiPanel />}

      {view === 'posts' && (<>
      {/* Filtros */}
      <div className="card p-3 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 bg-surface-2 rounded-pill px-3 py-1.5 border border-border flex-1 min-w-[200px]">
          <IconSearch width={13} height={13} />
          <input className="bg-transparent outline-none text-[13px] placeholder:text-gray w-full"
            placeholder="Buscar por título ou slug…" value={busca} onChange={e => setBusca(e.target.value)} />
        </div>
        <select className="input max-w-[160px] text-[12px]" value={fStatus} onChange={e => setFStatus(e.target.value)}>
          <option value="todos">Todos os status</option>
          <option value="draft">Rascunho</option>
          <option value="scheduled">Agendado</option>
          <option value="published">Publicado</option>
        </select>
        <select className="input max-w-[180px] text-[12px]" value={fCat} onChange={e => setFCat(e.target.value)}>
          <option value="todos">Todas as categorias</option>
          {categorias.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input max-w-[160px] text-[12px]" value={fAutor} onChange={e => setFAutor(e.target.value)}>
          <option value="todos">Todos os autores</option>
          {autores.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>

      {/* Tabela */}
      {loading ? (
        <div className="card h-[300px] animate-pulse" />
      ) : filtrados.length === 0 ? (
        <div className="card p-10 text-center">
          <div className="text-3xl mb-3">📝</div>
          <p className="text-gray text-[13px]">
            {posts.length === 0 ? 'Nenhum post ainda.' : 'Nenhum post com esses filtros.'}
          </p>
          {posts.length === 0 && (
            <p className="text-gray text-[11px] mt-1">Clique em "Novo post" para escrever o primeiro.</p>
          )}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-surface-2 text-gray">
              <tr>
                <th className="text-left px-4 py-3 label-uppercase font-normal">Post</th>
                <th className="text-left px-4 py-3 label-uppercase font-normal hidden md:table-cell">Categoria</th>
                <th className="text-left px-4 py-3 label-uppercase font-normal hidden lg:table-cell">Autor</th>
                <th className="text-left px-4 py-3 label-uppercase font-normal">Status</th>
                <th className="text-left px-4 py-3 label-uppercase font-normal hidden sm:table-cell">Data</th>
                <th className="text-center px-4 py-3 label-uppercase font-normal hidden lg:table-cell">Views</th>
                <th className="text-right px-4 py-3 label-uppercase font-normal">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map(p => {
                const cat = catMap.get(p.category_id)
                const aut = autMap.get(p.author_id)
                const st  = STATUS_BLOG[p.status] ?? STATUS_BLOG.draft
                return (
                  <tr key={p.id} className="border-t border-border hover:bg-surface-2/40">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-9 rounded bg-surface-2 border border-border overflow-hidden shrink-0">
                          {p.cover_image_url && (
                            <img src={p.cover_image_url} alt="" className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-medium truncate flex items-center gap-1.5">
                            {p.featured && <span title="Destaque">⭐</span>}
                            {p.title}
                          </div>
                          <div className="text-[11px] text-gray font-mono truncate">/{p.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      {cat ? (
                        <span className="badge text-[11px] border" style={{ color: cat.color, borderColor: `${cat.color}40`, background: `${cat.color}12` }}>
                          {cat.name}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 text-gray hidden lg:table-cell">{aut?.name ?? '—'}</td>
                    <td className="px-4 py-3">
                      <span className={`badge text-[11px] border ${st.cls}`}>{st.label}</span>
                    </td>
                    <td className="px-4 py-3 text-gray text-[12px] hidden sm:table-cell">
                      {fmtData(p.published_at ?? p.updated_at)}
                    </td>
                    <td className="px-4 py-3 text-center text-gray hidden lg:table-cell">{p.view_count ?? 0}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2 text-[12px]">
                        <button onClick={() => setEditor({ open: true, post: p })} className="text-blue-light hover:underline">Editar</button>
                        <span className="text-border">·</span>
                        <button onClick={() => duplicar(p)} className="text-gray hover:text-white">Duplicar</button>
                        {p.status === 'published' && (
                          <>
                            <span className="text-border">·</span>
                            <button onClick={() => despublicar(p)} className="text-gray hover:text-yellow">Despublicar</button>
                            <span className="text-border">·</span>
                            <a href={postUrl(p.slug)} target="_blank" rel="noreferrer" className="text-gray hover:text-white">↗ Ver</a>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
      </>)}

      <BlogPostEditor
        open={editor.open}
        post={editor.post}
        categorias={categorias}
        autores={autores}
        onClose={() => setEditor({ open: false, post: null })}
        onSaved={load}
      />
    </div>
  )
}
