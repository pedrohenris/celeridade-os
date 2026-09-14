// Card de task no Kanban — drag-and-drop nativo HTML5
import { hojeISO } from '../lib/datas'
// Props: task, onClick (para editar), onDragStart

const prioridadeStyle = {
  urgente: 'bg-red/15 text-red',
  alta: 'bg-yellow/15 text-yellow',
  media: 'bg-blue/15 text-blue-light',
  baixa: 'bg-surface-2 text-gray',
}

// Verifica se a task está atrasada (vencimento < hoje e não concluída)
function isAtrasada(task) {
  if (!task.data_vencimento || task.status === 'concluido') return false
  const hoje = hojeISO()
  return task.data_vencimento < hoje
}

function formatData(iso) {
  if (!iso) return null
  const d = new Date(`${iso}T00:00:00`)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

export default function TaskCard({ task, onClick, onDragStart, onDragEnd, dragging }) {
  const atrasada = isAtrasada(task)
  const horaFmt = task.hora_vencimento ? task.hora_vencimento.slice(0, 5) : null
  const vencFmt = formatData(task.data_vencimento)
  const vencCompleto = vencFmt ? `${vencFmt}${horaFmt ? ` · ${horaFmt}` : ''}` : null

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart?.(e, task)}
      onDragEnd={onDragEnd}
      onClick={() => onClick?.(task)}
      className={[
        'group cursor-pointer select-none',
        'lead-glass rounded-card p-3 transition-all',
        dragging ? 'opacity-40' : '',
        atrasada ? 'glass-vermelho' : '',
      ].join(' ')}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <span
          className={`badge ${prioridadeStyle[task.prioridade] ?? prioridadeStyle.media}`}
        >
          {task.prioridade}
        </span>
        {atrasada && <span className="badge bg-red/15 text-red">Atrasada</span>}
      </div>

      <h4 className="text-[13px] font-medium leading-snug mb-2 line-clamp-2">{task.titulo}</h4>

      {task.descricao && (
        <p className="text-[11px] text-gray line-clamp-2 mb-2">{task.descricao}</p>
      )}

      <div className="flex items-center justify-between gap-2 mt-3">
        <div className="text-[10px] text-gray">
          {vencCompleto ? (
            <span className={atrasada ? 'text-red font-medium' : ''}>
              {horaFmt ? '🕐 ' : ''}Vence {vencCompleto}
            </span>
          ) : (
            <span className="opacity-50">sem data</span>
          )}
        </div>
        {task.responsavel && (
          <div className="h-6 w-6 rounded-full bg-blue/20 text-blue-light flex items-center justify-center text-[9px] font-bold">
            {String(task.responsavel).slice(0, 2).toUpperCase()}
          </div>
        )}
      </div>
    </div>
  )
}
