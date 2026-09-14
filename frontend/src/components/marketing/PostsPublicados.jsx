/**
 * PostsPublicados.jsx — lista os posts já publicados e permite atribuir um Formato
 * a cada um. Também importa posts do Instagram que ainda não estão no Celeridade.
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth.jsx'
import { toast } from '../../lib/toast'
import { listarFormatos } from '../../lib/formatos.js'
import { rehydrateMetaAccount, getRecentIGPosts } from '../../lib/metaGraph.js'

function fmtNum(n) {
  const v = Number(n || 0)
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace('.0', '')}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(1).replace('.0', '')}k`
  return String(v)
}
function fmtDia(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' })
}

export default function PostsPublicados({ onChange }) {
  const { user } = useAuth()
  const [posts, setPosts] = useState([])
  const [formatos, setFormatos] = useState([])
  const [loading, setLoading] = useState(true)
  const [importando, setImportando] = useState(false)
  const [busca, setBusca] = useState('')
  const [soSemFormato, setSoSemFormato] = useState(false)

  async function load() {
    setLoading(true)
    const [{ data: cs }, fs] = await Promise.all([
      supabase.from('conteudos')
        .select('id, titulo, formato_id, ig_media_id, ig_permalink, link_post, kpi_alcance, kpi_engajamento, kpi_curtidas, kpi_comentarios, data_postagem_real, tipo')
        .eq('status', 'postado')
        .order('data_postagem_real', { ascending: false, nullsFirst: false }),
      listarFormatos(),
    ])
    setPosts(cs ?? [])
    setFormatos(fs)
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  async function atribuir(post, formato_id) {
    const val = formato_id || null
    setPosts(prev => prev.map(p => p.id === post.id ? { ...p, formato_id: val } : p))
    const { error } = await supabase.from('conteudos').update({ formato_id: val }).eq('id', post.id)
    if (error) toast.error(error.message)
    else onChange?.()
  }

  async function importarDoIG() {
    setImportando(true)
    try {
      const acc = await rehydrateMetaAccount(supabase, user?.id)
      if (!acc?.pageToken) { toast.error('Conecte o Instagram primeiro (ERP › Marketing › Conectar Instagram).'); return }
      const midias = await getRecentIGPosts(acc.pageToken, acc.igUserId, 50)
      const existentes = new Set(posts.map(p => p.ig_media_id).filter(Boolean))
      const novos = (midias ?? []).filter(m => !existentes.has(m.id))
      if (!novos.length) { toast.success('Nenhum post novo para importar.'); return }
      const rows = novos.map(m => ({
        titulo: (m.caption || 'Post do Instagram').split('\n')[0].slice(0, 120),
        tipo: m.media_product_type === 'REELS' || m.media_type === 'VIDEO' ? 'video' : 'post',
        canal: 'instagram', status: 'postado',
        ig_media_id: m.id, ig_permalink: m.permalink, link_post: m.permalink,
        ig_thumbnail_url: m.thumbnail_url || m.media_url || null,
        legenda: m.caption ?? null,
        data_postagem_real: m.timestamp ?? null,
        data_publicacao: m.timestamp ?? null,
        kpi_curtidas: m.like_count ?? 0, kpi_comentarios: m.comments_count ?? 0,
        responsavel: user?.id ?? null,
      }))
      const { error } = await supabase.from('conteudos').insert(rows)
      if (error) throw error
      toast.success(`${rows.length} post(s) importado(s). Agora é só categorizar com um Formato.`)
      await load(); onChange?.()
    } catch (e) {
      toast.error(e.message || 'Falha ao importar do Instagram.')
    } finally { setImportando(false) }
  }

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    let l = posts
    if (q) l = l.filter(p => (p.titulo || '').toLowerCase().includes(q))
    if (soSemFormato) l = l.filter(p => !p.formato_id)
    return l
  }, [posts, busca, soSemFormato])

  const semFormato = posts.filter(p => !p.formato_id).length

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap">
        <input className="input flex-1 min-w-[180px]" placeholder="Buscar post…" value={busca} onChange={e => setBusca(e.target.value)} />
        <label className="flex items-center gap-1.5 text-[12px] text-gray cursor-pointer select-none">
          <input type="checkbox" checked={soSemFormato} onChange={e => setSoSemFormato(e.target.checked)} />
          Só sem formato {semFormato > 0 && <span className="text-yellow font-semibold">({semFormato})</span>}
        </label>
        <button className="btn-secondary shrink-0" onClick={importarDoIG} disabled={importando}>
          {importando ? 'Importando…' : 'Importar do Instagram'}
        </button>
      </div>

      {loading ? (
        <div className="text-gray text-sm py-6 text-center">Carregando…</div>
      ) : filtrados.length === 0 ? (
        <div className="text-gray text-sm py-6 text-center">
          {posts.length === 0 ? 'Nenhum post publicado ainda. Use “Importar do Instagram” para trazer os já publicados.' : 'Nada nesta visão.'}
        </div>
      ) : (
        <div className="space-y-1.5 max-h-[420px] overflow-y-auto pr-1">
          {filtrados.map(p => {
            const fmt = formatos.find(f => f.id === p.formato_id)
            return (
              <div key={p.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-border bg-surface-2">
                <span className="w-1.5 h-9 rounded-full shrink-0" style={{ background: fmt?.cor || '#CBD5E1' }} />
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium truncate text-text-primary">{p.titulo || 'Sem título'}</div>
                  <div className="text-[11px] text-gray flex items-center gap-2 flex-wrap">
                    <span>{fmtDia(p.data_postagem_real)}</span>
                    <span>· {fmtNum(p.kpi_alcance)} alcance</span>
                    <span>· {fmtNum(p.kpi_curtidas)} curt.</span>
                    <span>· {fmtNum(p.kpi_comentarios)} coment.</span>
                    {p.ig_permalink && <a href={p.ig_permalink} target="_blank" rel="noopener noreferrer" className="text-blue-light hover:underline">ver post ↗</a>}
                  </div>
                </div>
                <select className="input text-[12px] w-[160px] shrink-0" value={p.formato_id ?? ''} onChange={e => atribuir(p, e.target.value)}>
                  <option value="">— formato —</option>
                  {formatos.map(f => <option key={f.id} value={f.id}>{f.nome}</option>)}
                </select>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
