// TarefaCronograma.jsx — visão de linha do tempo: linhas = pessoa (responsável),
// colunas = dias. Cada tarefa aparece como chip no dia do seu vencimento.

import { useMemo, useState } from 'react'
import Avatar from './ui/Avatar.jsx'
import { tipoTarefaConfig, isAtrasada } from '../lib/tarefaTipos'

function addDias(date, n) {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}
function chaveISO(d) { return d.toISOString().slice(0, 10) }

const DIAS_JANELA = 10

export default function TarefaCronograma({ tarefas = [], profiles = [], onClick }) {
  const [inicio, setInicio] = useState(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d })

  const dias = useMemo(
    () => Array.from({ length: DIAS_JANELA }, (_, i) => addDias(inicio, i)),
    [inicio]
  )
  const hojeISO = chaveISO(new Date())

  // Só tarefas com data dentro da janela visível
  const janelaSet = useMemo(() => new Set(dias.map(chaveISO)), [dias])
  const tarefasNaJanela = useMemo(
    () => tarefas.filter(t => t.data_vencimento && janelaSet.has(t.data_vencimento)),
    [tarefas, janelaSet]
  )

  // Linhas: uma por responsável presente na janela (+ "Sem responsável" se houver)
  const linhas = useMemo(() => {
    const idsComTarefa = new Set(tarefasNaJanela.map(t => t.responsavel).filter(Boolean))
    const comResp = profiles.filter(p => idsComTarefa.has(p.id))
    const semResp = tarefasNaJanela.some(t => !t.responsavel)
    return semResp ? [...comResp, { id: null, nome: 'Sem responsável' }] : comResp
  }, [tarefasNaJanela, profiles])

  function tarefasDe(profileId, diaISO) {
    return tarefasNaJanela.filter(t => (t.responsavel ?? null) === profileId && t.data_vencimento === diaISO)
  }

  return (
    <div className="card p-0 overflow-hidden">
      {/* Navegação da janela */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
        <span className="font-display font-bold text-[14px]">Cronograma</span>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setInicio(d => addDias(d, -7))} className="w-7 h-7 rounded-full border border-border flex items-center justify-center text-gray hover:text-blue hover:border-blue/40 transition-colors text-sm leading-none">‹</button>
          <button onClick={() => { const d = new Date(); d.setHours(0, 0, 0, 0); setInicio(d) }} className="text-[11px] font-semibold px-2.5 py-1 rounded-full border border-border text-gray hover:text-blue hover:border-blue/40 transition-colors">Hoje</button>
          <button onClick={() => setInicio(d => addDias(d, 7))} className="w-7 h-7 rounded-full border border-border flex items-center justify-center text-gray hover:text-blue hover:border-blue/40 transition-colors text-sm leading-none">›</button>
        </div>
      </div>

      {linhas.length === 0 ? (
        <div className="text-center text-[12px] text-gray py-14">Nenhuma tarefa com data nesse período.</div>
      ) : (
        <div className="overflow-x-auto">
          <div style={{ minWidth: 180 + DIAS_JANELA * 108 }}>
            {/* Cabeçalho de dias */}
            <div className="flex border-b border-border bg-surface-2/50 sticky top-0">
              <div className="w-[180px] shrink-0 px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-gray">Responsável</div>
              {dias.map(d => {
                const iso = chaveISO(d)
                const hoje = iso === hojeISO
                return (
                  <div key={iso} className={`w-[108px] shrink-0 px-2 py-2 text-center border-l border-border ${hoje ? 'bg-blue/5' : ''}`}>
                    <div className={`text-[10px] uppercase font-semibold ${hoje ? 'text-blue' : 'text-gray'}`}>{d.toLocaleDateString('pt-BR', { weekday: 'short' })}</div>
                    <div className={`text-[13px] font-bold ${hoje ? 'text-blue' : 'text-white'}`}>{d.getDate()}</div>
                  </div>
                )
              })}
            </div>

            {/* Linhas */}
            {linhas.map(p => (
              <div key={p.id ?? 'sem'} className="flex border-b border-border last:border-b-0">
                <div className="w-[180px] shrink-0 px-3 py-2.5 flex items-center gap-2">
                  <Avatar id={p.id} nome={p.nome} src={p.avatar_url} size="sm" />
                  <span className="text-[12.5px] font-medium truncate">{p.nome ?? p.email}</span>
                </div>
                {dias.map(d => {
                  const iso = chaveISO(d)
                  const itens = tarefasDe(p.id, iso)
                  const hoje = iso === hojeISO
                  return (
                    <div key={iso} className={`w-[108px] shrink-0 px-1 py-1.5 border-l border-border space-y-1 ${hoje ? 'bg-blue/5' : ''}`}>
                      {itens.map(t => {
                        const cfg = tipoTarefaConfig(t.tipo)
                        const atrasada = isAtrasada(t.data_vencimento, t.status)
                        const cor = atrasada ? '#EF4444' : cfg.cor
                        return (
                          <button
                            key={t.id}
                            onClick={() => onClick?.(t)}
                            title={t.titulo}
                            className={`w-full text-left text-[10px] font-semibold px-1.5 py-1 rounded leading-tight truncate ${t.status === 'concluido' ? 'line-through opacity-50' : ''}`}
                            style={{ background: `${cor}18`, color: cor }}
                          >
                            {t.titulo}
                          </button>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
