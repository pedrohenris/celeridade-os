import { supabase } from '../lib/supabase'

const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0))

const fmtData = (iso) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—'

// Tabela unificada de entradas: parcelas do CRM + movimentações manuais
// Cada item tem formato { id, origem:'contrato'|'manual', descricao, categoria, valor, data, status, _raw }
// Props: entradas[], onEdit(movimentacao), onChange()
export default function EntradasTabela({ entradas, onEdit, onChange }) {
  async function marcarParcelaPaga(p) {
    const hojeStr = new Date().toISOString().slice(0, 10)
    const { error } = await supabase
      .from('parcelas')
      .update({ status: 'pago', data_pagamento: hojeStr })
      .eq('id', p.id)
    if (error) {
      alert(`Falha ao marcar como paga: ${error.message}`)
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
      alert(`Falha ao estornar: ${error.message}`)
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
                      <span className="badge bg-green/15 text-green">Recebido</span>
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
