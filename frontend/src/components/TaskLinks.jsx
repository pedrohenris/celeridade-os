import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'

// Props: taskId
export default function TaskLinks({ taskId }) {
  const [links, setLinks] = useState([])
  const [titulo, setTitulo] = useState('')
  const [url, setUrl] = useState('')

  useEffect(() => {
    if (!taskId) return
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId])

  async function load() {
    const { data } = await supabase
      .from('task_links')
      .select('*')
      .eq('task_id', taskId)
      .order('created_at', { ascending: false })
    setLinks(data ?? [])
  }

  async function adicionar(e) {
    e.preventDefault()
    if (!url.trim() || !taskId) return
    const finalUrl = /^https?:\/\//.test(url) ? url : `https://${url}`
    const { error } = await supabase.from('task_links').insert({
      task_id: taskId,
      titulo: titulo.trim() || finalUrl,
      url: finalUrl,
    })
    if (error) return toast.error(error.message)
    setTitulo('')
    setUrl('')
    load()
  }

  async function remover(id) {
    await supabase.from('task_links').delete().eq('id', id)
    load()
  }

  return (
    <div className="space-y-2">
      <div className="label-uppercase">Links</div>
      <form onSubmit={adicionar} className="flex gap-1">
        <input
          className="input flex-1 py-1.5 text-[12px]"
          placeholder="Título (opcional)"
          value={titulo}
          onChange={(e) => setTitulo(e.target.value)}
        />
        <input
          className="input flex-[2] py-1.5 text-[12px]"
          placeholder="https://…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <button className="btn-primary text-[11px] px-3" type="submit">
          +
        </button>
      </form>
      {links.length === 0 ? (
        <div className="text-[11px] text-gray">Nenhum link salvo.</div>
      ) : (
        <ul className="space-y-1">
          {links.map((l) => (
            <li
              key={l.id}
              className="flex items-center gap-2 text-[12px] bg-surface-2 border border-border rounded-input px-2 py-1.5"
            >
              <span>🔗</span>
              <a
                href={l.url}
                target="_blank"
                rel="noreferrer noopener"
                className="flex-1 min-w-0 truncate text-blue-light hover:underline"
              >
                {l.titulo || l.url}
              </a>
              <button onClick={() => remover(l.id)} className="text-[11px] text-red hover:underline">
                remover
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
