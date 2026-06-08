import { useEffect, useMemo, useState, useCallback } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { supabase } from '../lib/supabase'
import { tenantPath } from '../lib/tenant'
import useAutoSave, { AutoSaveBadge } from '../lib/useAutoSave'
import { toast } from '../lib/toast'

// Editor TipTap persistindo em task_workspace.documento_json
// Props: taskId, initialContent (JSON ou null)
export default function DocumentoEditor({ taskId, initialContent }) {
  const [docJson, setDocJson] = useState(initialContent ?? null)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Image,
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: initialContent ?? '<p></p>',
    editorProps: {
      attributes: {
        class:
          'prose prose-invert max-w-none min-h-[300px] px-4 py-3 focus:outline-none text-[14px] leading-relaxed',
      },
      handlePaste: (view, event) => {
        const items = event.clipboardData?.items
        if (!items) return false
        for (const item of items) {
          if (item.type.startsWith('image/')) {
            const file = item.getAsFile()
            if (file) {
              event.preventDefault()
              uploadAndInsert(file)
              return true
            }
          }
        }
        return false
      },
    },
    onUpdate({ editor }) {
      setDocJson(editor.getJSON())
    },
  })

  const uploadAndInsert = useCallback(
    async (file) => {
      if (!taskId || !editor) return
      const ext = (file.name?.split('.').pop() || 'png').toLowerCase()
      const path = tenantPath(taskId, 'inline', `${Date.now()}.${ext}`)
      const { error } = await supabase.storage.from('task-files').upload(path, file, {
        contentType: file.type || 'image/png',
        upsert: false,
      })
      if (error) {
        console.error(error)
        toast.error(`Falha ao subir imagem: ${error.message}`)
        return
      }
      const { data: urlData } = await supabase.storage
        .from('task-files')
        .createSignedUrl(path, 60 * 60 * 24 * 365)
      if (urlData?.signedUrl) {
        editor.chain().focus().setImage({ src: urlData.signedUrl }).run()
      }
    },
    [taskId, editor],
  )

  const { status } = useAutoSave(
    docJson,
    async (value) => {
      if (!taskId) return
      const { error } = await supabase.from('task_workspace').upsert(
        { task_id: taskId, documento_json: value, updated_at: new Date().toISOString() },
        { onConflict: 'task_id' },
      )
      if (error) throw error
    },
    { debounce: 800, enabled: !!taskId, deps: [taskId] },
  )

  if (!editor) return <div className="text-sm text-gray p-4">Carregando editor…</div>

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-2 px-2 py-2 border-b border-border bg-surface-2">
        <MenuBar editor={editor} onUploadFile={uploadAndInsert} />
        <AutoSaveBadge status={status} className="pr-2" />
      </div>
      <div className="flex-1 overflow-y-auto">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}

function MenuBar({ editor, onUploadFile }) {
  if (!editor) return null
  const btn = (active, onClick, label, title) => (
    <button
      type="button"
      title={title ?? label}
      onClick={onClick}
      className={[
        'text-[12px] px-2 py-1 rounded border transition-colors',
        active
          ? 'bg-blue text-white border-blue'
          : 'bg-surface border-border text-gray hover:text-white',
      ].join(' ')}
    >
      {label}
    </button>
  )

  const handleUploadClick = () => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.onchange = (e) => {
      const file = e.target.files?.[0]
      if (file) onUploadFile(file)
    }
    input.click()
  }

  return (
    <div className="flex flex-wrap items-center gap-1">
      {btn(editor.isActive('heading', { level: 1 }), () => editor.chain().focus().toggleHeading({ level: 1 }).run(), 'H1')}
      {btn(editor.isActive('heading', { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), 'H2')}
      {btn(editor.isActive('heading', { level: 3 }), () => editor.chain().focus().toggleHeading({ level: 3 }).run(), 'H3')}
      <span className="w-px h-4 bg-border mx-1" />
      {btn(editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), 'B', 'Negrito')}
      {btn(editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), 'I', 'Itálico')}
      {btn(editor.isActive('strike'), () => editor.chain().focus().toggleStrike().run(), 'S', 'Tachado')}
      {btn(editor.isActive('code'), () => editor.chain().focus().toggleCode().run(), '<>', 'Código inline')}
      <span className="w-px h-4 bg-border mx-1" />
      {btn(editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run(), '• Lista')}
      {btn(editor.isActive('orderedList'), () => editor.chain().focus().toggleOrderedList().run(), '1. Lista')}
      {btn(editor.isActive('taskList'), () => editor.chain().focus().toggleTaskList().run(), '☐ Checklist')}
      <span className="w-px h-4 bg-border mx-1" />
      {btn(editor.isActive('blockquote'), () => editor.chain().focus().toggleBlockquote().run(), '❝ Cita')}
      {btn(editor.isActive('codeBlock'), () => editor.chain().focus().toggleCodeBlock().run(), '{}', 'Bloco de código')}
      {btn(false, () => editor.chain().focus().setHorizontalRule().run(), '—', 'Divisor')}
      <span className="w-px h-4 bg-border mx-1" />
      {btn(false, handleUploadClick, '🖼', 'Inserir imagem')}
    </div>
  )
}
