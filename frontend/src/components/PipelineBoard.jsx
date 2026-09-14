import { useState, useRef, useEffect } from 'react'
import LeadCard from './LeadCard.jsx'
import MenuContextoLead from './MenuContextoLead.jsx'
import { IconPlus } from './Icons.jsx'
import { chaveDoFunil } from '../lib/statusLead.js'

// Fallback hardcoded caso funis ainda não tenham carregado do banco
const COLUNAS_PADRAO = [
  { key: 'novo',       label: 'Novo',       cor: '#94A3B8' },
  { key: 'contato',    label: 'Contato',    cor: '#2222FF' },
  { key: 'proposta',   label: 'Proposta',   cor: '#8B5CF6' },
  { key: 'negociacao', label: 'Negociação', cor: '#E6B800' },
  { key: 'fechado',    label: 'Fechado',    cor: '#10B981' },
  { key: 'perdido',    label: 'Perdido',    cor: '#EF4444' },
]

// Converte funis do banco (que têm 'nome') para o formato interno do board
function colunasFromFunis(funis) {
  // A normalização mora em lib/statusLead.js: o LeadModal precisa gerar
  // exatamente a mesma chave, senão o status salvo não casa com nenhuma coluna.
  return funis.map(f => ({
    key: chaveDoFunil(f.nome),
    label: f.nome,
    cor: f.cor ?? '#94A3B8',
    id: f.id,
  }))
}

// Formata BRL compacto
function fmtBRLCompact(v) {
  const n = Number(v || 0)
  if (n >= 1_000_000) return `R$ ${(n / 1_000_000).toFixed(1).replace('.', ',')}M`
  if (n >= 1_000) return `R$ ${(n / 1_000).toFixed(0)}k`
  return `R$ ${n.toFixed(0)}`
}

// Kanban do pipeline de CRM
// Props:
//   leads[], dealsByLead (map leadId → deal),
//   onLeadClick(lead), onAddLead(status), onLeadMove(lead, novoStatus),
//   onCloseRequest(lead), onLostRequest(lead)
export default function PipelineBoard({
  leads,
  dealsByLead = {},
  colunas: colunasExternas,
  onLeadClick,
  onAddLead,
  onLeadMove,
  onCloseRequest,
  onPerdaRequest,
  onLixeira,
  pipelines = [],
  pipelineAtual,
  onMoverPipeline,
  onWhatsapp,
  pessoas = [],
  podeTrocarResponsavel = false,
  onResponsavel,
}) {
  const [draggingId, setDraggingId] = useState(null)
  const [dropTarget, setDropTarget] = useState(null)
  // Menu de contexto (botão direito no card): guarda o lead e onde clicou.
  const [menu, setMenu] = useState(null)

  // Barra de rolagem horizontal sincronizada no topo (ITEM-13)
  const topRef = useRef(null)
  const boardRef = useRef(null)
  const [scrollW, setScrollW] = useState(0)
  useEffect(() => {
    const el = boardRef.current
    if (!el) return
    const update = () => setScrollW(el.scrollWidth)
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [leads])
  const syncTop = (e) => { if (boardRef.current) boardRef.current.scrollLeft = e.target.scrollLeft }
  const syncBoard = (e) => { if (topRef.current) topRef.current.scrollLeft = e.target.scrollLeft }

  // Usa funis do banco se disponível, senão fallback hardcoded
  const COLUNAS = colunasExternas
    ? colunasFromFunis(colunasExternas)
    : COLUNAS_PADRAO

  const porColuna = COLUNAS.reduce((acc, c) => {
    // Match por status (hardcoded) OU por chave normalizada do nome do funil
    acc[c.key] = leads.filter((l) => l.status === c.key || l.status === c.label.toLowerCase())
    return acc
  }, {})

  function handleDragStart(e, lead) {
    setDraggingId(lead.id)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', lead.id)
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
    const lead = leads.find((l) => l.id === id)
    setDropTarget(null)
    setDraggingId(null)
    if (!lead || lead.status === colKey) return

    // Colunas terminais disparam automações, não apenas update
    if (colKey === 'fechado') {
      onCloseRequest?.(lead)
      return
    }
    // Perdido e Congelado exigem o formulário de diagnóstico (o move só acontece ao salvar)
    if (colKey === 'perdido' || colKey === 'congelado') {
      onPerdaRequest?.(lead, colKey)
      return
    }

    onLeadMove?.(lead, colKey)
  }

  return (
    <div>
      {/* Barra de rolagem no topo (sincronizada com o board) */}
      <div ref={topRef} onScroll={syncTop} className="overflow-x-auto" style={{ height: 14 }} aria-hidden="true">
        <div style={{ width: scrollW, height: 1 }} />
      </div>

      <div ref={boardRef} onScroll={syncBoard} className="overflow-x-auto pb-2">
      <div className="flex gap-4 min-w-max">
        {COLUNAS.map((col) => {
          const items = porColuna[col.key] ?? []
          const isTarget = dropTarget === col.key

          // Soma do valor dos deals da coluna (para abertas + fechadas)
          const valorColuna = items.reduce(
            (sum, l) => sum + Number(dealsByLead[l.id]?.valor || 0),
            0,
          )

          return (
            <div
              key={col.key}
              onDragOver={(e) => handleDragOver(e, col.key)}
              onDrop={(e) => handleDrop(e, col.key)}
              className={[
                'card transition-all w-[86vw] max-w-[300px] sm:w-[280px] shrink-0',
                isTarget ? 'glass-azul' : '',
              ].join(' ')}
            >
              {/* header */}
              <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: '#E3E9F3' }}>
                <div className="flex items-center gap-2 min-w-0">
                  <span className="h-2 w-2 rounded-full" style={{ background: col.cor ?? '#94A3B8' }} />
                  <span className="font-display font-bold text-[13px]">{col.label}</span>
                  <span className="label-uppercase">{items.length}</span>
                </div>
                <button
                  onClick={() => onAddLead?.(col.key)}
                  className="text-gray hover:text-white transition-colors p-2 -m-1 min-w-[40px] min-h-[40px] flex items-center justify-center"
                  title="Novo lead"
                >
                  <IconPlus width={16} height={16} />
                </button>
              </div>

              {/* valor total da coluna */}
              {valorColuna > 0 && (
                <div className="px-4 py-2 border-b text-[11px] text-gray flex items-center justify-between" style={{ borderColor: '#E3E9F3' }}>
                  <span className="label-uppercase">Valor</span>
                  <span className="text-green font-display font-bold">
                    {fmtBRLCompact(valorColuna)}
                  </span>
                </div>
              )}

              {/* cards */}
              <div className="p-3 space-y-2 min-h-[240px]">
                {items.length === 0 ? (
                  <div className="text-center text-[11px] text-gray py-8">Arraste aqui</div>
                ) : (
                  items.map((lead) => (
                    <LeadCard
                      onContextMenu={(e, l) => setMenu({ lead: l, x: e.clientX, y: e.clientY })}
                      key={lead.id}
                      lead={lead}
                      deal={dealsByLead[lead.id]}
                      dragging={draggingId === lead.id}
                      onClick={onLeadClick}
                      onDragStart={handleDragStart}
                      onDragEnd={handleDragEnd}
                      onLixeira={onLixeira}
                    />
                  ))
                )}
              </div>
            </div>
          )
        })}
      </div>
      </div>

      {menu && (
        <MenuContextoLead
          lead={menu.lead}
          x={menu.x}
          y={menu.y}
          pipelines={pipelines}
          pipelineAtual={pipelineAtual}
          pessoas={pessoas}
          podeTrocarResponsavel={podeTrocarResponsavel}
          onResponsavel={onResponsavel}
          onAbrir={onLeadClick}
          onWhatsapp={onWhatsapp}
          onMover={onMoverPipeline}
          onLixeira={onLixeira}
          onFechar={() => setMenu(null)}
        />
      )}
    </div>
  )
}
