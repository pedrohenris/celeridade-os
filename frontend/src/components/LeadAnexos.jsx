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
  if (n.endsWith('.pptx') || n.endsWith('.ppt')) return '📈'
  if (n.endsWith('.zip') || n.endsWith('.rar')) return '🗜'
  return '📎'
}

// Anexos de um lead (propostas, contratos, materiais). Reusa o bucket privado
// task-files com caminho isolado por empresa: {empresa}/leads/{leadId}/...
// Props: leadId
export default function LeadAnexos({ leadId }) {
  const [anexos, setAnexos] = useState([])
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    if (!leadId) return
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leadId])

  async function load() {
    setLoading(true)
    const { data, error } = await supabase
      .from('lead_anexos')
      .select('*')
      .eq('lead_id', leadId)
      .order('created_at', { ascending: false })
    setLoading(false)
    if (!error) setAnexos(data ?? [])
  }

  async function onUpload(e) {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!files.length || !leadId) return
    setUploading(true)
    try {
      for (const file of files) {
        const path = tenantPath('leads', leadId, `${Date.now()}-${file.name}`)
        const { error: upErr } = await supabase.storage
          .from('task-files')
          .upload(path, file, { contentType: file.type, upsert: false })
        if (upErr) throw upErr
        const { error: insErr } = await supabase.from('lead_anexos').insert({
          lead_id: leadId,
          nome: file.name,
          tipo: file.type || null,
          tamanho: file.size,
          storage_path: path,
        })
        if (insErr) throw insErr
      }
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
    await supabase.from('lead_anexos').delete().eq('id', anexo.id)
    await load()
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="label-uppercase">Arquivos do lead</div>
        <label className="text-[12px] text-blue-light hover:underline cursor-pointer">
          {uploading ? 'Enviando…' : '+ Adicionar arquivo'}
          <input type="file" multiple className="hidden" onChange={onUpload} disabled={uploading} />
        </label>
      </div>
      <p className="text-[11px] text-gray">Propostas, contratos, apresentações e materiais deste lead.</p>
      {loading ? (
        <div className="text-[12px] text-gray">Carregando…</div>
      ) : anexos.length === 0 ? (
        <div
          className="text-[12px] text-gray rounded-card p-6 text-center"
          style={{ background: '#F4F6FA', border: '1px dashed #E3E9F3' }}
        >
          Nenhum arquivo anexado ainda.
        </div>
      ) : (
        <ul className="space-y-1.5">
          {anexos.map((a) => (
            <li
              key={a.id}
              className="flex items-center gap-2.5 text-[13px] px-3 py-2"
              style={{ background: '#F4F6FA', border: '1px solid #E3E9F3', borderRadius: 14 }}
            >
              <span className="text-base">{iconePorTipo(a.tipo, a.nome)}</span>
              <div className="flex-1 min-w-0">
                <div className="truncate text-text-primary">{a.nome}</div>
                <div className="text-[10px] text-gray">{fmtTamanho(a.tamanho)}</div>
              </div>
              <button onClick={() => baixar(a)} className="text-[12px] text-blue-light hover:underline">
                baixar
              </button>
              <button onClick={() => remover(a)} className="text-[12px] text-red hover:underline">
                remover
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
