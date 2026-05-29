import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import TaskFormDetalhes from './TaskFormDetalhes.jsx'
import DocumentoEditor from './DocumentoEditor.jsx'
import TaskAnexos from './TaskAnexos.jsx'
import TaskLinks from './TaskLinks.jsx'
import ComentarioThread from './ComentarioThread.jsx'
import { IconX } from './Icons.jsx'

// Drawer lateral para edição completa de task.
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
  const [aba, setAba] = useState('detalhes') // 'detalhes' | 'workspace' | 'comentarios'
  const [workspace, setWorkspace] = useState(null)
  const [modo, setModo] = useState('documento')
  const [loadingWs, setLoadingWs] = useState(false)

  const isEdit = Boolean(task?.id)
  const taskId = task?.id

  // Esc fecha o drawer
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // Reset de aba ao abrir
  useEffect(() => {
    if (open) setAba('detalhes')
  }, [open, task?.id])

  // Carrega workspace quando a aba for aberta e existir taskId
  useEffect(() => {
    if (!open || aba !== 'workspace' || !taskId) return
    ;(async () => {
      setLoadingWs(true)
      const { data, error } = await supabase
        .from('task_workspace')
        .select('*')
        .eq('task_id', taskId)
        .maybeSingle()
      setLoadingWs(false)
      if (!error && data) {
        setWorkspace(data)
        setModo(data.modo ?? 'documento')
      } else {
        setWorkspace(null)
        setModo('documento')
      }
    })()
  }, [open, aba, taskId])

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

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      {/* Backdrop */}
      <div className="flex-1 bg-black/60 backdrop-blur-sm" />
      {/* Drawer */}
      <aside
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[760px] bg-surface border-l border-border h-full flex flex-col shadow-2xl animate-[slideIn_0.2s_ease-out]"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display font-bold text-[15px] truncate">
              {isEdit ? task.titulo || 'Editar task' : 'Nova task'}
            </h3>
            {isEdit && (
              <div className="label-uppercase mt-0.5">
                {task.status} · {task.prioridade}
              </div>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-gray hover:text-white p-1.5 rounded hover:bg-surface-2"
            aria-label="Fechar"
          >
            <IconX width={18} height={18} />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 border-b border-border flex gap-1">
          <TabBtn label="Detalhes" active={aba === 'detalhes'} onClick={() => setAba('detalhes')} />
          <TabBtn
            label="Área de trabalho"
            active={aba === 'workspace'}
            onClick={() => setAba('workspace')}
            disabled={!isEdit}
            title={!isEdit ? 'Salve a task primeiro' : undefined}
          />
          <TabBtn
            label="💬 Comentários"
            active={aba === 'comentarios'}
            onClick={() => setAba('comentarios')}
            disabled={!isEdit}
            title={!isEdit ? 'Salve a task primeiro' : undefined}
          />
        </div>

        {/* Conteúdo */}
        <div className="flex-1 overflow-hidden flex flex-col">
          {aba === 'detalhes' ? (
            <div className="p-5 overflow-y-auto">
              <TaskFormDetalhes
                task={task}
                projetoId={projetoId}
                sprints={sprints}
                initialStatus={initialStatus}
                onSaved={(t) => {
                  onSaved?.(t)
                }}
                onDeleted={(t) => {
                  onSaved?.(t)
                  onClose?.()
                }}
                onRequestClose={onClose}
              />
            </div>
          ) : aba === 'comentarios' ? (
            <div className="p-5 overflow-y-auto flex-1">
              <ComentarioThread entidadeTipo="task" entidadeId={taskId} />
            </div>
          ) : (
            <WorkspaceArea
              taskId={taskId}
              workspace={workspace}
              modo={modo}
              onChangeModo={trocarModo}
              loading={loadingWs}
            />
          )}
        </div>

        {/* slideIn definido globalmente em index.css */}
      </aside>
    </div>
  )
}

function TabBtn({ label, active, onClick, disabled, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={[
        'px-4 py-2 text-[13px] font-medium border-b-2 transition-colors -mb-px',
        disabled
          ? 'text-gray/40 cursor-not-allowed border-transparent'
          : active
          ? 'text-white border-blue'
          : 'text-gray border-transparent hover:text-white',
      ].join(' ')}
    >
      {label}
    </button>
  )
}

function WorkspaceArea({ taskId, workspace, modo, onChangeModo, loading }) {
  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      {/* Toolbar de modos */}
      <div className="px-5 py-2 border-b border-border flex items-center gap-1 bg-surface-2/40">
        {[
          { v: 'documento', l: 'Documento' },
          { v: 'mapa_mental', l: 'Mapa mental' },
          { v: 'checklist', l: 'Checklist' },
        ].map((m) => (
          <button
            key={m.v}
            onClick={() => onChangeModo(m.v)}
            className={[
              'text-[12px] px-3 py-1.5 rounded border transition-colors',
              modo === m.v
                ? 'bg-blue text-white border-blue'
                : 'bg-surface border-border text-gray hover:text-white',
            ].join(' ')}
          >
            {m.l}
          </button>
        ))}
      </div>

      {/* Área principal */}
      <div className="flex-1 overflow-hidden">
        {loading ? (
          <div className="p-5 text-sm text-gray">Carregando área de trabalho…</div>
        ) : modo === 'documento' ? (
          <DocumentoEditor taskId={taskId} initialContent={workspace?.documento_json ?? null} />
        ) : modo === 'mapa_mental' ? (
          <div className="p-5 text-sm text-gray">
            Mapa mental em breve — o esqueleto já está no plano.
          </div>
        ) : (
          <div className="p-5 text-sm text-gray">
            Checklist em breve — o esqueleto já está no plano.
          </div>
        )}
      </div>

      {/* Rodapé: anexos + links */}
      <div className="border-t border-border grid grid-cols-2 gap-4 p-4 bg-surface-2/40 max-h-[220px] overflow-y-auto">
        <TaskAnexos taskId={taskId} />
        <TaskLinks taskId={taskId} />
      </div>
    </div>
  )
}
