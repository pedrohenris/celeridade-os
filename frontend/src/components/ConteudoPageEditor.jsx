/**
 * ConteudoPageEditor.jsx — editor de bloco (BlockNote) do CONTEÚDO/POST.
 * Espelho do TaskPageEditor, mas persiste em conteudo_workspace.pagina_json.
 *
 * É o "Criar Post" no formato da aba Tarefas, já PRÉ-CONFIGURADO com um template
 * (Roteiro / Copy / Legenda / Hashtags / CTA) quando a página está vazia.
 *
 * Props: conteudoId, initialContent (array de blocos BlockNote ou null), template (array de blocos)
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

export default function ConteudoPageEditor({ conteudoId, initialContent, template }) {
  const seed = Array.isArray(initialContent) && initialContent.length
    ? initialContent
    : (Array.isArray(template) && template.length ? template : null)

  const [docState, setDocState] = useState(seed)

  // Força o BlockNote no tema CLARO (mesma correção do TaskPageEditor).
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

  // Upload de mídia arrastada/colada → bucket conteudo-midias, isolado por empresa.
  const uploadFile = useCallback(
    async (file) => {
      const ext = (file.name?.split('.').pop() || 'bin').toLowerCase()
      const path = tenantPath('conteudos', conteudoId, 'inline', `${Date.now()}.${ext}`)
      const { error } = await supabase.storage.from('conteudo-midias').upload(path, file, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      })
      if (error) {
        toast.error(`Falha ao subir arquivo: ${error.message}`)
        throw error
      }
      const { data } = supabase.storage.from('conteudo-midias').getPublicUrl(path)
      return data?.publicUrl
    },
    [conteudoId],
  )

  const editor = useCreateBlockNote({
    initialContent: seed ?? undefined,
    uploadFile,
    dictionary: pt,
  })

  const { status } = useAutoSave(
    docState,
    async (value) => {
      if (!conteudoId || !value) return
      const { error } = await supabase.from('conteudo_workspace').upsert(
        { conteudo_id: conteudoId, pagina_json: value, modo: 'pagina', updated_at: new Date().toISOString() },
        { onConflict: 'conteudo_id' },
      )
      if (error) throw error
    },
    { debounce: 800, enabled: !!conteudoId, deps: [conteudoId] },
  )

  return (
    <div className="task-page-editor bg-[#FFFFFF]">
      <div className="pagina-topo flex items-center justify-between py-1.5">
        <span className="text-[11px] text-gray">Digite "/" para inserir blocos · mídia é só arrastar</span>
        <AutoSaveBadge status={status} />
      </div>
      <div className="min-h-[360px] pb-6">
        <BlockNoteView
          editor={editor}
          theme="light"
          onChange={() => setDocState(editor.document)}
        />
      </div>
    </div>
  )
}
