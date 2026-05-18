const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0))

const fmtData = (iso) =>
  iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—'

const statusBadge = {
  ativo: 'bg-green/15 text-green',
  concluido: 'bg-blue/15 text-blue-light',
  cancelado: 'bg-red/15 text-red',
}

// Tabela de contratos com progresso de pagamento
// Props: contratos[], parcelasByContrato (map contrato_id → parcelas[])
export default function ContratosTabela({ contratos, parcelasByContrato }) {
  if (contratos.length === 0) {
    return (
      <div className="card p-8 text-center text-sm text-gray">
        Nenhum contrato ainda. Feche um deal no CRM pra gerar automaticamente.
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
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Valor total</th>
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Recebido</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Progresso</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Início</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Status</th>
            </tr>
          </thead>
          <tbody>
            {contratos.map((c) => {
              const parcelas = parcelasByContrato[c.id] ?? []
              const total = parcelas.length
              const pagas = parcelas.filter((p) => p.status === 'pago' || p.data_pagamento).length
              const recebido = parcelas
                .filter((p) => p.status === 'pago' || p.data_pagamento)
                .reduce((s, p) => s + Number(p.valor || 0), 0)
              const pct = total ? Math.round((pagas / total) * 100) : 0

              return (
                <tr key={c.id} className="border-t border-border hover:bg-surface-2/50">
                  <td className="px-4 py-3 text-white">{c.cliente}</td>
                  <td className="px-4 py-3 text-gray">{c.produto ?? '—'}</td>
                  <td className="px-4 py-3 text-right text-white font-display font-bold">
                    {fmtBRL(c.valor_total)}
                  </td>
                  <td className="px-4 py-3 text-right text-green">{fmtBRL(recebido)}</td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 bg-surface-2 rounded-pill overflow-hidden">
                        <div
                          className="h-full bg-green transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] text-gray whitespace-nowrap">
                        {pagas}/{total}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center text-gray">{fmtData(c.data_inicio)}</td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className={`badge capitalize ${
                        statusBadge[c.status] ?? 'bg-white/10 text-gray'
                      }`}
                    >
                      {c.status}
                    </span>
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
