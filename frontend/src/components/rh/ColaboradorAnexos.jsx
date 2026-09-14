import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { tenantPath } from '../../lib/tenant'
import { toast } from '../../lib/toast'
import { TIPO_DOC, diasAteVencer } from '../../lib/rh.js'

const fmtTamanho = (b) => {
  if (!b) return ''
  if (b < 1024) return `${b} B`
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`
  return `${(b / 1024 / 1024).toFixed(1)} MB`
}
const labelDoc = (t) => TIPO_DOC.find((x) => x.v === t)?.l ?? t

// Documentos do colaborador — bucket privado task-files, caminho isolado por empresa:
// {empresa}/colaboradores/{id}/...  Props: colaboradorId
export default function ColaboradorAnexos({ colaboradorId }) {
  const [docs, setDocs] = useState([])
  const [uploading, setUploading] = useState(false)
  const [tipo, setTipo] = useState('contrato')
  const [validade, setValidade] = useState('')

  useEffect(() => {
    if (!colaboradorId) return
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colaboradorId])

  async function load() {
    const { data } = await supabase
      .from('colaborador_documentos')
      .select('*')
      .eq('colaborador_id', colaboradorId)
      .order('created_at', { ascending: false })
    setDocs(data ?? [])
  }

  async function onUpload(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !colaboradorId) return
    setUploading(true)
    try {
      const path = tenantPath('colaboradores', colaboradorId, `${Date.now()}-${file.name}`)
      const { error: upErr } = await supabase.storage.from('task-files').upload(path, file, { contentType: file.type, upsert: false })
      if (upErr) throw upErr
      const { error: insErr } = await supabase.from('colaborador_documentos').insert({
        colaborador_id: colaboradorId, tipo, nome: file.name, storage_path: path, validade: validade || null,
      })
      if (insErr) throw insErr
      setValidade('')
      await load()
    } catch (err) {
      toast.error(`Falha ao anexar: ${err.message}`)
    } finally {
      setUploading(false)
    }
  }

  async function baixar(d) {
    const { data, error } = await supabase.storage.from('task-files').createSignedUrl(d.storage_path, 60 * 5)
    if (error) return toast.error(error.message)
    window.open(data.signedUrl, '_blank')
  }

  async function remover(d) {
    if (!confirm(`Remover "${d.nome}"?`)) return
    await supabase.storage.from('task-files').remove([d.storage_path])
    await supabase.from('colaborador_documentos').delete().eq('id', d.id)
    await load()
  }

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-2 flex-wrap">
        <div>
          <label className="label-uppercase block mb-1">Tipo</label>
          <select className="input py-1 text-[13px]" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            {TIPO_DOC.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
          </select>
        </div>
        <div>
          <label className="label-uppercase block mb-1">Validade (opcional)</label>
          <input type="date" className="input py-1 text-[13px]" value={validade} onChange={(e) => setValidade(e.target.value)} />
        </div>
        <label className="text-[12px] text-blue-light hover:underline cursor-pointer pb-2">
          {uploading ? 'Enviando…' : '+ Anexar documento'}
          <input type="file" className="hidden" onChange={onUpload} disabled={uploading} />
        </label>
      </div>

      {docs.length === 0 ? (
        <div className="text-[12px] text-gray border border-dashed border-border rounded-card p-5 text-center">Nenhum documento anexado.</div>
      ) : (
        <ul className="space-y-1.5">
          {docs.map((d) => {
            const dias = diasAteVencer(d.validade)
            return (
              <li key={d.id} className="flex items-center gap-2.5 text-[13px] bg-surface-2 border border-border rounded-input px-3 py-2">
                <span className="badge bg-white/10 text-gray text-[10px] shrink-0">{labelDoc(d.tipo)}</span>
                <div className="flex-1 min-w-0">
                  <div className="truncate text-text-primary">{d.nome}</div>
                  {d.validade && (
                    <div className={`text-[10px] ${dias != null && dias < 0 ? 'text-red' : dias != null && dias <= 30 ? 'text-yellow' : 'text-gray'}`}>
                      Validade {new Date(`${d.validade}T00:00:00`).toLocaleDateString('pt-BR')}
                      {dias != null && (dias < 0 ? ` · vencido há ${Math.abs(dias)}d` : dias <= 30 ? ` · vence em ${dias}d` : '')}
                    </div>
                  )}
                </div>
                <button onClick={() => baixar(d)} className="text-[12px] text-blue-light hover:underline">baixar</button>
                <button onClick={() => remover(d)} className="text-[12px] text-red hover:underline">remover</button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
