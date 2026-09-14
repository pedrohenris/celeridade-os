import { useEffect, useState, lazy, Suspense } from 'react'
import { supabase } from '../lib/supabase'
import TaskPropriedades from './TaskPropriedades.jsx'
import DocumentoEditor from './DocumentoEditor.jsx'
import TaskAnexos from './TaskAnexos.jsx'
import TaskLinks from './TaskLinks.jsx'
import ComentarioThread from './ComentarioThread.jsx'
import { IconX } from './Icons.jsx'

// Editor de blocos (BlockNote) carregado sob demanda — mantém o pacote fora do
// bundle principal; só baixa quando a página da tarefa é aberta.
const TaskPageEditor = lazy(() => import('./TaskPageEditor.jsx'))

// Drawer lateral da tarefa, em PÁGINA ÚNICA estilo Notion:
// título + propriedades (autosave) → corpo (editor de blocos) → anexos/links → comentários.
// Props: open, onClose, onSaved, task, projetoId, sprints[], initialStatus
export default function TaskDrawer({
  open,
  onClose,
  onSaved,
  task,
  projetoId,
  sprints = [],
  initialStatus,
}) {
  const [currentTask, setCurrentTask] = useState(task)
  const [workspace, setWorkspace] = useState(null)
  const [modo, setModo] = useState('pagina')
  const [loadingWs, setLoadingWs] = useState(false)
  const [expanded, setExpanded] = useState(false)

  const taskId = currentTask?.id
  const isEdit = Boolean(taskId)

  // Sincroniza a tarefa local ao abrir/trocar de tarefa.
  useEffect(() => {
    setCurrentTask(task)
  }, [task, open])

  // Esc fecha o drawer
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Carrega a área de trabalho quando há tarefa (não recarrega a cada autosave de propriedade).
  useEffect(() => {
    if (!open || !taskId) {
      setWorkspace(null)
      return
    }
    let cancel = false
    ;(async () => {
      setLoadingWs(true)
      const { data, error } = await supabase
        .from('task_workspace')
        .select('*')
        .eq('task_id', taskId)
        .maybeSingle()
      if (cancel) return
      setLoadingWs(false)
      if (!error && data) {
        setWorkspace(data)
        // Só usa o editor legado (Documento/TipTap) se houver conteúdo legado de fato.
        // Linhas antigas nasceram com modo='documento' por default e ficavam em branco.
        setModo(data.modo === 'documento' && data.documento_json ? 'documento' : 'pagina')
      } else {
        setWorkspace(null)
        setModo('pagina')
      }
    })()
    return () => {
      cancel = true
    }
  }, [open, taskId])

  async function trocarModo(novoModo) {
    setModo(novoModo)
    if (!taskId) return
    await supabase
      .from('task_workspace')
      .upsert(
        { task_id: taskId, modo: novoModo, updated_at: new Date().toISOString() },
        { onConflict: 'task_id' },
      )
  }

  function handleSaved(t) {
    if (t?._deleted) {
      onSaved?.(t)
      onClose?.()
      return
    }
    setCurrentTask(t)
    onSaved?.(t)
  }

  if (!open) return null

  const temLegado = !!workspace?.documento_json
  const modos = [
    { v: 'pagina', l: 'Página' },
    ...(temLegado ? [{ v: 'documento', l: 'Documento (antigo)' }] : []),
  ]

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      {/* Backdrop — quando expandido, fica leve e estreito p/ manter a barra lateral visível */}
      <div className={`flex-1 ${expanded ? 'bg-[#141B2E]/20' : 'bg-[#141B2E]/60 backdrop-blur-sm'}`} />
      {/* Drawer */}
      <aside
        onClick={(e) => e.stopPropagation()}
        className={[
          'glass-strong rounded-none h-full flex flex-col shadow-2xl animate-[slideIn_0.2s_ease-out] transition-[width] duration-200',
          expanded ? 'w-[calc(100vw-250px)] max-w-none' : 'w-full max-w-[820px]',
        ].join(' ')}
        style={{ '--trilho': expanded ? '1600px' : '100%' }}
      >
        {/* Top bar minimal */}
        <div className="px-5 py-3 border-b flex items-center justify-between gap-3 shrink-0" style={{ borderColor: '#E3E9F3' }}>
          <span className="label-uppercase">{isEdit ? 'Tarefa' : 'Nova tarefa'}</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setExpanded((v) => !v)}
              className="text-gray hover:text-text-primary p-1.5 rounded hover:bg-surface-2"
              aria-label={expanded ? 'Recolher' : 'Expandir'}
              title={expanded ? 'Recolher' : 'Expandir para a janela'}
            >
              {expanded ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 9L4 4M9 9V5M9 9H5M15 9l5-5M15 9V5M15 9h4M9 15l-5 5M9 15v4M9 15H5M15 15l5 5M15 15v4M15 15h4" /></svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6M21 3l-7 7M9 21H3v-6M3 21l7-7" /></svg>
              )}
            </button>
            <button
              onClick={onClose}
              className="text-gray hover:text-text-primary p-1.5 rounded hover:bg-surface-2"
              aria-label="Fechar"
            >
              <IconX width={18} height={18} />
            </button>
          </div>
        </div>

        {/* Página única, rolável */}
        <div className="flex-1 overflow-y-auto">
          {/* Propriedades */}
          <div className="px-6 pt-6 pb-2 trilho-pagina">
            <TaskPropriedades
              task={currentTask}
              projetoId={projetoId}
              sprints={sprints}
              initialStatus={initialStatus}
              onSaved={handleSaved}
              onDeleted={handleSaved}
            />
          </div>

          {isEdit ? (
            <>
              {/* Corpo (editor). O seletor de modo só aparece quando há documento legado. */}
              <div className="border-t mt-2" style={{ borderColor: '#E3E9F3' }}>
                {modos.length > 1 && (
                  <div className="px-6 pt-3 trilho-pagina flex items-center gap-1">
                    {modos.map((m) => (
                      <button
                        key={m.v}
                        onClick={() => trocarModo(m.v)}
                        className={[
                          'text-[12px] px-3 py-1.5 rounded-pill transition-colors',
                          modo === m.v
                            ? 'bg-blue text-white'
                            : 'glass-chip text-gray hover:text-text-primary',
                        ].join(' ')}
                      >
                        {m.l}
                      </button>
                    ))}
                  </div>
                )}

                {loadingWs ? (
                  <div className="p-6 text-sm text-gray trilho-pagina">Carregando…</div>
                ) : modo === 'documento' ? (
                  <div className="trilho-pagina py-2">
                    <DocumentoEditor
                      taskId={taskId}
                      initialContent={workspace?.documento_json ?? null}
                    />
                  </div>
                ) : (
                  <Suspense
                    fallback={
                      <div className="p-6 text-sm text-gray trilho-pagina">
                        Carregando editor…
                      </div>
                    }
                  >
                    <div className="trilho-pagina">
                      <TaskPageEditor
                        key={taskId}
                        taskId={taskId}
                        initialContent={workspace?.pagina_json ?? null}
                      />
                    </div>
                  </Suspense>
                )}
              </div>

              {/* Anexos + Links */}
              <div className="border-t px-6 py-4 trilho-pagina grid grid-cols-2 gap-4" style={{ borderColor: '#E3E9F3' }}>
                <TaskAnexos taskId={taskId} />
                <TaskLinks taskId={taskId} />
              </div>

              {/* Comentários */}
              <div className="border-t px-6 py-4 trilho-pagina" style={{ borderColor: '#E3E9F3' }}>
                <h4 className="label-uppercase mb-3">Comentários</h4>
                <ComentarioThread entidadeTipo="task" entidadeId={taskId} />
              </div>
            </>
          ) : (
            <div className="px-6 pb-8 trilho-pagina text-[13px] text-gray">
              Crie a tarefa para abrir a página de trabalho (corpo, anexos e comentários).
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
