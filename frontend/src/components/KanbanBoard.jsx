import { useState } from 'react'
import TaskCard from './TaskCard.jsx'
import { IconPlus } from './Icons.jsx'
import { STATUS_TAREFA, agruparPorStatus } from '../lib/statusTarefa.js'
import KanbanScroller from './KanbanScroller.jsx'

// Colunas vêm de lib/statusTarefa — ver o porquê no cabeçalho daquele arquivo.
const COLUNAS = STATUS_TAREFA

// Kanban com drag-and-drop nativo HTML5
// Props: tasks[], onTaskClick(task), onTaskMove(task, novoStatus), onAddTask(status)
export default function KanbanBoard({ tasks, onTaskClick, onTaskMove, onAddTask }) {
  const [draggingId, setDraggingId] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)

  // agruparPorStatus normaliza: status desconhecido não some, cai no padrão.
  const porColuna = agruparPorStatus(tasks)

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
    // Uma fileira só, rolando na horizontal — como o quadro da aba Tarefas.
    // A grade de 4 colunas de antes quebrava a linha assim que passou de 4 status.
    <KanbanScroller className="pb-2">
      <div className="flex gap-4 min-w-max">
      {COLUNAS.map((col) => {
        const items = porColuna[col.key] ?? []
        const isTarget = dropTarget === col.key
        return (
          <div
            key={col.key}
            onDragOver={(e) => handleDragOver(e, col.key)}
            onDrop={(e) => handleDrop(e, col.key)}
            className={['card transition-all w-[280px] shrink-0 flex flex-col',
                        isTarget ? 'glass-azul' : ''].join(' ')}
          >
            {/* header */}
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: '#E3E9F3' }}>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full" style={{ background: col.cor }} />
                <span className="font-display font-bold text-[13px]" style={{ color: col.cor }}>{col.label}</span>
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
            <div className="p-3 space-y-2 min-h-[200px] flex-1">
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
    </KanbanScroller>
  )
}
