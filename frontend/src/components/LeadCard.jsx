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

      {/* contato rápido */}
      {(lead.telefone || lead.email) && (
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          {lead.telefone && (
            <span
              className="text-[10px] text-gray flex items-center gap-1"
              title={lead.telefone}
            >
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81 19.79 19.79 0 01.06 1.18 2 2 0 012 0h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 14.92v2z" />
              </svg>
              <span className="line-clamp-1 max-w-[80px]">{lead.telefone}</span>
            </span>
          )}
          {lead.email && (
            <span
              className="text-[10px] text-gray flex items-center gap-1"
              title={lead.email}
            >
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
              </svg>
              <span className="line-clamp-1 max-w-[100px]">{lead.email}</span>
            </span>
          )}
        </div>
      )}

      {/* produto + origem */}
      <div className="flex items-center gap-2 mt-2 flex-wrap">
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
