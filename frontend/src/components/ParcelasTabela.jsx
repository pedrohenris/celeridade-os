import { supabase } from '../lib/supabase'

const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0))

const fmtData = (iso) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—'

// Classifica parcela no cliente: pago | atrasado | pendente
function classificar(p, hoje) {
  if (p.status === 'pago' || p.data_pagamento) return 'pago'
  if (p.data_vencimento && p.data_vencimento < hoje) return 'atrasado'
  return 'pendente'
}

const statusBadge = {
  pago: 'bg-green/15 text-green',
  pendente: 'bg-yellow/15 text-yellow',
  atrasado: 'bg-red/15 text-red',
}

const statusLabel = { pago: 'Pago', pendente: 'Pendente', atrasado: 'Atrasado' }

// Tabela de parcelas com ações inline
// Props: parcelas[], contratosById (map), onChange()
export default function ParcelasTabela({ parcelas, contratosById, onChange }) {
  const hoje = new Date().toISOString().slice(0, 10)

  async function marcarPaga(p) {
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

  async function estornar(p) {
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
                    {s === 'pago' ? (
                      <button
                        onClick={() => estornar(p)}
                        className="text-[12px] text-gray hover:text-white"
                      >
                        Estornar
                      </button>
                    ) : (
                      <button
                        onClick={() => marcarPaga(p)}
                        className="text-[12px] text-green hover:underline"
                      >
                        Marcar paga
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
