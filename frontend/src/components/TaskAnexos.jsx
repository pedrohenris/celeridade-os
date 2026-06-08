import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { tenantPath } from '../lib/tenant'
import { toast } from '../lib/toast'

const fmtTamanho = (b) => {
  if (!b) return ''
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1024 / 1024).toFixed(1)} MB`
}

const iconePorTipo = (tipo, nome) => {
  const n = (nome ?? '').toLowerCase()
  if (tipo?.startsWith('image/')) return '🖼'
  if (n.endsWith('.pdf')) return '📄'
  if (n.endsWith('.docx') || n.endsWith('.doc')) return '📝'
  if (n.endsWith('.xlsx') || n.endsWith('.xls') || n.endsWith('.csv')) return '📊'
  if (n.endsWith('.zip') || n.endsWith('.rar')) return '🗜'
  return '📎'
}

// Props: taskId
export default function TaskAnexos({ taskId }) {
  const [anexos, setAnexos] = useState([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    if (!taskId) return
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId])

  async function load() {
    setLoading(true)
    const { data, error } = await supabase
      .from('task_anexos')
      .select('*')
      .eq('task_id', taskId)
      .order('created_at', { ascending: false })
    setLoading(false)
    if (!error) setAnexos(data ?? [])
  }

  async function onUpload(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !taskId) return
    setUploading(true)
    try {
      const path = tenantPath(taskId, 'anexos', `${Date.now()}-${file.name}`)
      const { error: upErr } = await supabase.storage
        .from('task-files')
        .upload(path, file, { contentType: file.type, upsert: false })
      if (upErr) throw upErr
      const { error: insErr } = await supabase.from('task_anexos').insert({
        task_id: taskId,
        nome: file.name,
        tipo: file.type || null,
        tamanho: file.size,
        storage_path: path,
      })
      if (insErr) throw insErr
      await load()
    } catch (err) {
      toast.error(`Falha ao anexar: ${err.message}`)
    } finally {
      setUploading(false)
    }
  }

  async function baixar(anexo) {
    const { data, error } = await supabase.storage
      .from('task-files')
      .createSignedUrl(anexo.storage_path, 60 * 5)
    if (error) {
      toast.error(error.message)
      return
    }
    window.open(data.signedUrl, '_blank')
  }

  async function remover(anexo) {
    if (!confirm(`Remover "${anexo.nome}"?`)) return
    await supabase.storage.from('task-files').remove([anexo.storage_path])
    await supabase.from('task_anexos').delete().eq('id', anexo.id)
    await load()
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="label-uppercase">Anexos</div>
        <label className="text-[11px] text-blue-light hover:underline cursor-pointer">
          {uploading ? 'Enviando…' : '+ Adicionar'}
          <input type="file" className="hidden" onChange={onUpload} disabled={uploading} />
        </label>
      </div>
      {loading ? (
        <div className="text-[11px] text-gray">Carregando…</div>
      ) : anexos.length === 0 ? (
        <div className="text-[11px] text-gray">Nenhum arquivo anexado.</div>
      ) : (
        <ul className="space-y-1">
          {anexos.map((a) => (
            <li
              key={a.id}
              className="flex items-center gap-2 text-[12px] bg-surface-2 border border-border rounded-input px-2 py-1.5"
            >
              <span>{iconePorTipo(a.tipo, a.nome)}</span>
              <div className="flex-1 min-w-0">
                <div className="truncate">{a.nome}</div>
                <div className="text-[10px] text-gray">{fmtTamanho(a.tamanho)}</div>
              </div>
              <button onClick={() => baixar(a)} className="text-[11px] text-blue-light hover:underline">
                baixar
              </button>
              <button onClick={() => remover(a)} className="text-[11px] text-red hover:underline">
                remover
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
