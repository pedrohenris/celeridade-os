// TarefasAgendaPanel.jsx — rail direito da página Tarefas: resumo do dia (progresso)
// + próximas tarefas com avatares dos participantes. Clique abre a tarefa.

import { useMemo } from 'react'
import moment from 'moment'
import { AvatarStack } from './ui/Avatar.jsx'
import { tipoTarefaConfig, isHoje, isAtrasada } from '../lib/tarefaTipos'

export default function TarefasAgendaPanel({ tarefas = [], participantesMap, onClickTarefa }) {
  const hojeInfo = useMemo(() => {
    const doDia = tarefas.filter(t => isHoje(t.data_vencimento))
    const feitas = doDia.filter(t => t.status === 'concluido').length
    return { total: doDia.length, feitas }
  }, [tarefas])

  const proximas = useMemo(() => {
    const agora = new Date()
    return tarefas
      .filter(t => t.status !== 'concluido' && t.data_vencimento && new Date(`${t.data_vencimento}T${t.hora_vencimento || '23:59:59'}`) >= agora)
      .sort((a, b) => `${a.data_vencimento}${a.hora_vencimento || '99:99'}`.localeCompare(`${b.data_vencimento}${b.hora_vencimento || '99:99'}`))
      .slice(0, 8)
  }, [tarefas])

  const pct = hojeInfo.total > 0 ? Math.round((hojeInfo.feitas / hojeInfo.total) * 100) : 0

  return (
    <aside className="card p-0 overflow-hidden flex flex-col" style={{ maxHeight: 690 }}>
      {/* Resumo do dia */}
      <div className="px-4 py-3.5 border-b border-border">
        <h3 className="font-display font-bold text-[15px]">Hoje</h3>
        {hojeInfo.total === 0 ? (
          <p className="text-[11px] text-gray mt-0.5">Nada previsto pra hoje.</p>
        ) : (
          <>
            <div className="flex items-center justify-between mt-1.5 mb-1">
              <span className="text-[11px] text-gray">{hojeInfo.feitas} de {hojeInfo.total} concluídas</span>
              <span className="text-[12px] font-bold" style={{ color: pct === 100 ? '#19C37D' : '#2222FF' }}>{pct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
              <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: pct === 100 ? '#19C37D' : '#2222FF' }} />
            </div>
          </>
        )}
      </div>

      {/* Próximas */}
      <div className="px-4 py-2.5 border-b border-border">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-gray">Próximas</h4>
      </div>
      <div className="overflow-y-auto p-2 flex-1">
        {proximas.length === 0 ? (
          <div className="text-center text-[12px] text-gray py-10 px-4">Nada agendado por enquanto.</div>
        ) : proximas.map(t => {
          const cfg = tipoTarefaConfig(t.tipo)
          const atrasada = isAtrasada(t.data_vencimento, t.status)
          const cor = atrasada ? '#EF4444' : cfg.cor
          const m = moment(t.data_vencimento)
          const pessoas = participantesMap?.get(t.id) ?? []
          return (
            <button key={t.id} onClick={() => onClickTarefa?.(t)}
              className="w-full text-left flex items-center gap-3 p-2.5 rounded-xl hover:bg-surface-2 transition-colors">
              <div className="shrink-0 w-11 rounded-xl flex flex-col items-center justify-center py-1.5" style={{ background: `${cor}14` }}>
                <span className="text-[15px] font-bold leading-none" style={{ color: cor }}>{m.format('DD')}</span>
                <span className="text-[9px] font-semibold uppercase mt-0.5" style={{ color: cor }}>{m.format('MMM')}</span>
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[13px] font-semibold text-white truncate">{t.titulo}</div>
                <div className="text-[11px] text-gray flex items-center gap-1.5 mt-0.5 truncate">
                  <span>{t.hora_vencimento ? t.hora_vencimento.slice(0, 5) : 'Dia inteiro'}</span>
                  {atrasada && <><span className="w-1 h-1 rounded-full bg-red/50" /><span className="text-red font-semibold">atrasada</span></>}
                </div>
              </div>
              {pessoas.length > 0 && <AvatarStack pessoas={pessoas} size="xs" max={3} />}
            </button>
          )
        })}
      </div>
    </aside>
  )
}
