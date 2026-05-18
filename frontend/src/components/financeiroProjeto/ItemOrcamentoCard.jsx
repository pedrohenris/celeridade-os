/**
 * ItemOrcamentoCard.jsx — Card de item do orçamento (com preview de imagem)
 */

const TIPO_BADGE = {
  equipamento: { emoji: '💻', label: 'Equipamento', bg: 'bg-blue/10',   color: 'text-blue'  },
  servico:     { emoji: '🛠️', label: 'Serviço',     bg: 'bg-purple/10', color: 'text-purple'},
  material:    { emoji: '📦', label: 'Material',    bg: 'bg-yellow/15', color: 'text-yellow'},
  outro:       { emoji: '📁', label: 'Outro',       bg: 'bg-gray/10',   color: 'text-gray'  },
}

const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0))

export default function ItemOrcamentoCard({ item, onEdit, onDelete }) {
  const tipo = TIPO_BADGE[item.tipo] ?? TIPO_BADGE.outro
  const valorTotal = (item.quantidade ?? 1) * Number(item.valor_unitario)

  return (
    <div
      className="card overflow-hidden flex"
      style={{ borderLeft: '4px solid #3B82F6' }}
    >
      {/* Imagem do produto */}
      {item.imagem_url ? (
        <div className="w-24 h-24 shrink-0 bg-surface-2 flex items-center justify-center border-r border-border">
          <img
            src={item.imagem_url}
            alt={item.nome}
            className="w-full h-full object-cover"
            onError={(e) => { e.target.style.display = 'none' }}
          />
        </div>
      ) : (
        <div className="w-24 h-24 shrink-0 bg-surface-2 flex items-center justify-center text-2xl border-r border-border">
          {tipo.emoji}
        </div>
      )}

      {/* Conteúdo */}
      <div className="flex-1 p-3 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 mb-1">
              <span className={`badge ${tipo.bg} ${tipo.color}`}>{tipo.label}</span>
              {item.categoria && (
                <span className="text-[10px] text-gray uppercase tracking-wider">{item.categoria}</span>
              )}
            </div>
            <div className="font-display font-bold text-[14px] text-white truncate">{item.nome}</div>
            {item.descricao && (
              <div className="text-[11px] text-gray mt-0.5 line-clamp-2">{item.descricao}</div>
            )}
            <div className="flex items-center gap-3 mt-1.5 text-[11px] text-gray">
              <span><span className="label-uppercase mr-1">Qtd</span>{item.quantidade}</span>
              <span><span className="label-uppercase mr-1">Unit.</span>{fmtBRL(item.valor_unitario)}</span>
              {item.fornecedor && (
                <span className="truncate"><span className="label-uppercase mr-1">Forn.</span>{item.fornecedor}</span>
              )}
              {item.prazo_entrega && (
                <span><span className="label-uppercase mr-1">Prazo</span>{item.prazo_entrega}</span>
              )}
            </div>
          </div>

          <div className="text-right flex flex-col items-end gap-1 shrink-0">
            <div className="font-display font-bold text-base text-blue">{fmtBRL(valorTotal)}</div>
            <div className="flex gap-1">
              {item.link_produto && (
                <a
                  href={item.link_produto}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[10px] px-2 py-0.5 rounded-pill border border-blue/40 text-blue hover:bg-blue/10"
                  title="Abrir produto"
                >
                  🔗 Ver
                </a>
              )}
              <button
                onClick={() => onEdit?.(item)}
                className="text-[10px] px-2 py-0.5 rounded-pill border border-border text-gray hover:text-blue hover:border-blue"
              >
                Editar
              </button>
              <button
                onClick={() => onDelete?.(item.id)}
                className="text-[10px] px-2 py-0.5 rounded-pill border border-border text-gray hover:text-red hover:border-red"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
