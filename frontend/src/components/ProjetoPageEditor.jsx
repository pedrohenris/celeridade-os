/**
 * ProjetoPageEditor.jsx — página do projeto no estilo Notion (BlockNote).
 * Mesmo padrão do TaskPageEditor / ProdutoPageEditor, persistindo em projetos.pagina_json.
 * Carregado sob demanda (lazy) pela aba "Documento" do ProjetoDetalhe.
 * Props: projetoId, initialContent (array de blocos do BlockNote ou null)
 */
import { useState, useCallback, useEffect } from 'react'
import '@blocknote/core/fonts/inter.css'
import '@blocknote/mantine/style.css'
import './taskPageEditor.css'
import { useCreateBlockNote } from '@blocknote/react'
import { BlockNoteView } from '@blocknote/mantine'
import { pt } from '@blocknote/core/locales'
import { supabase } from '../lib/supabase'
import { tenantPath } from '../lib/tenant'
import useAutoSave, { AutoSaveBadge } from '../lib/useAutoSave'
import { toast } from '../lib/toast'

export default function ProjetoPageEditor({ projetoId, initialContent }) {
  const [docState, setDocState] = useState(initialContent ?? null)

  // Força o BlockNote no tema claro (mesma correção do TaskPageEditor) — inclusive
  // nos menus que abrem em portal, via MutationObserver enquanto o editor existe.
  useEffect(() => {
    const forcar = (root) => {
      if (!root?.querySelectorAll) return
      root.querySelectorAll('.bn-mantine').forEach((el) => {
        if (el.getAttribute('data-mantine-color-scheme') !== 'light') {
          el.setAttribute('data-mantine-color-scheme', 'light')
        }
      })
    }
    forcar(document)
    const obs = new MutationObserver((muts) => {
      for (const m of muts) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue
          if (n.matches?.('.bn-mantine')) n.setAttribute('data-mantine-color-scheme', 'light')
          forcar(n)
        }
      }
    })
    obs.observe(document.body, { childList: true, subtree: true })
    return () => obs.disconnect()
  }, [])

  // Upload de imagens/arquivos arrastados ou colados → bucket task-files, isolado
  // por empresa via tenantPath (mesma convenção dos outros editores de página).
  const uploadFile = useCallback(
    async (file) => {
      const ext = (file.name?.split('.').pop() || 'bin').toLowerCase()
      const path = tenantPath('projetos', projetoId, 'inline', `${Date.now()}.${ext}`)
      const { error } = await supabase.storage.from('task-files').upload(path, file, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      })
      if (error) {
        toast.error(`Falha ao subir arquivo: ${error.message}`)
        throw error
      }
      const { data } = await supabase.storage
        .from('task-files')
        .createSignedUrl(path, 60 * 60 * 24 * 365)
      return data?.signedUrl
    },
    [projetoId],
  )

  const editor = useCreateBlockNote({
    initialContent:
      Array.isArray(initialContent) && initialContent.length ? initialContent : undefined,
    uploadFile,
    dictionary: pt,
  })

  const { status } = useAutoSave(
    docState,
    async (value) => {
      if (!projetoId || !value) return
      const { error } = await supabase
        .from('projetos')
        .update({ pagina_json: value })
        .eq('id', projetoId)
      if (error) throw error
    },
    { debounce: 800, enabled: !!projetoId, deps: [projetoId] },
  )

  return (
    <div className="task-page-editor bg-[#FFFFFF] card p-0 overflow-hidden">
      <div className="pagina-topo flex items-center justify-between py-1.5">
        <span className="text-[11px] text-gray">Digite "/" para inserir blocos</span>
        <AutoSaveBadge status={status} />
      </div>
      <div className="min-h-[420px] pb-6">
        <BlockNoteView
          editor={editor}
          theme="light"
          onChange={() => setDocState(editor.document)}
        />
      </div>
    </div>
  )
}
