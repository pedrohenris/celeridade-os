/**
 * DREView.jsx — Demonstração de Resultado visual (entradas × saídas, lucro, categorias).
 * Respeita o período selecionado (props ini/fim) e permite agrupar por mês/trimestre/ano.
 */
import { useMemo, useState } from 'react'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, PointElement, LineElement,
  ArcElement, Tooltip, Legend,
} from 'chart.js'
import { Bar, Doughnut } from 'react-chartjs-2'
import { receitaRecebida, saidasReais, ehSaidaPessoal, entradaRecebida, saidaEfetiva } from '../lib/financeiro.js'
import { CHART, PALETA, gradienteBarra, opcoesDoughnut, BARRA, DONUT } from '../lib/chartTheme.js'

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Tooltip, Legend)

function fmtBRL(v) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(Number(v || 0))
}

const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']

const iso = (d) => d.toISOString().slice(0, 10)
const pad = (n) => String(n).padStart(2, '0')
const dia = (v) => (v ? String(v).slice(0, 10) : null)
const noIntervalo = (d, ini, fim) => {
  const x = dia(d)
  return x != null && x >= ini && x < fim // fim exclusivo
}

// Gera os "baldes" entre rIni e rFim conforme o agrupamento.
function enumBuckets(rIniDate, rFimDate, agrup) {
  const res = []
  let cur
  if (agrup === 'ano') {
    cur = new Date(rIniDate.getFullYear(), 0, 1)
    while (cur < rFimDate) {
      const next = new Date(cur.getFullYear() + 1, 0, 1)
      res.push({ label: String(cur.getFullYear()), start: iso(cur), end: iso(next) })
      cur = next
    }
  } else if (agrup === 'trimestre') {
    const q = Math.floor(rIniDate.getMonth() / 3) * 3
    cur = new Date(rIniDate.getFullYear(), q, 1)
    while (cur < rFimDate) {
      const next = new Date(cur.getFullYear(), cur.getMonth() + 3, 1)
      const qn = Math.floor(cur.getMonth() / 3) + 1
      res.push({ label: `Q${qn}/${String(cur.getFullYear()).slice(2)}`, start: iso(cur), end: iso(next) })
      cur = next
    }
  } else {
    cur = new Date(rIniDate.getFullYear(), rIniDate.getMonth(), 1)
    while (cur < rFimDate) {
      const next = new Date(cur.getFullYear(), cur.getMonth() + 1, 1)
      res.push({ label: `${MESES[cur.getMonth()]}/${String(cur.getFullYear()).slice(2)}`, start: iso(cur), end: iso(next) })
      cur = next
    }
  }
  return res.length > 36 ? res.slice(-36) : res
}

export default function DREView({ parcelas = [], movimentacoes = [], contratos = [], ini = null, fim = null }) {
  const [agrup, setAgrup] = useState('mes') // mes | trimestre | ano
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640

  // Intervalo efetivo (se "tudo", usa últimos 12 meses)
  const { rIni, rFim } = useMemo(() => {
    const hoje = new Date()
    const rFimDate = fim ? new Date(fim + 'T00:00:00') : new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1)
    const rIniDate = ini ? new Date(ini + 'T00:00:00') : new Date(rFimDate.getFullYear(), rFimDate.getMonth() - 12, 1)
    return { rIni: rIniDate, rFim: rFimDate }
  }, [ini, fim])

  const buckets = useMemo(() => enumBuckets(rIni, rFim, agrup), [rIni, rFim, agrup])

  const dados = useMemo(() => {
    const entradas = buckets.map(() => 0)
    const saidas = buckets.map(() => 0)
    const idxDe = (d) => buckets.findIndex((b) => noIntervalo(d, b.start, b.end))

    for (const p of parcelas) {
      if (p.status !== 'pago' && !p.data_pagamento) continue
      const i = idxDe(p.data_pagamento)
      if (i >= 0) entradas[i] += Number(p.valor || 0)
    }
    for (const m of movimentacoes) {
      if (m.tipo === 'entrada') {
        // só entradas RECEBIDAS contam
        if (!entradaRecebida(m)) continue
        const i = idxDe(m.data)
        if (i >= 0) entradas[i] += Number(m.valor || 0)
      } else if (m.tipo === 'saida') {
        // saída efetiva (reembolso só após quitado; pendente/não pago não conta), na data efetiva
        const ef = saidaEfetiva(m)
        if (!ef.conta) continue
        const i = idxDe(ef.data)
        if (i >= 0) saidas[i] += Number(m.valor || 0)
      }
    }
    const totEntradas = entradas.reduce((s, v) => s + v, 0)
    const totSaidas = saidas.reduce((s, v) => s + v, 0)
    const lucro = totEntradas - totSaidas
    const margem = totEntradas > 0 ? Math.round((lucro / totEntradas) * 100) : 0
    return { entradas, saidas, totEntradas, totSaidas, lucro, margem }
  }, [parcelas, movimentacoes, buckets])

  const rIniISO = iso(rIni)
  const rFimISO = iso(rFim)
  const porCategoria = useMemo(() => {
    const cats = {}
    for (const m of movimentacoes) {
      if (m.tipo !== 'saida') continue
      const ef = saidaEfetiva(m)
      if (!ef.conta || !noIntervalo(ef.data, rIniISO, rFimISO)) continue
      const cat = m.categoria || 'Outros'
      cats[cat] = (cats[cat] || 0) + Number(m.valor || 0)
    }
    return Object.entries(cats).sort((a, b) => b[1] - a[1])
  }, [movimentacoes, rIniISO, rFimISO])

  // Duas visões de lucro: Real (caixa) vs Contábil (descontando pendências/dívida interna)
  const visoes = useMemo(() => {
    const lucroReal = receitaRecebida(parcelas, movimentacoes, rIniISO, rFimISO) - saidasReais(movimentacoes, rIniISO, rFimISO)
    let pend = 0
    for (const m of movimentacoes) {
      if (m.tipo !== 'saida' || !noIntervalo(m.data, rIniISO, rFimISO)) continue
      if (ehSaidaPessoal(m) && !m.reembolsado) pend += Number(m.valor || 0)
      else if (m.status === 'pendente') pend += Number(m.valor || 0)
    }
    return { lucroReal, lucroContabil: lucroReal - pend, pend }
  }, [parcelas, movimentacoes, rIniISO, rFimISO])

  const barData = {
    labels: buckets.map((b) => b.label),
    datasets: [
      { label: 'Entradas', data: dados.entradas, backgroundColor: (ctx) => gradienteBarra(ctx, CHART.verde), ...BARRA },
      { label: 'Saídas', data: dados.saidas, backgroundColor: (ctx) => gradienteBarra(ctx, CHART.vermelho), ...BARRA },
    ],
  }
  const barOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: { color: CHART.tinta, font: { size: 11, family: 'Poppins' }, usePointStyle: true, pointStyle: 'circle', boxWidth: 7 },
      },
      tooltip: {
        backgroundColor: 'rgba(15,27,45,0.92)', padding: 10, cornerRadius: 10, displayColors: false,
        callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmtBRL(ctx.raw)}` },
      },
    },
    scales: {
      x: {
        grid: { display: false }, border: { display: false },
        ticks: { color: CHART.tick, font: { size: 11, family: 'Poppins' } },
      },
      y: {
        ticks: { color: CHART.tick, font: { size: 10, family: 'Poppins' }, callback: (v) => `R$${(v / 1000).toFixed(0)}k` },
        grid: { color: CHART.grid, drawBorder: false }, border: { display: false },
      },
    },
  }
  const doughnutData = {
    labels: porCategoria.map(([cat]) => cat),
    datasets: [{
      data: porCategoria.map(([, val]) => val),
      backgroundColor: porCategoria.map((_, i) => PALETA[i % PALETA.length]),
      ...DONUT,
    }],
  }
  const baseDoughnutOpts = opcoesDoughnut({ posicaoLegenda: isMobile ? 'bottom' : 'right' })
  const doughnutOpts = {
    ...baseDoughnutOpts,
    cutout: '60%',
    plugins: {
      ...baseDoughnutOpts.plugins,
      tooltip: {
        ...baseDoughnutOpts.plugins.tooltip,
        callbacks: { label: (ctx) => `${ctx.label}: ${fmtBRL(ctx.raw)}` },
      },
    },
  }

  const AGRUPS = [{ v: 'mes', l: 'Mensal' }, { v: 'trimestre', l: 'Trimestral' }, { v: 'ano', l: 'Anual' }]

  return (
    <div className="space-y-5">
      {/* Resumo + agrupamento */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 flex-1 min-w-[260px]">
          {[
            { label: 'Entradas', value: fmtBRL(dados.totEntradas), color: CHART.verde },
            { label: 'Saídas', value: fmtBRL(dados.totSaidas), color: CHART.vermelho },
            { label: 'Lucro', value: fmtBRL(dados.lucro), color: dados.lucro >= 0 ? CHART.verde : CHART.vermelho },
            { label: 'Margem', value: `${dados.margem}%`, color: dados.margem >= 0 ? CHART.azul : CHART.vermelho },
          ].map((k) => (
            <div key={k.label} className="card p-3 border-l-2" style={{ borderColor: k.color }}>
              <div className="text-[11px] text-gray label-uppercase mb-1">{k.label} (período)</div>
              <div className="text-[18px] font-display font-bold" style={{ color: k.color }}>{k.value}</div>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-1">
          {AGRUPS.map((a) => (
            <button
              key={a.v}
              onClick={() => setAgrup(a.v)}
              className={['badge transition-colors border', agrup === a.v ? 'bg-blue text-white border-blue' : 'bg-surface-2 text-gray border-border hover:text-text-primary'].join(' ')}
            >
              {a.l}
            </button>
          ))}
        </div>
      </div>

      {/* Duas visões de lucro */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="card p-4 border-l-2" style={{ borderColor: visoes.lucroReal >= 0 ? CHART.verde : CHART.vermelho }}>
          <div className="label-uppercase text-[11px] mb-1">Lucro Real (caixa)</div>
          <div className="text-[20px] font-display font-bold" style={{ color: visoes.lucroReal >= 0 ? CHART.verde : CHART.vermelho }}>{fmtBRL(visoes.lucroReal)}</div>
          <div className="text-[11px] text-gray">Só o que entrou/saiu de fato (reembolso só após quitado).</div>
        </div>
        <div className="card p-4 border-l-2" style={{ borderColor: visoes.lucroContabil >= 0 ? CHART.azul : CHART.vermelho }}>
          <div className="label-uppercase text-[11px] mb-1">Lucro Contábil (com pendências)</div>
          <div className="text-[20px] font-display font-bold" style={{ color: visoes.lucroContabil >= 0 ? CHART.azul : CHART.vermelho }}>{fmtBRL(visoes.lucroContabil)}</div>
          <div className="text-[11px] text-gray">
            {visoes.pend > 0 ? `Descontando ${fmtBRL(visoes.pend)} de dívida interna (reembolsos/saídas pendentes).` : 'Sem pendências no período.'}
          </div>
        </div>
      </div>

      {/* Gráfico de barras */}
      <div className="card p-4">
        <div className="label-uppercase mb-3">Entradas × Saídas — por {agrup === 'ano' ? 'ano' : agrup === 'trimestre' ? 'trimestre' : 'mês'}</div>
        <div style={{ height: 280 }}>
          {buckets.length ? <Bar data={barData} options={barOpts} /> : <div className="text-center text-gray text-[12px] py-16">Sem dados no período.</div>}
        </div>
      </div>

      {/* Resultado por período + categorias */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card p-4">
          <div className="label-uppercase mb-3">Resultado (lucro/prejuízo)</div>
          <div className="space-y-2 max-h-[320px] overflow-y-auto">
            {buckets.map((b, i) => {
              const res = dados.entradas[i] - dados.saidas[i]
              const max = Math.max(...buckets.map((_, j) => Math.abs(dados.entradas[j] - dados.saidas[j])), 1)
              const pct = Math.round((Math.abs(res) / max) * 100)
              return (
                <div key={b.label} className="flex items-center gap-3">
                  <span className="text-[11px] text-gray w-14 shrink-0">{b.label}</span>
                  <div className="flex-1 h-5 rounded-input bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-input flex items-center justify-end pr-2 transition-all"
                      style={{ width: `${Math.max(pct, 8)}%`, background: res >= 0 ? CHART.verde + '33' : CHART.vermelho + '33', borderRight: `2px solid ${res >= 0 ? CHART.verde : CHART.vermelho}` }}
                    >
                      <span className="text-[10px] font-bold" style={{ color: res >= 0 ? CHART.verde : CHART.vermelho }}>{fmtBRL(res)}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="card p-4">
          <div className="label-uppercase mb-3">Saídas por categoria (período)</div>
          {porCategoria.length === 0 ? (
            <div className="text-center text-gray text-[12px] py-10">Nenhuma saída registrada no período.</div>
          ) : (
            <div style={{ height: isMobile ? 320 : 240 }}>
              <Doughnut data={doughnutData} options={doughnutOpts} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
