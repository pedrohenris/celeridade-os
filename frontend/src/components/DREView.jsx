/**
 * DREView.jsx — Demonstração de Resultado visual (entradas × saídas, lucro, categorias).
 * Usa Chart.js (já instalado). Recebe parcelas, movimentacoes e contratos.
 */
import { useMemo } from 'react'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement, PointElement, LineElement,
  ArcElement, Tooltip, Legend,
} from 'chart.js'
import { Bar, Doughnut } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, BarElement, PointElement, LineElement, ArcElement, Tooltip, Legend)

function fmtBRL(v) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(Number(v || 0))
}

const MESES = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
const CAT_COLORS = ['#2222FF','#7C3CFF','#14B8A6','#FFD000','#19C37D','#FF4D6D','#EC4899','#06B6D4','#72758A','#E6B800']

// Gera as chaves dos últimos N meses: [{ key:'2026-01', label:'Jan/26' }]
function ultimosMeses(n) {
  const arr = []
  const d = new Date()
  d.setDate(1)
  for (let i = n - 1; i >= 0; i--) {
    const dt = new Date(d.getFullYear(), d.getMonth() - i, 1)
    arr.push({
      key: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`,
      label: `${MESES[dt.getMonth()]}/${String(dt.getFullYear()).slice(2)}`,
    })
  }
  return arr
}

const mesKey = (iso) => (iso ? iso.slice(0, 7) : null)

export default function DREView({ parcelas = [], movimentacoes = [], contratos = [] }) {
  const meses = useMemo(() => ultimosMeses(6), [])
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640

  const dados = useMemo(() => {
    const entradas = {}, saidas = {}
    for (const m of meses) { entradas[m.key] = 0; saidas[m.key] = 0 }

    // Entradas: parcelas pagas
    for (const p of parcelas) {
      if (p.status !== 'pago' && !p.data_pagamento) continue
      const k = mesKey(p.data_pagamento)
      if (k && k in entradas) entradas[k] += Number(p.valor || 0)
    }
    // Entradas e saídas: movimentações
    for (const m of movimentacoes) {
      const k = mesKey(m.data)
      if (!k) continue
      if (m.tipo === 'entrada' && k in entradas) entradas[k] += Number(m.valor || 0)
      if (m.tipo === 'saida' && k in saidas) saidas[k] += Number(m.valor || 0)
    }

    const totEntradas = meses.reduce((s, m) => s + entradas[m.key], 0)
    const totSaidas = meses.reduce((s, m) => s + saidas[m.key], 0)
    const lucro = totEntradas - totSaidas
    const margem = totEntradas > 0 ? Math.round((lucro / totEntradas) * 100) : 0

    return { entradas, saidas, totEntradas, totSaidas, lucro, margem }
  }, [parcelas, movimentacoes, meses])

  // Saídas por categoria (6 meses)
  const porCategoria = useMemo(() => {
    const cats = {}
    const limiteKeys = new Set(meses.map(m => m.key))
    for (const m of movimentacoes) {
      if (m.tipo !== 'saida') continue
      if (!limiteKeys.has(mesKey(m.data))) continue
      const cat = m.categoria || 'Outros'
      cats[cat] = (cats[cat] || 0) + Number(m.valor || 0)
    }
    return Object.entries(cats).sort((a, b) => b[1] - a[1])
  }, [movimentacoes, meses])

  const barData = {
    labels: meses.map(m => m.label),
    datasets: [
      { label: 'Entradas', data: meses.map(m => dados.entradas[m.key]), backgroundColor: '#19C37D', borderRadius: 4 },
      { label: 'Saídas', data: meses.map(m => dados.saidas[m.key]), backgroundColor: '#FF4D6D', borderRadius: 4 },
    ],
  }

  const barOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { position: 'top', labels: { font: { size: 11 }, usePointStyle: true, pointStyle: 'circle' } },
      tooltip: { callbacks: { label: (ctx) => `${ctx.dataset.label}: ${fmtBRL(ctx.raw)}` } },
    },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 11 } } },
      y: { ticks: { font: { size: 10 }, callback: (v) => `R$${(v/1000).toFixed(0)}k` }, grid: { color: '#F1F5F9' } },
    },
  }

  const doughnutData = {
    labels: porCategoria.map(([cat]) => cat),
    datasets: [{
      data: porCategoria.map(([, val]) => val),
      backgroundColor: porCategoria.map((_, i) => CAT_COLORS[i % CAT_COLORS.length]),
      borderWidth: 2, borderColor: '#fff',
    }],
  }

  const doughnutOpts = {
    responsive: true, maintainAspectRatio: false,
    plugins: {
      legend: { position: isMobile ? 'bottom' : 'right', labels: { font: { size: 10 }, usePointStyle: true, pointStyle: 'circle', padding: 8 } },
      tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${fmtBRL(ctx.raw)}` } },
    },
    cutout: '60%',
  }

  return (
    <div className="space-y-5">
      {/* Resumo */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Entradas (6m)', value: fmtBRL(dados.totEntradas), color: '#19C37D' },
          { label: 'Saídas (6m)', value: fmtBRL(dados.totSaidas), color: '#FF4D6D' },
          { label: 'Lucro (6m)', value: fmtBRL(dados.lucro), color: dados.lucro >= 0 ? '#19C37D' : '#FF4D6D' },
          { label: 'Margem', value: `${dados.margem}%`, color: dados.margem >= 0 ? '#2222FF' : '#FF4D6D' },
        ].map(k => (
          <div key={k.label} className="card p-3 border-l-2" style={{ borderColor: k.color }}>
            <div className="text-[11px] text-gray label-uppercase mb-1">{k.label}</div>
            <div className="text-[18px] font-display font-bold" style={{ color: k.color }}>{k.value}</div>
          </div>
        ))}
      </div>

      {/* Gráfico de barras */}
      <div className="card p-4">
        <div className="label-uppercase mb-3">Entradas × Saídas — últimos 6 meses</div>
        <div style={{ height: 280 }}>
          <Bar data={barData} options={barOpts} />
        </div>
      </div>

      {/* Linha de resultado mensal + categorias */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Resultado mensal */}
        <div className="card p-4">
          <div className="label-uppercase mb-3">Resultado mensal (lucro/prejuízo)</div>
          <div className="space-y-2">
            {meses.map(m => {
              const ent = dados.entradas[m.key]
              const sai = dados.saidas[m.key]
              const res = ent - sai
              const max = Math.max(...meses.map(mm => Math.abs(dados.entradas[mm.key] - dados.saidas[mm.key])), 1)
              const pct = Math.round((Math.abs(res) / max) * 100)
              return (
                <div key={m.key} className="flex items-center gap-3">
                  <span className="text-[11px] text-gray w-12 shrink-0">{m.label}</span>
                  <div className="flex-1 h-5 rounded-input bg-surface-2 overflow-hidden">
                    <div
                      className="h-full rounded-input flex items-center justify-end pr-2 transition-all"
                      style={{ width: `${Math.max(pct, 8)}%`, background: res >= 0 ? '#19C37D33' : '#FF4D6D33', borderRight: `2px solid ${res >= 0 ? '#19C37D' : '#FF4D6D'}` }}
                    >
                      <span className="text-[10px] font-bold" style={{ color: res >= 0 ? '#16A34A' : '#DC2626' }}>{fmtBRL(res)}</span>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Categorias de saída */}
        <div className="card p-4">
          <div className="label-uppercase mb-3">Saídas por categoria (6m)</div>
          {porCategoria.length === 0 ? (
            <div className="text-center text-gray text-[12px] py-10">Nenhuma saída registrada nos últimos 6 meses.</div>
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
