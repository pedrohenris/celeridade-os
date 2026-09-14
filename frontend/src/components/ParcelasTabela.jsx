import { supabase } from '../lib/supabase'
import { fmtBRL, fmtDataCurta as fmtData } from '../lib/formatters'
import { toast } from '../lib/toast'
import { STATUS_CALOTE, ehCalote } from '../lib/financeiro.js'
import { hojeISO } from '../lib/datas'

// Classifica parcela no cliente: pago | calote | atrasado | pendente
function classificar(p, hoje) {
  if (p.status === 'pago' || p.data_pagamento) return 'pago'
  // Antes de "atrasado": calote é decisão tomada, não consequência da data.
  if (ehCalote(p)) return 'calote'
  if (p.data_vencimento && p.data_vencimento < hoje) return 'atrasado'
  return 'pendente'
}

const statusBadge = {
  pago: 'bg-green/15 text-green',
  pendente: 'bg-yellow/15 text-yellow',
  atrasado: 'bg-red/15 text-red',
  calote: 'bg-red/25 text-red font-bold',
}

const statusLabel = { pago: 'Pago', pendente: 'Pendente', atrasado: 'Atrasado', calote: 'Calote' }

// Tabela de parcelas com ações inline
// Props: parcelas[], contratosById (map), onChange()
export default function ParcelasTabela({ parcelas, contratosById, onChange }) {
  const hoje = hojeISO()

  async function marcarPaga(p) {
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

  // Dar como perdida. Sai de "a receber" na hora — é o ponto do status.
  async function darCalote(p) {
    if (!confirm(`Dar esta parcela como CALOTE?\n\nEla sai de "a receber" e passa a contar no total de calote. Dá para reverter depois.`)) return
    const { error } = await supabase
      .from('parcelas')
      .update({ status: STATUS_CALOTE, data_pagamento: null })
      .eq('id', p.id)
    if (error) { toast.error(`Falha ao marcar calote: ${error.message}`); return }
    toast.success('Parcela marcada como calote.')
    onChange?.()
  }

  async function estornar(p) {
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

  if (parcelas.length === 0) {
    return (
      <div className="card p-8 text-center text-sm text-gray">
        Nenhuma parcela neste filtro.
      </div>
    )
  }

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-surface-2 text-gray">
            <tr>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Cliente</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Produto</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Parcela</th>
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Valor</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Vencimento</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Status</th>
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Ação</th>
            </tr>
          </thead>
          <tbody>
            {parcelas.map((p) => {
              const contrato = contratosById[p.contrato_id]
              const s = classificar(p, hoje)
              return (
                <tr key={p.id} className="border-t border-border hover:bg-surface-2/50">
                  <td className="px-4 py-3">
                    <div className="text-white">{contrato?.cliente ?? '—'}</div>
                  </td>
                  <td className="px-4 py-3 text-gray">{contrato?.produto ?? '—'}</td>
                  <td className="px-4 py-3 text-center text-gray">
                    {p.numero ? `#${p.numero}` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right text-white font-display font-bold">
                    {fmtBRL(p.valor)}
                  </td>
                  <td className="px-4 py-3 text-center text-gray">
                    {fmtData(p.data_vencimento)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`badge ${statusBadge[s]}`}>{statusLabel[s]}</span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {s === 'pago' || s === 'calote' ? (
                      <button
                        onClick={() => estornar(p)}
                        className="text-[12px] text-gray hover:text-white"
                      >
                        {s === 'calote' ? 'Voltar p/ pendente' : 'Estornar'}
                      </button>
                    ) : (
                      <div className="flex items-center justify-end gap-3">
                        <button
                          onClick={() => marcarPaga(p)}
                          className="text-[12px] text-green hover:underline"
                        >
                          Marcar paga
                        </button>
                        <button
                          onClick={() => darCalote(p)}
                          className="text-[12px] text-gray hover:text-red"
                          title='Dar como perdida — sai de "a receber"'
                        >
                          Calote
                        </button>
                      </div>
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
