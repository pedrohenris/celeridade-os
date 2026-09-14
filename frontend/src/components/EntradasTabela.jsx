import { supabase } from '../lib/supabase'
import { fmtBRL, fmtDataCurta as fmtData } from '../lib/formatters'
import { toast } from '../lib/toast'
import { hojeISO } from '../lib/datas'

// Tabela unificada de entradas: parcelas do CRM + movimentações manuais
// Cada item tem formato { id, origem:'contrato'|'manual', descricao, categoria, valor, data, status, _raw }
// Props: entradas[], onEdit(movimentacao), onChange()
const STATUS_ENTRADA = {
  recebido:     { l: 'Recebido',     c: 'bg-green/15 text-green' },
  pendente:     { l: 'Pendente',     c: 'bg-yellow/15 text-yellow' },
  nao_recebido: { l: 'Não recebido', c: 'bg-red/15 text-red' },
  calote:       { l: 'Calote',       c: 'bg-red/25 text-red font-bold' },
}

export default function EntradasTabela({ entradas, onEdit, onChange }) {
  async function setEntradaStatus(m, status) {
    const { error } = await supabase.from('movimentacoes').update({ status }).eq('id', m.id)
    if (error) { toast.error(`Falha ao atualizar status: ${error.message}`); return }
    onChange?.()
  }

  async function marcarParcelaPaga(p) {
    const hojeStr = hojeISO()
    const { error } = await supabase
      .from('parcelas')
      .update({ status: 'pago', data_pagamento: hojeStr })
      .eq('id', p.id)
    if (error) {
      toast.error(`Falha ao marcar como paga: ${error.message}`)
      return
    }
    onChange?.()
  }

  async function estornarParcela(p) {
    if (!confirm('Estornar esta parcela? Ela voltará para pendente.')) return
    const { error } = await supabase
      .from('parcelas')
      .update({ status: 'pendente', data_pagamento: null })
      .eq('id', p.id)
    if (error) {
      toast.error(`Falha ao estornar: ${error.message}`)
      return
    }
    onChange?.()
  }

  if (entradas.length === 0) {
    return (
      <div className="card p-8 text-center text-sm text-gray">Nenhuma entrada no filtro atual.</div>
    )
  }

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-surface-2 text-gray">
            <tr>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Data</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Descrição</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Categoria</th>
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Valor</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Origem</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Status</th>
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Ação</th>
            </tr>
          </thead>
          <tbody>
            {entradas.map((e) => {
              const isParcela = e.origem === 'contrato'
              const isPaga = e.status === 'pago'
              return (
                <tr key={`${e.origem}-${e.id}`} className="border-t border-border hover:bg-surface-2/50">
                  <td className="px-4 py-3 text-gray">{fmtData(e.data)}</td>
                  <td className="px-4 py-3 text-white">{e.descricao}</td>
                  <td className="px-4 py-3 text-gray">{e.categoria ?? '—'}</td>
                  <td className="px-4 py-3 text-right text-green font-display font-bold">
                    +{fmtBRL(e.valor)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`badge ${
                        isParcela
                          ? 'bg-blue/15 text-blue-light'
                          : 'bg-white/10 text-white'
                      }`}
                    >
                      {isParcela ? 'Contrato' : 'Manual'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    {isParcela ? (
                      <span
                        className={`badge ${
                          isPaga ? 'bg-green/15 text-green' : 'bg-yellow/15 text-yellow'
                        }`}
                      >
                        {isPaga ? 'Pago' : 'Pendente'}
                      </span>
                    ) : (
                      <select
                        value={e.status ?? 'recebido'}
                        onChange={(ev) => setEntradaStatus(e._raw, ev.target.value)}
                        className={`badge border-0 cursor-pointer outline-none ${STATUS_ENTRADA[e.status]?.c ?? STATUS_ENTRADA.recebido.c}`}
                        title="Alterar status da entrada"
                      >
                        {Object.entries(STATUS_ENTRADA).map(([v, o]) => (
                          <option key={v} value={v}>{o.l}</option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isParcela ? (
                      isPaga ? (
                        <button
                          onClick={() => estornarParcela(e._raw)}
                          className="text-[12px] text-gray hover:text-white"
                        >
                          Estornar
                        </button>
                      ) : (
                        <button
                          onClick={() => marcarParcelaPaga(e._raw)}
                          className="text-[12px] text-green hover:underline"
                        >
                          Marcar paga
                        </button>
                      )
                    ) : (
                      <button
                        onClick={() => onEdit?.(e._raw)}
                        className="text-[12px] text-blue-light hover:underline"
                      >
                        Editar
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
