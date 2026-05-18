// Card de lead no pipeline — drag-and-drop HTML5
// Props: lead, deal (opcional), onClick, onDragStart, onDragEnd, dragging

const temperaturaStyle = {
  frio: 'bg-blue/15 text-blue-light border-blue/30',
  morno: 'bg-yellow/15 text-yellow border-yellow/30',
  quente: 'bg-red/15 text-red border-red/30',
}

const tempLabel = { frio: 'Frio', morno: 'Morno', quente: 'Quente' }

const produtoColor = {
  SHIFT: 'bg-blue/15 text-blue-light',
  IGNITE: 'bg-yellow/15 text-yellow',
  OS: 'bg-green/15 text-green',
  EDU: 'bg-white/10 text-gray',
}

// Formata moeda BRL compacto (R$ 25k, R$ 1,2M…)
function fmtBRLCompact(v) {
  const n = Number(v || 0)
  if (n >= 1_000_000) return `R$ ${(n / 1_000_000).toFixed(1).replace('.', ',')}M`
  if (n >= 1_000) return `R$ ${(n / 1_000).toFixed(0)}k`
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n)
}

export default function LeadCard({ lead, deal, onClick, onDragStart, onDragEnd, dragging }) {
  return (
    <div
      draggable
      onDragStart={(e) => onDragStart?.(e, lead)}
      onDragEnd={onDragEnd}
      onClick={() => onClick?.(lead)}
      className={[
        'group cursor-pointer select-none',
        'bg-surface-2 border border-border rounded-card p-3',
        'hover:-translate-y-0.5 hover:border-blue/40 hover:shadow-card transition-all',
        dragging ? 'opacity-40' : '',
      ].join(' ')}
    >
      {/* topo: temperatura + valor */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className={`badge border ${temperaturaStyle[lead.temperatura] ?? temperaturaStyle.frio}`}>
          {tempLabel[lead.temperatura] ?? lead.temperatura}
        </span>
        {deal?.valor ? (
          <span className="badge bg-green/15 text-green">{fmtBRLCompact(deal.valor)}</span>
        ) : null}
      </div>

      {/* nome + empresa */}
      <h4 className="text-[13px] font-medium leading-snug line-clamp-1">{lead.nome}</h4>
      {lead.empresa && (
        <p className="text-[11px] text-gray line-clamp-1 mt-0.5">{lead.empresa}</p>
      )}

      {/* produto + origem */}
      <div className="flex items-center gap-2 mt-3 flex-wrap">
        {deal?.produto && (
          <span className={`badge ${produtoColor[deal.produto] ?? 'bg-white/10 text-gray'}`}>
            {deal.produto}
          </span>
        )}
        {lead.origem && <span className="text-[10px] text-gray">via {lead.origem}</span>}
      </div>
    </div>
  )
}
