import { fmtBRL, fmtDataCurta as fmtData } from '../lib/formatters'

const FORMA_LABEL = {
  dinheiro_proprio: 'Dinheiro próprio',
  cartao_pessoal: 'Cartão pessoal',
  pix_pj: 'PIX PJ',
  cartao_pj: 'Cartão PJ',
}

// Tabela de saídas (movimentações tipo='saida')
// Props: saidas[], sociosById (map), onEdit(saida)
export default function MovimentacoesTabela({ saidas, sociosById, onEdit }) {
  if (saidas.length === 0) {
    return (
      <div className="card p-8 text-center text-sm text-gray">Nenhuma saída registrada ainda.</div>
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
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Pago por</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Forma</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Status</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Reembolso</th>
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Ação</th>
            </tr>
          </thead>
          <tbody>
            {saidas.map((s) => {
              const socio = sociosById?.[s.pago_por]
              const ehPessoal =
                s.forma_pagamento === 'dinheiro_proprio' || s.forma_pagamento === 'cartao_pessoal'
              const temReembolso = ehPessoal && s.pago_por
              return (
                <tr key={s.id} className="border-t border-border hover:bg-surface-2/50">
                  <td className="px-4 py-3 text-gray">{fmtData(s.data)}</td>
                  <td className="px-4 py-3 text-white">{s.descricao}</td>
                  <td className="px-4 py-3 text-gray">{s.categoria ?? '—'}</td>
                  <td className="px-4 py-3 text-right text-red font-display font-bold">
                    −{fmtBRL(s.valor)}
                  </td>
                  <td className="px-4 py-3 text-white">{socio?.nome ?? '—'}</td>
                  <td className="px-4 py-3 text-gray">
                    {FORMA_LABEL[s.forma_pagamento] ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {(() => {
                      const st = s.status || 'pago'
                      const cls = st === 'pendente' ? 'bg-yellow/15 text-yellow' : st === 'nao_pago' ? 'bg-red/15 text-red' : 'bg-green/15 text-green'
                      const lbl = st === 'pendente' ? 'Pendente' : st === 'nao_pago' ? 'Não pago' : 'Pago'
                      return <span className={`badge ${cls}`}>{lbl}</span>
                    })()}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {temReembolso ? (
                      s.reembolsado ? (
                        <span className="badge bg-green/15 text-green">Reembolsado</span>
                      ) : (
                        <span className="badge bg-yellow/15 text-yellow">Pendente</span>
                      )
                    ) : (
                      <span className="text-[11px] text-gray">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => onEdit?.(s)}
                      className="text-[12px] text-blue-light hover:underline"
                    >
                      Editar
                    </button>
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
