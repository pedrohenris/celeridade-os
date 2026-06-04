/**
 * TarefaCard.jsx
 * Card visual de tarefa — usado na lista da página Tarefas.
 * Mostra checkbox, título, badges de tipo/prioridade/status, data, responsável.
 */

import { Link } from 'react-router-dom'
import {
  tipoTarefaConfig, statusTarefaConfig, prioridadeConfig,
  isHoje, isAtrasada, RECORRENCIAS,
} from '../lib/tarefaTipos'

const initials = (nome) =>
  (nome ?? '?').split(' ').slice(0, 2).map(p => p[0]).join('').toUpperCase()

function fmtData(iso) {
  if (!iso) return null
  const d = new Date(`${iso}T00:00:00`)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

export default function TarefaCard({ tarefa, responsavelNome, projetoNome, leadNome, onToggle, onClick }) {
  const tipoCfg     = tipoTarefaConfig(tarefa.tipo)
  const statusCfg   = statusTarefaConfig(tarefa.status)
  const prioCfg     = prioridadeConfig(tarefa.prioridade)
  const concluida   = tarefa.status === 'concluido'
  const atrasada    = isAtrasada(tarefa.data_vencimento, tarefa.status)
  const hoje        = isHoje(tarefa.data_vencimento)
  const recorrente  = tarefa.recorrencia && tarefa.recorrencia !== 'nenhuma'

  return (
    <div
      className={[
        'group flex items-start gap-3 p-3 rounded-lg border transition-all cursor-pointer',
        concluida ? 'opacity-60 bg-surface-2/40' : 'bg-surface hover:shadow-md hover:-translate-y-0.5',
        atrasada ? 'border-red/40' : 'border-border',
      ].join(' ')}
      onClick={() => onClick?.(tarefa)}
    >
      {/* Checkbox */}
      <button
        onClick={e => { e.stopPropagation(); onToggle?.(tarefa) }}
        className={[
          'mt-0.5 w-5 h-5 rounded-md border-2 shrink-0 flex items-center justify-center transition-all',
          concluida
            ? 'bg-[#10B981] border-[#10B981]'
            : 'border-border hover:border-[#10B981]',
        ].join(' ')}
        title={concluida ? 'Reabrir' : 'Concluir'}
      >
        {concluida && (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </button>

      {/* Conteúdo */}
      <div className="flex-1 min-w-0">
        {/* Linha 1: badges */}
        <div className="flex items-center gap-1.5 flex-wrap mb-1">
          <span
            className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded"
            style={{ background: `${tipoCfg.cor}15`, color: tipoCfg.cor }}
          >
            {tipoCfg.emoji} {tipoCfg.label}
          </span>

          {tarefa.prioridade && tarefa.prioridade !== 'media' && (
            <span
              className="text-[10px] font-bold px-1.5 py-0.5 rounded"
              style={{ background: `${prioCfg.cor}15`, color: prioCfg.cor }}
            >
              {prioCfg.emoji} {prioCfg.label}
            </span>
          )}

          {recorrente && (
            <span className="text-[10px] text-gray bg-surface-2 px-1.5 py-0.5 rounded">
              🔁 {RECORRENCIAS[tarefa.recorrencia]?.label}
            </span>
          )}

          {statusCfg && tarefa.status !== 'pendente' && tarefa.status !== 'concluido' && (
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded"
              style={{ background: `${statusCfg.cor}15`, color: statusCfg.cor }}
            >
              {statusCfg.label}
            </span>
          )}
        </div>

        {/* Título */}
        <div className={[
          'text-[14px] font-semibold leading-snug',
          concluida ? 'line-through text-gray' : 'text-white',
        ].join(' ')}>
          {tarefa.titulo}
        </div>

        {/* Descrição (se houver) */}
        {tarefa.descricao && (
          <div className="text-[12px] text-gray mt-0.5 line-clamp-2">
            {tarefa.descricao}
          </div>
        )}

        {/* Linha de metadados */}
        <div className="flex items-center gap-3 mt-2 flex-wrap text-[11px] text-gray">
          {tarefa.data_vencimento && (
            <span className={[
              'inline-flex items-center gap-1',
              atrasada ? 'text-red font-semibold' : hoje ? 'text-[#2222FF] font-semibold' : '',
            ].join(' ')}>
              📅 {fmtData(tarefa.data_vencimento)}
              {atrasada && ' · atrasada'}
              {hoje && ' · hoje'}
            </span>
          )}

          {responsavelNome && (
            <span className="inline-flex items-center gap-1.5">
              <div
                className="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold text-surface"
                style={{ background: tipoCfg.cor }}
              >
                {initials(responsavelNome)}
              </div>
              {responsavelNome}
            </span>
          )}

          {projetoNome && (
            <Link
              to={`/projetos/${tarefa.projeto_id}`}
              onClick={e => e.stopPropagation()}
              className="inline-flex items-center gap-1 hover:text-[#2222FF]"
            >
              📋 {projetoNome}
            </Link>
          )}

          {leadNome && (
            <Link
              to="/crm"
              onClick={e => e.stopPropagation()}
              className="inline-flex items-center gap-1 hover:text-[#10B981]"
            >
              🎯 {leadNome}
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}
