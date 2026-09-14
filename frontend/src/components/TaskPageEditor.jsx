/**
 * TaskPageEditor.jsx — página da tarefa no estilo Notion (editor de blocos BlockNote).
 *
 * Escopo proposital: este é o ÚNICO componente do app que importa o BlockNote.
 * É carregado sob demanda (lazy) pela aba "Área de trabalho" da TaskDrawer, então o
 * pacote não pesa no resto do app (calendário, CRM, dashboard etc.).
 *
 * Persiste em task_workspace.pagina_json — coluna separada do documento_json (TipTap
 * legado), garantindo migração suave e zero conflito com o que já funciona.
 *
 * Props: taskId, initialContent (array de blocos do BlockNote ou null)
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

export default function TaskPageEditor({ taskId, initialContent }) {
  const [docState, setDocState] = useState(initialContent ?? null)

  // Força o BlockNote no tema CLARO. O prop theme="light" não está sendo honrado
  // neste ambiente (o navegador está em dark e o atributo data-mantine-color-scheme
  // sai como "dark"), então corrigimos no DOM — inclusive nos menus que abrem em
  // portal (fora do container) — via MutationObserver enquanto o editor existe.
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

  // Upload de imagens/arquivos arrastados ou colados na página → bucket task-files,
  // isolado por empresa via tenantPath (mesma convenção do editor legado).
  const uploadFile = useCallback(
    async (file) => {
      const ext = (file.name?.split('.').pop() || 'bin').toLowerCase()
      const path = tenantPath(taskId, 'inline', `${Date.now()}.${ext}`)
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
    [taskId],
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
      if (!taskId || !value) return
      const { error } = await supabase.from('task_workspace').upsert(
        { task_id: taskId, pagina_json: value, modo: 'pagina', updated_at: new Date().toISOString() },
        { onConflict: 'task_id' },
      )
      if (error) throw error
    },
    { debounce: 800, enabled: !!taskId, deps: [taskId] },
  )

  return (
    <div className="task-page-editor bg-[#FFFFFF]">
      <div className="pagina-topo flex items-center justify-between py-1.5">
        <span className="text-[11px] text-gray">Digite "/" para inserir blocos</span>
        <AutoSaveBadge status={status} />
      </div>
      <div className="min-h-[320px] pb-6">
        <BlockNoteView
          editor={editor}
          theme="light"
          onChange={() => setDocState(editor.document)}
        />
      </div>
    </div>
  )
}
