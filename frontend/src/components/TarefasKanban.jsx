/**
 * TarefasKanban.jsx
 * Board Kanban das tarefas agrupadas por status.
 * Usa @hello-pangea/dnd para drag-and-drop entre colunas.
 */

import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd'
import { Link } from 'react-router-dom'
import { tipoTarefaConfig, prioridadeConfig, isAtrasada, RECORRENCIAS } from '../lib/tarefaTipos'
import { IcCalendar, IcClipboard } from './ui/UiIcons.jsx'
import KanbanScroller from './KanbanScroller.jsx'
import ParticipantesEditor from './ParticipantesEditor.jsx'
import { STATUS_TAREFA, agruparPorStatus, normalizarStatus } from '../lib/statusTarefa.js'
import { hojeISO } from '../lib/datas'

// Colunas vêm de lib/statusTarefa — ver o porquê no cabeçalho daquele arquivo.
const COLUNAS = STATUS_TAREFA
const Dot = ({ cor, size = 9 }) => (
  <span className="rounded-full inline-block shrink-0" style={{ width: size, height: size, background: cor }} />
)
const IcRepeat = ({ width = 11, height = 11 }) => (
  <svg width={width} height={height} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="17 1 21 5 17 9" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><polyline points="7 23 3 19 7 15" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></svg>
)
const IcTarget = ({ width = 11, height = 11 }) => (
  <svg width={width} height={height} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /></svg>
)

function fmtData(iso) {
  if (!iso) return null
  const d = new Date(`${iso}T00:00:00`)
  const hoje = hojeISO()
  const diff = Math.round((new Date(iso) - new Date(hoje)) / 86400000)
  if (diff === 0) return 'Hoje'
  if (diff === 1) return 'Amanhã'
  if (diff === -1) return 'Ontem'
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

function KanbanCard({ tarefa, index, participantes, todosProfiles, onParticipantesChange, projetoNome, leadNome, onToggle, onClick }) {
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
            'lead-glass rounded-lg p-3 cursor-pointer transition-all select-none',
            snapshot.isDragging ? 'shadow-xl scale-[1.02] z-50' : '',
            atrasada && !concluida ? 'glass-vermelho' : '',
            concluida ? 'opacity-60 glass-verde' : '',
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
              <span className="text-[10px] text-gray glass-chip px-1.5 py-0.5 rounded-pill inline-flex items-center" title="Recorrente"><IcRepeat width={11} height={11} /></span>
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
              <IcCalendar width={12} height={12} /> {fmtData(tarefa.data_vencimento)}
              {tarefa.hora_vencimento && ` · ${tarefa.hora_vencimento.slice(0, 5)}`}
              {atrasada && ' · atrasada'}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between mt-2 pt-2 border-t" style={{ borderColor: '#E3E9F3' }}>
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {projetoNome && (
                <Link
                  to={`/projetos/${tarefa.projeto_id}`}
                  onClick={e => e.stopPropagation()}
                  className="text-[10px] text-gray hover:text-blue truncate max-w-[120px] inline-flex items-center gap-1"
                >
                  <IcClipboard width={11} height={11} /> {projetoNome}
                </Link>
              )}
              {leadNome && (
                <span className="text-[10px] text-gray truncate max-w-[120px] inline-flex items-center gap-1">
                  <IcTarget width={11} height={11} /> {leadNome}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <ParticipantesEditor
                tarefaId={tarefa.id}
                participantes={participantes}
                todosProfiles={todosProfiles}
                onChange={(novos) => onParticipantesChange?.(tarefa.id, novos)}
                size="xs"
              />
              {/* Checkbox inline */}
              <button
                onClick={e => { e.stopPropagation(); onToggle?.(tarefa) }}
                className={[
                  'w-5 h-5 rounded border-2 flex items-center justify-center transition-all',
                  concluida ? 'bg-[#0FA968] border-[#0FA968]' : 'border-white/30 hover:border-[#0FA968]',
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
  participantesMap,
  todosProfiles,
  onParticipantesChange,
  onMoveStatus,
  onToggle,
  onClick,
  onNova,
}) {
  // agruparPorStatus normaliza: status desconhecido não some, cai no padrão.
  const porColuna = agruparPorStatus(tarefas)

  function handleDragEnd(result) {
    if (!result.destination) return
    const { draggableId, destination } = result
    const novoStatus = destination.droppableId
    const tarefa = tarefas.find(t => t.id === draggableId)
    if (!tarefa || normalizarStatus(tarefa.status) === novoStatus) return
    onMoveStatus?.(tarefa, novoStatus)
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <KanbanScroller className="pb-2">
        <div className="flex gap-4 min-w-max">
          {COLUNAS.map(col => {
            const items = porColuna[col.key] ?? []
            return (
              <div key={col.key} className="w-[280px] shrink-0 flex flex-col">
                {/* Header da coluna */}
                <div className="card rounded-b-none border-b-0 flex items-center justify-between px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Dot cor={col.cor} />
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
                        'card rounded-t-none flex-1 p-2 space-y-2 min-h-[400px] transition-colors',
                        snapshot.isDraggingOver ? 'glass-azul' : '',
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
                          participantes={participantesMap?.get(t.id) ?? []}
                          todosProfiles={todosProfiles}
                          onParticipantesChange={onParticipantesChange}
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
      </KanbanScroller>
    </DragDropContext>
  )
}
