import { useState } from 'react'
import ConteudoCard from './ConteudoCard.jsx'
import { IconPlus } from './Icons.jsx'

// 4 colunas do pipeline de conteúdo
const COLUNAS = [
  { key: 'ideia', label: 'Ideia', dot: 'bg-gray/60' },
  { key: 'producao', label: 'Produção', dot: 'bg-yellow' },
  { key: 'revisao', label: 'Revisão', dot: 'bg-blue' },
  { key: 'publicado', label: 'Publicado', dot: 'bg-green' },
]

// Kanban de conteúdos
// Props: conteudos[], onConteudoClick(c), onAddConteudo(status), onConteudoMove(c, status)
export default function ConteudoBoard({
  conteudos,
  onConteudoClick,
  onAddConteudo,
  onConteudoMove,
}) {
  const [draggingId, setDraggingId] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)

  const porColuna = COLUNAS.reduce((acc, c) => {
    acc[c.key] = conteudos.filter((x) => (x.status || 'ideia') === c.key)
    return acc
  }, {})

  function handleDragStart(e, c) {
    setDraggingId(c.id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', c.id)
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
    const c = conteudos.find((x) => x.id === id)
    setDropTarget(null)
    setDraggingId(null)
    if (!c || c.status === colKey) return
    onConteudoMove?.(c, colKey)
  }

  return (
    <div className="overflow-x-auto pb-2">
      <div className="flex gap-4 min-w-max">
        {COLUNAS.map((col) => {
          const items = porColuna[col.key] ?? []
          const isTarget = dropTarget === col.key

          return (
            <div
              key={col.key}
              onDragOver={(e) => handleDragOver(e, col.key)}
              onDrop={(e) => handleDrop(e, col.key)}
              className={[
                'card transition-colors w-[280px] shrink-0',
                isTarget ? 'glass-azul' : '',
              ].join(' ')}
            >
              <div
                className="flex items-center justify-between px-4 py-3"
                style={{ borderBottom: '1px solid #E3E9F3' }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                  <span className="font-display font-bold text-[13px]">{col.label}</span>
                  <span className="label-uppercase">{items.length}</span>
                </div>
                <button
                  onClick={() => onAddConteudo?.(col.key)}
                  className="text-gray hover:text-white transition-colors"
                  title="Novo conteúdo"
                >
                  <IconPlus width={14} height={14} />
                </button>
              </div>

              <div className="p-3 space-y-2 min-h-[240px]">
                {items.length === 0 ? (
                  <div className="text-center text-[11px] text-gray py-8">Arraste aqui</div>
                ) : (
                  items.map((c) => (
                    <ConteudoCard
                      key={c.id}
                      conteudo={c}
                      dragging={draggingId === c.id}
                      onClick={onConteudoClick}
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
    </div>
  )
}
