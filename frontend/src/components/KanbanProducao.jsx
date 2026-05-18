import { useEffect, useState } from 'react'
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd'
import { supabase } from '../lib/supabase'
import CanalIcon from './CanalIcon.jsx'
import { IconPlus } from './Icons.jsx'

const COLUNAS = [
  { id: 'ideia',    label: 'Ideia',       cls: 'text-gray'       },
  { id: 'roteiro',  label: 'Roteiro',     cls: 'text-blue-light' },
  { id: 'producao', label: 'Produção',    cls: 'text-yellow'     },
  { id: 'revisao',  label: 'Revisão',     cls: 'text-orange-400' },
  { id: 'agendado', label: 'Agendado',    cls: 'text-purple-400' },
  { id: 'postado',  label: 'Postado',     cls: 'text-green'      },
]

const TIPO_CLS = {
  post:      'bg-blue/15 text-blue-light',
  video:     'bg-red/15 text-red',
  carrossel: 'bg-yellow/15 text-yellow',
  reel:      'bg-green/15 text-green',
  artigo:    'bg-white/10 text-gray',
}

const fmtData = (iso) => {
  if (!iso) return null
  const d = new Date(iso)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

export default function KanbanProducao({ onCardClick, onNovoClick, onDuplicate, refreshKey }) {
  const [conteudos, setConteudos] = useState([])
  const [loading, setLoading]     = useState(true)

  useEffect(() => { load() }, [refreshKey])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('conteudos')
      .select('id, titulo, tipo, canal, pilar, status, data_publicacao')
      .order('created_at', { ascending: false })
    setLoading(false)
    setConteudos(data ?? [])
  }

  // group by status
  const byStatus = {}
  COLUNAS.forEach(c => { byStatus[c.id] = [] })
  conteudos.forEach(c => {
    const col = byStatus[c.status]
    if (col) col.push(c)
  })

  async function onDragEnd(result) {
    const { source, destination, draggableId } = result
    if (!destination) return
    if (destination.droppableId === source.droppableId && destination.index === source.index) return

    const newStatus = destination.droppableId

    // optimistic update
    setConteudos(prev =>
      prev.map(c => c.id === draggableId ? { ...c, status: newStatus } : c)
    )

    await supabase.from('conteudos').update({ status: newStatus }).eq('id', draggableId)
  }

  if (loading) return (
    <div className="grid grid-cols-6 gap-3">
      {COLUNAS.map(c => (
        <div key={c.id} className="card h-64 animate-pulse" />
      ))}
    </div>
  )

  return (
    <DragDropContext onDragEnd={onDragEnd}>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        {COLUNAS.map(col => {
          const cards = byStatus[col.id] ?? []
          return (
            <div key={col.id} className="flex flex-col gap-2 min-w-0">
              {/* Header */}
              <div className="flex items-center justify-between px-1">
                <span className={`text-[11px] font-display font-bold uppercase tracking-wider ${col.cls}`}>
                  {col.label}
                </span>
                <span className="text-[10px] text-gray bg-surface-2 border border-border rounded-full px-1.5 py-0.5">
                  {cards.length}
                </span>
              </div>

              {/* Drop zone */}
              <Droppable droppableId={col.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={[
                      'flex flex-col gap-2 min-h-[120px] rounded-card p-1.5 border transition-colors',
                      snapshot.isDraggingOver
                        ? 'border-blue/40 bg-blue/5'
                        : 'border-transparent bg-surface-2/30',
                    ].join(' ')}
                  >
                    {cards.map((card, index) => (
                      <Draggable key={card.id} draggableId={card.id} index={index}>
                        {(prov, snap) => (
                          <div
                            ref={prov.innerRef}
                            {...prov.draggableProps}
                            {...prov.dragHandleProps}
                            onClick={() => onCardClick?.(card)}
                            className={[
                              'group relative bg-surface-2 border border-border rounded-card p-2.5 cursor-pointer',
                              'hover:border-blue/40 transition-all select-none',
                              snap.isDragging ? 'shadow-card opacity-90 rotate-1' : '',
                            ].join(' ')}
                          >
                            {/* botão duplicar */}
                            <button
                              onClick={(e) => { e.stopPropagation(); onDuplicate?.(card) }}
                              title="Duplicar"
                              className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity h-5 w-5 rounded flex items-center justify-center bg-surface border border-border text-gray hover:text-white hover:bg-blue/20 hover:border-blue/40"
                            >
                              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <rect x="9" y="9" width="13" height="13" rx="2" />
                                <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                              </svg>
                            </button>

                            {/* tipo badge */}
                            {card.tipo && (
                              <span className={`badge text-[10px] capitalize mb-1.5 ${TIPO_CLS[card.tipo] ?? 'bg-white/10 text-gray'}`}>
                                {card.tipo}
                              </span>
                            )}

                            {/* título */}
                            <p className="text-[12px] font-medium leading-snug line-clamp-2 mb-2 pr-5">
                              {card.titulo}
                            </p>

                            {/* rodapé: canal + data */}
                            <div className="flex items-center justify-between gap-1">
                              {card.canal ? (
                                <CanalIcon canal={card.canal} size={14} />
                              ) : <span />}
                              {card.data_publicacao && (
                                <span className="text-[10px] text-gray">{fmtData(card.data_publicacao)}</span>
                              )}
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}

                    {/* Botão nova ideia na col "ideia" */}
                    {col.id === 'ideia' && (
                      <button
                        onClick={() => onNovoClick?.()}
                        className="flex items-center gap-1 text-[11px] text-gray hover:text-white transition-colors p-1 rounded"
                      >
                        <IconPlus width={12} height={12} /> Novo
                      </button>
                    )}
                  </div>
                )}
              </Droppable>
            </div>
          )
        })}
      </div>
    </DragDropContext>
  )
}
