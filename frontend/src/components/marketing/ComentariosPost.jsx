/**
 * ComentariosPost.jsx — lista os comentários do Instagram de um conteúdo publicado.
 * Os comentários são sincronizados pelo cron instagram-insights-cron (a cada 2h).
 */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'

function fmt(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}

export default function ComentariosPost({ conteudoId }) {
  const [comentarios, setComentarios] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!conteudoId) { setComentarios([]); setLoading(false); return }
    let cancel = false
    setLoading(true)
    supabase.from('instagram_comentarios').select('*')
      .eq('conteudo_id', conteudoId).order('timestamp_ig', { ascending: false }).limit(100)
      .then(({ data }) => { if (!cancel) { setComentarios(data ?? []); setLoading(false) } })
    return () => { cancel = true }
  }, [conteudoId])

  if (loading) return <div className="text-[12px] text-gray">Carregando comentários…</div>
  if (!comentarios.length) return (
    <div className="text-[12px] text-gray">
      Nenhum comentário sincronizado ainda. Eles aparecem sozinhos após a publicação (atualiza a cada 2h).
    </div>
  )

  return (
    <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
      <div className="label-uppercase">{comentarios.length} comentário{comentarios.length > 1 ? 's' : ''}</div>
      {comentarios.map(c => (
        <div key={c.id} className="rounded-lg border border-border bg-surface-2 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-text-primary">@{c.username || 'usuário'}</span>
            <span className="text-[10px] text-gray">{fmt(c.timestamp_ig)}</span>
          </div>
          <div className="text-[12px] text-text-primary mt-0.5 whitespace-pre-wrap break-words">{c.texto}</div>
          {c.like_count > 0 && <div className="text-[10px] text-gray mt-1">♥ {c.like_count}</div>}
        </div>
      ))}
    </div>
  )
}
