/**
 * AgingView.jsx — contas a receber e a pagar por faixa de vencimento.
 * Faixas: A vencer / 1–15 / 16–30 / 31–60 / 60+ dias (mesmo corte dos dois lados).
 */
import { useMemo } from 'react'
import { fmtBRL } from '../lib/formatters'
import { ehSaidaPessoal, aindaAReceber} from '../lib/financeiro.js'
import { hojeISO } from '../lib/datas'

const FAIXAS = ['A vencer', '1–15', '16–30', '31–60', '60+']
const dia = (v) => (v ? String(v).slice(0, 10) : null)

function faixaDe(venc, hojeISO) {
  const d = dia(venc)
  if (!d) return null
  if (d >= hojeISO) return 'A vencer'
  const diff = Math.floor((new Date(hojeISO) - new Date(d)) / 86400000)
  if (diff <= 15) return '1–15'
  if (diff <= 30) return '16–30'
  if (diff <= 60) return '31–60'
  return '60+'
}

function agrupar(itens) {
  const buckets = {}
  for (const f of FAIXAS) buckets[f] = { total: 0, n: 0 }
  let total = 0
  for (const it of itens) {
    const f = it.faixa
    if (!f) continue
    buckets[f].total += it.valor
    buckets[f].n += 1
    total += it.valor
  }
  return { buckets, total }
}

export default function AgingView({ parcelas = [], movimentacoes = [] }) {
  const hojeISO = hojeISO()

  const receber = useMemo(() => {
    const itens = parcelas
      .filter((p) => aindaAReceber(p) && p.data_vencimento)
      .map((p) => ({ valor: Number(p.valor || 0), faixa: faixaDe(p.data_vencimento, hojeISO) }))
    return agrupar(itens)
  }, [parcelas, hojeISO])

  const pagar = useMemo(() => {
    const itens = movimentacoes
      .filter((m) => m.tipo === 'saida' && (m.status === 'pendente' || m.status === 'nao_pago' || (ehSaidaPessoal(m) && !m.reembolsado)))
      .map((m) => ({ valor: Number(m.valor || 0), faixa: faixaDe(m.data, hojeISO) }))
    return agrupar(itens)
  }, [movimentacoes, hojeISO])

  const Coluna = ({ titulo, dados, cor }) => (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="label-uppercase">{titulo}</span>
        <span className="font-display font-bold" style={{ color: cor }}>{fmtBRL(dados.total)}</span>
      </div>
      <div className="space-y-2">
        {FAIXAS.map((f) => {
          const b = dados.buckets[f]
          const pct = dados.total > 0 ? (b.total / dados.total) * 100 : 0
          const vencido = f !== 'A vencer'
          return (
            <div key={f}>
              <div className="flex items-center justify-between text-[12px]">
                <span className="text-text-primary">{f === 'A vencer' ? f : `${f} dias`}</span>
                <span className="text-gray">{fmtBRL(b.total)} {b.n > 0 ? `· ${b.n}` : ''}</span>
              </div>
              <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden mt-0.5">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: vencido ? (f === '60+' ? '#FF4D6D' : '#FDAB3D') : cor }} />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )

  return (
    <div className="space-y-4">
      <p className="text-[12px] text-gray">
        A receber = parcelas de contratos ainda não pagas. A pagar = saídas marcadas como "Pendente" + reembolsos pendentes a sócios.
      </p>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Coluna titulo="Contas a receber" dados={receber} cor="#19C37D" />
        <Coluna titulo="Contas a pagar" dados={pagar} cor="#FF4D6D" />
      </div>
    </div>
  )
}
