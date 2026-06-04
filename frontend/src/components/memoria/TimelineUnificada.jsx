/**
 * TimelineUnificada.jsx
 * Timeline da Memória — agrupa eventos por mês com divisores visuais.
 */

import EventoCard from './EventoCard.jsx'

const MESES = [
  'Janeiro','Fevereiro','Março','Abril','Maio','Junho',
  'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro',
]

function chaveMes(iso) {
  if (!iso) return 'sem-data'
  const d = new Date(`${iso}T00:00:00`)
  return `${d.getFullYear()}-${String(d.getMonth()).padStart(2,'0')}`
}

function labelMes(chave) {
  if (chave === 'sem-data') return 'Sem data'
  const [ano, mes] = chave.split('-')
  return `${MESES[Number(mes)]} ${ano}`
}

export default function TimelineUnificada({ eventos = [], pessoasMap, setoresMap, onEventoClick }) {
  if (eventos.length === 0) {
    return (
      <div className="card p-12 text-center">
        <div className="text-4xl mb-3">🧠</div>
        <h3 className="font-display font-bold text-lg text-[#11121A]">Nenhum evento encontrado</h3>
        <p className="text-sm text-gray mt-1">Ajuste os filtros ou registre um novo evento.</p>
      </div>
    )
  }

  // Agrupa por mês
  const grupos = []
  let grupoAtual = null
  for (const ev of eventos) {
    const chave = chaveMes(ev.event_date)
    if (!grupoAtual || grupoAtual.chave !== chave) {
      grupoAtual = { chave, label: labelMes(chave), items: [] }
      grupos.push(grupoAtual)
    }
    grupoAtual.items.push(ev)
  }

  return (
    <div className="space-y-6">
      {grupos.map(grupo => (
        <div key={grupo.chave}>
          {/* Divisor de mês */}
          <div className="flex items-center gap-3 mb-3 sticky top-0 bg-surface/95 backdrop-blur-sm py-2 z-10">
            <div className="font-display font-bold text-[13px] text-white uppercase tracking-wider">
              {grupo.label}
            </div>
            <div className="flex-1 h-px bg-border" />
            <div className="text-[10px] text-gray font-medium">{grupo.items.length} eventos</div>
          </div>

          {/* Eventos do mês */}
          <div>
            {grupo.items.map(ev => (
              <EventoCard
                key={ev.id}
                evento={ev}
                pessoaNome={pessoasMap?.get(ev.responsavel_id) ?? null}
                setorNome={setoresMap?.get(ev.setor_id) ?? null}
                onClick={onEventoClick}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
