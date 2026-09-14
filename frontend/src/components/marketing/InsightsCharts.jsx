/**
 * InsightsCharts.jsx — gráficos visuais do dashboard de marketing (Instagram).
 * Área: alcance + engajamento no tempo (de conteudo_metricas_historico).
 * Rosca: mix de tipos de conteúdo. Barra: engajamento por Formato.
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import {
  Chart as ChartJS, CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler,
} from 'chart.js'
import { Line, Bar, Doughnut } from 'react-chartjs-2'
import { CHART, PALETA, gradienteBarra, opcoesDoughnut, BARRA, DONUT } from '../../lib/chartTheme'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, ArcElement, Tooltip, Legend, Filler)

function fmtDia(d) { const [, m, dd] = d.split('-'); return `${dd}/${m}` }
const compact = v => v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'k' : String(v)

const GRID = { color: CHART.grid }
const TICK = { color: CHART.tick, font: { size: 11, family: 'Poppins' } }
const TOOLTIP = { backgroundColor: 'rgba(15,27,45,0.92)', padding: 10, cornerRadius: 10 }

export default function InsightsCharts({ rankingFormatos = [], tipos = [], contaSel = 'todas' }) {
  const [hist, setHist] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancel = false
    setLoading(true)
    const desde = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10)
    const base = supabase.from('conteudo_metricas_historico')
    // Filtra a série pela conta selecionada (join com conteudos); 'todas' = soma de tudo.
    const sel = (contaSel && contaSel !== 'todas')
      ? base.select('captured_on, kpi_alcance, kpi_engajamento, conteudos!inner(meta_account_id)').eq('conteudos.meta_account_id', contaSel)
      : base.select('captured_on, kpi_alcance, kpi_engajamento')
    sel.gte('captured_on', desde).order('captured_on')
      .then(({ data }) => { if (!cancel) { setHist(data ?? []); setLoading(false) } })
    return () => { cancel = true }
  }, [contaSel])

  const serie = useMemo(() => {
    const byDay = {}
    for (const h of hist) {
      const a = byDay[h.captured_on] ?? { alcance: 0, eng: 0 }
      a.alcance += Number(h.kpi_alcance || 0); a.eng += Number(h.kpi_engajamento || 0)
      byDay[h.captured_on] = a
    }
    const dias = Object.keys(byDay).sort()
    return { dias, alcance: dias.map(d => byDay[d].alcance), eng: dias.map(d => byDay[d].eng) }
  }, [hist])

  const temLinha = serie.dias.length > 0
  const temTipos = tipos.length > 0
  const temBar = rankingFormatos.length > 0

  return (
    <>
      {/* Área — alcance & engajamento no tempo (destaque, largura total) */}
      <article className="cm-panel" style={{ marginBottom: 16 }}>
        <div className="cm-panel-header">
          <h3 className="cm-panel-title">Alcance &amp; engajamento — últimos 30 dias</h3>
          <span className="cm-status-pill approved">Instagram</span>
        </div>
        <div className="cm-panel-body" style={{ height: 300 }}>
          {loading ? <div className="cm-empty">Carregando…</div>
            : !temLinha ? <div className="cm-empty">Sem histórico ainda. Os pontos aparecem conforme o cron coleta as métricas dos posts publicados.</div>
            : <Line
                data={{ labels: serie.dias.map(fmtDia), datasets: [
                  { label: 'Alcance', data: serie.alcance, borderColor: CHART.azul, backgroundColor: 'rgba(34,34,255,.14)', borderWidth: 2.5, fill: true, tension: .4, pointRadius: 0, pointHoverRadius: 5, yAxisID: 'y' },
                  { label: 'Engajamento', data: serie.eng, borderColor: CHART.verde, backgroundColor: 'rgba(15,169,104,.12)', borderWidth: 2.5, fill: true, tension: .4, pointRadius: 0, pointHoverRadius: 5, yAxisID: 'y1' },
                ] }}
                options={{
                  responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
                  plugins: { legend: { position: 'bottom', labels: { color: CHART.tinta, usePointStyle: true, pointStyle: 'circle', boxWidth: 7, padding: 16, font: { size: 12, weight: '600', family: 'Poppins' } } },
                    tooltip: { ...TOOLTIP, callbacks: { label: c => `${c.dataset.label}: ${compact(c.raw)}` } } },
                  scales: {
                    x: { grid: { display: false }, border: { display: false }, ticks: { ...TICK, maxRotation: 0, autoSkipPadding: 16 } },
                    y: { position: 'left', beginAtZero: true, grid: { ...GRID, drawBorder: false }, border: { display: false }, ticks: { ...TICK, callback: compact }, title: { display: true, text: 'Alcance', color: CHART.azul, font: { size: 11, weight: '700', family: 'Poppins' } } },
                    y1: { position: 'right', beginAtZero: true, grid: { display: false }, border: { display: false }, ticks: { ...TICK, callback: compact }, title: { display: true, text: 'Engajamento', color: CHART.verde, font: { size: 11, weight: '700', family: 'Poppins' } } },
                  },
                }} />}
        </div>
      </article>

      {/* Rosca (mix de tipos) + Barra (engajamento por formato) */}
      <div className="cm-dash">
        <article className="cm-panel">
          <div className="cm-panel-header"><h3 className="cm-panel-title">Mix de conteúdo</h3><span className="cm-status-pill">por tipo</span></div>
          <div className="cm-panel-body" style={{ height: 260 }}>
            {!temTipos ? <div className="cm-empty">Crie conteúdos para ver o mix.</div>
              : <Doughnut
                  data={{ labels: tipos.map(([t]) => (t || '—').replace(/_/g, ' ')), datasets: [
                    { data: tipos.map(([, n]) => n), backgroundColor: tipos.map((_, i) => PALETA[i % PALETA.length]), ...DONUT },
                  ] }}
                  options={opcoesDoughnut({ posicaoLegenda: 'right' })} />}
          </div>
        </article>
        <article className="cm-panel">
          <div className="cm-panel-header"><h3 className="cm-panel-title">Engajamento por Formato</h3></div>
          <div className="cm-panel-body" style={{ height: 260 }}>
            {!temBar ? <div className="cm-empty">Categorize posts com um Formato para comparar.</div>
              : <Bar
                  data={{ labels: rankingFormatos.map(f => f.nome), datasets: [
                    { label: 'Engajamento', data: rankingFormatos.map(f => f.eng), backgroundColor: (ctx) => gradienteBarra(ctx, rankingFormatos[ctx.dataIndex]?.cor || CHART.azul), ...BARRA },
                  ] }}
                  options={{ responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false }, tooltip: { ...TOOLTIP, displayColors: false, callbacks: { label: c => `Engajamento: ${compact(c.raw)}` } } },
                    scales: { x: { grid: { display: false }, border: { display: false }, ticks: TICK }, y: { beginAtZero: true, grid: { ...GRID, drawBorder: false }, border: { display: false }, ticks: { ...TICK, callback: compact } } } }} />}
          </div>
        </article>
      </div>
    </>
  )
}
