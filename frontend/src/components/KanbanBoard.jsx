import { useState } from 'react'
import TaskCard from './TaskCard.jsx'
import { IconPlus } from './Icons.jsx'

// Configuração das 4 colunas do Kanban de tasks
const COLUNAS = [
  { key: 'backlog', label: 'Backlog', color: 'bg-white/20' },
  { key: 'fazendo', label: 'Fazendo', color: 'bg-blue' },
  { key: 'revisao', label: 'Revisão', color: 'bg-yellow' },
  { key: 'concluido', label: 'Concluído', color: 'bg-green' },
]

// Kanban com drag-and-drop nativo HTML5
// Props: tasks[], onTaskClick(task), onTaskMove(task, novoStatus), onAddTask(status)
export default function KanbanBoard({ tasks, onTaskClick, onTaskMove, onAddTask }) {
  const [draggingId, setDraggingId] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)

  const porColuna = COLUNAS.reduce((acc, c) => {
    acc[c.key] = tasks.filter((t) => t.status === c.key)
    return acc
  }, {})

  function handleDragStart(e, task) {
    setDraggingId(task.id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', task.id)
  }

  function handleDragEnd() {
    setDraggingId(null)
    setDropTarget(null)
  }

  function handleDragOver(e, colKey) {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    if (dropTarget !== colKey) setDropTarget(colKey)
  }

  function handleDrop(e, colKey) {
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain')
    const task = tasks.find((t) => t.id === id)
    setDropTarget(null)
    setDraggingId(null)
    if (!task || task.status === colKey) return
    onTaskMove?.(task, colKey)
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {COLUNAS.map((col) => {
        const items = porColuna[col.key] ?? []
        const isTarget = dropTarget === col.key
        return (
          <div
            key={col.key}
            onDragOver={(e) => handleDragOver(e, col.key)}
            onDrop={(e) => handleDrop(e, col.key)}
            className={[
              'rounded-card border transition-colors',
              isTarget
                ? 'border-blue bg-blue/5'
                : 'border-border bg-surface',
            ].join(' ')}
          >
            {/* header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${col.color}`} />
                <span className="font-display font-bold text-[13px]">{col.label}</span>
                <span className="label-uppercase">{items.length}</span>
              </div>
              <button
                onClick={() => onAddTask?.(col.key)}
                className="text-gray hover:text-white transition-colors"
                title="Adicionar task"
              >
                <IconPlus width={14} height={14} />
              </button>
            </div>

            {/* cards */}
            <div className="p-3 space-y-2 min-h-[200px]">
              {items.length === 0 ? (
                <div className="text-center text-[11px] text-gray py-6">
                  Arraste aqui
                </div>
              ) : (
                items.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    dragging={draggingId === task.id}
                    onClick={onTaskClick}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                  />
                ))
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
