/**
 * TarefasKanban.jsx
 * Board Kanban das tarefas agrupadas por status.
 * Usa @hello-pangea/dnd para drag-and-drop entre colunas.
 */

import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd'
import { Link } from 'react-router-dom'
import { tipoTarefaConfig, prioridadeConfig, isAtrasada, RECORRENCIAS } from '../lib/tarefaTipos'

const COLUNAS = [
  { key: 'pendente',     label: 'Pendente',      cor: '#94A3B8', emoji: '⚪' },
  { key: 'em_andamento', label: 'Em andamento',  cor: '#2222FF', emoji: '🔵' },
  { key: 'bloqueado',    label: 'Bloqueado',     cor: '#EF4444', emoji: '🔴' },
  { key: 'concluido',    label: 'Concluído',     cor: '#10B981', emoji: '🟢' },
]

const initials = (nome) =>
  (nome ?? '?').split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase()

function fmtData(iso) {
  if (!iso) return null
  const d = new Date(`${iso}T00:00:00`)
  const hoje = new Date().toISOString().slice(0, 10)
  const diff = Math.round((new Date(iso) - new Date(hoje)) / 86400000)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Amanhã'
  if (diff === -1) return 'Ontem'
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

function KanbanCard({ tarefa, index, responsavelNome, projetoNome, leadNome, onToggle, onClick }) {
  const tipoCfg   = tipoTarefaConfig(tarefa.tipo)
  const prioCfg   = prioridadeConfig(tarefa.prioridade)
  const concluida = tarefa.status === 'concluido'
  const atrasada  = isAtrasada(tarefa.data_vencimento, tarefa.status)
  const recorrente = tarefa.recorrencia && tarefa.recorrencia !== 'nenhuma'

  return (
    <Draggable draggableId={tarefa.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          onClick={() => onClick?.(tarefa)}
          className={[
            'bg-surface border rounded-lg p-3 cursor-pointer transition-all select-none',
            snapshot.isDragging ? 'shadow-xl scale-[1.02] border-blue/60 z-50' : 'border-border hover:border-blue/40 hover:shadow-md',
            concluida ? 'opacity-60' : '',
          ].join(' ')}
        >
          {/* Topo: tipo + prioridade + recorrente */}
          <div className="flex items-center gap-1 flex-wrap mb-2">
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
              style={{ background: `${tipoCfg.cor}20`, color: tipoCfg.cor }}>
              {tipoCfg.emoji} {tipoCfg.label}
            </span>
            {tarefa.prioridade && tarefa.prioridade !== 'media' && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                style={{ background: `${prioCfg.cor}15`, color: prioCfg.cor }}>
                {prioCfg.emoji}
              </span>
            )}
            {recorrente && (
              <span className="text-[10px] text-gray bg-surface-2 px-1.5 py-0.5 rounded">🔁</span>
            )}
          </div>

          {/* Título */}
          <div className={[
            'text-[13px] font-semibold leading-snug mb-2',
            concluida ? 'line-through text-gray' : 'text-white',
          ].join(' ')}>
            {tarefa.titulo}
          </div>

          {/* Meta: data + hora + atrasada */}
          {tarefa.data_vencimento && (
            <div className={[
              'text-[11px] mb-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-medium',
              atrasada
                ? 'bg-red/15 text-red'
                : 'bg-surface-2 text-gray',
            ].join(' ')}>
              📅 {fmtData(tarefa.data_vencimento)}
              {tarefa.hora_vencimento && ` · ${tarefa.hora_vencimento.slice(0, 5)}`}
              {atrasada && ' · atrasada'}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between mt-2 pt-2 border-t border-border">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {projetoNome && (
                <Link
                  to={`/projetos/${tarefa.projeto_id}`}
                  onClick={e => e.stopPropagation()}
                  className="text-[10px] text-gray hover:text-blue truncate max-w-[120px]"
                >
                  📋 {projetoNome}
                </Link>
              )}
              {leadNome && (
                <span className="text-[10px] text-gray truncate max-w-[120px]">
                  🎯 {leadNome}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {responsavelNome && (
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-bold text-white"
                  style={{ background: tipoCfg.cor }}
                  title={responsavelNome}
                >
                  {initials(responsavelNome)}
                </div>
              )}
              {/* Checkbox inline */}
              <button
                onClick={e => { e.stopPropagation(); onToggle?.(tarefa) }}
                className={[
                  'w-5 h-5 rounded border-2 flex items-center justify-center transition-all',
                  concluida ? 'bg-[#10B981] border-[#10B981]' : 'border-border hover:border-[#10B981]',
                ].join(' ')}
                title={concluida ? 'Reabrir' : 'Concluir'}
              >
                {concluida && (
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </Draggable>
  )
}

export default function TarefasKanban({
  tarefas = [],
  profilesMap,
  projetosMap,
  leadsMap,
  onMoveStatus,
  onToggle,
  onClick,
  onNova,
}) {
  const porColuna = COLUNAS.reduce((acc, c) => {
    acc[c.key] = tarefas.filter(t => t.status === c.key)
    return acc
  }, {})

  function handleDragEnd(result) {
    if (!result.destination) return
    const { draggableId, destination } = result
    const novoStatus = destination.droppableId
    const tarefa = tarefas.find(t => t.id === draggableId)
    if (!tarefa || tarefa.status === novoStatus) return
    onMoveStatus?.(tarefa, novoStatus)
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="overflow-x-auto pb-2">
        <div className="flex gap-4 min-w-max">
          {COLUNAS.map(col => {
            const items = porColuna[col.key] ?? []
            return (
              <div key={col.key} className="w-[280px] shrink-0 flex flex-col">
                {/* Header da coluna */}
                <div className="flex items-center justify-between px-3 py-2 rounded-t-lg border border-border bg-surface">
                  <div className="flex items-center gap-2">
                    <span className="text-sm">{col.emoji}</span>
                    <span className="font-display font-bold text-[13px]" style={{ color: col.cor }}>
                      {col.label}
                    </span>
                    <span className="text-[11px] text-gray font-medium">({items.length})</span>
                  </div>
                  <button
                    onClick={() => onNova?.(col.key)}
                    className="text-gray hover:text-white text-lg leading-none transition-colors"
                    title="Nova tarefa nesta coluna"
                  >+</button>
                </div>

                {/* Drop zone */}
                <Droppable droppableId={col.key}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={[
                        'flex-1 border border-t-0 border-border rounded-b-lg p-2 space-y-2 min-h-[400px] transition-colors',
                        snapshot.isDraggingOver ? 'bg-blue/5 border-blue/40' : 'bg-surface/50',
                      ].join(' ')}
                    >
                      {items.length === 0 && !snapshot.isDraggingOver && (
                        <div className="text-center text-[11px] text-gray py-10 select-none">
                          Arraste aqui
                        </div>
                      )}
                      {items.map((t, index) => (
                        <KanbanCard
                          key={t.id}
                          tarefa={t}
                          index={index}
                          responsavelNome={profilesMap?.get(t.responsavel)}
                          projetoNome={projetosMap?.get(t.projeto_id)}
                          leadNome={leadsMap?.get(t.lead_id)}
                          onToggle={onToggle}
                          onClick={onClick}
                        />
                      ))}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            )
          })}
        </div>
      </div>
    </DragDropContext>
  )
}
