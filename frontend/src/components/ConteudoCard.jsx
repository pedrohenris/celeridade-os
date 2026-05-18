import CanalIcon from './CanalIcon.jsx'

// Card de conteúdo no kanban de Marketing
// Props: conteudo, onClick, onDuplicate, onDragStart, onDragEnd, dragging

const tipoStyle = {
  post: 'bg-blue/15 text-blue-light',
  video: 'bg-red/15 text-red',
  carrossel: 'bg-yellow/15 text-yellow',
  reel: 'bg-green/15 text-green',
  artigo: 'bg-white/10 text-gray',
}

const fmtData = (iso) => {
  if (!iso) return null
  const d = new Date(iso)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

function IconDuplicate() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
    </svg>
  )
}

export default function ConteudoCard({ conteudo, onClick, onDuplicate, onDragStart, onDragEnd, dragging }) {
  const c = conteudo
  const data = fmtData(c.data_publicacao)

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart?.(e, c)}
      onDragEnd={onDragEnd}
      onClick={() => onClick?.(c)}
      className={[
        'group cursor-pointer select-none relative',
        'bg-surface-2 border border-border rounded-card p-3',
        'hover:-translate-y-0.5 hover:border-blue/40 hover:shadow-card transition-all',
        dragging ? 'opacity-40' : '',
      ].join(' ')}
    >
      {/* botão duplicar — aparece no hover */}
      <button
        onClick={(e) => { e.stopPropagation(); onDuplicate?.(c) }}
        title="Duplicar card"
        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 rounded flex items-center justify-center bg-surface border border-border text-gray hover:text-white hover:bg-blue/20 hover:border-blue/40"
      >
        <IconDuplicate />
      </button>

      {/* topo: tipo + data */}
      <div className="flex items-start justify-between gap-2 mb-2 pr-6">
        {c.tipo && (
          <span className={`badge capitalize ${tipoStyle[c.tipo] ?? 'bg-white/10 text-gray'}`}>
            {c.tipo}
          </span>
        )}
        {data && <span className="text-[10px] text-gray">{data}</span>}
      </div>

      {/* título */}
      <h4 className="text-[13px] font-medium leading-snug line-clamp-2">{c.titulo}</h4>

      {/* canal */}
      {c.canal && (
        <div className="mt-3 flex items-center">
          <CanalIcon canal={c.canal} size={18} />
        </div>
      )}
    </div>
  )
}
