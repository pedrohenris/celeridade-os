import { useEffect, useState, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js'
import { Line, Bar } from 'react-chartjs-2'
import CanalIcon from './CanalIcon.jsx'

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler)

const CANAIS = ['instagram', 'linkedin', 'youtube', 'tiktok', 'blog']
const CANAL_COLOR = {
  instagram: '#E1306C',
  linkedin:  '#0A66C2',
  youtube:   '#FF0000',
  tiktok:    '#888888',
  blog:      '#FFD000',
}

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

function soma(arr, campo) { return arr.reduce((s, c) => s + Number(c[campo] || 0), 0) }

function MetricBox({ label, value, sub }) {
  return (
    <div className="card p-3 flex flex-col gap-0.5">
      <div className="text-[10px] text-gray label-uppercase">{label}</div>
      <div className="font-display font-bold text-base text-white">{value}</div>
      {sub && <div className="text-[10px] text-gray">{sub}</div>}
    </div>
  )
}

export default function PerformanceDashboard({ refreshKey }) {
  const [postados, setPostados] = useState([])
  const [loading, setLoading]   = useState(true)
  const [canalFiltro, setCanalFiltro] = useState('todos')

  useEffect(() => { load() }, [refreshKey])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('conteudos')
      .select(`id, titulo, tipo, canal, status, data_publicacao, data_postagem_real,
               kpi_alcance, kpi_impressoes, kpi_engajamento, kpi_curtidas, kpi_comentarios,
               kpi_compartilhamentos, kpi_salvamentos, kpi_cliques_link, kpi_visualizacoes,
               kpi_retencao_pct, kpi_leads_gerados, kpi_seguidores_ganhos`)
      .eq('status', 'postado')
      .order('data_postagem_real', { ascending: false })
    setLoading(false)
    setPostados(data ?? [])
  }

  const filtrados = useMemo(() => {
    if (canalFiltro === 'todos') return postados
    return postados.filter(c => c.canal === canalFiltro)
  }, [postados, canalFiltro])

  // KPIs agregados
  const totalAlcance    = soma(filtrados, 'kpi_alcance')
  const totalEngaj      = soma(filtrados, 'kpi_engajamento')
  const totalImpress    = soma(filtrados, 'kpi_impressoes')
  const totalLeads      = soma(filtrados, 'kpi_leads_gerados')
  const totalSeguidores = soma(filtrados, 'kpi_seguidores_ganhos')
  const taxaEngaj       = totalImpress > 0 ? ((totalEngaj / totalImpress) * 100).toFixed(1) : '—'

  // Por mês (últimos 6 meses) — alcance
  const anoAtual = new Date().getFullYear()
  const mesAtual = new Date().getMonth() // 0-indexed
  const ultimos6 = Array.from({ length: 6 }, (_, i) => {
    const m = ((mesAtual - 5 + i) + 12) % 12
    const a = anoAtual + Math.floor((mesAtual - 5 + i) / 12)
    return { mes: MESES[m], m, a }
  })

  const alcancePorMes = ultimos6.map(({ m, a }) => {
    const itens = filtrados.filter(c => {
      const d = c.data_postagem_real ? new Date(c.data_postagem_real) : null
      return d && d.getMonth() === m && d.getFullYear() === a
    })
    return soma(itens, 'kpi_alcance')
  })

  // Por canal — total de alcance
  const alcancePorCanal = CANAIS.map(canal => soma(postados.filter(c => c.canal === canal), 'kpi_alcance'))

  const chartOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: { backgroundColor: '#18181A', titleColor: '#e2e2e2', bodyColor: '#888', borderColor: '#2a2a2e', borderWidth: 1 },
    },
    scales: {
      x: { ticks: { color: '#888', font: { size: 10 } }, grid: { color: '#2a2a2e' } },
      y: { ticks: { color: '#888', font: { size: 10 } }, grid: { color: '#2a2a2e' }, beginAtZero: true },
    },
  }

  const lineData = {
    labels: ultimos6.map(u => u.mes),
    datasets: [{
      label: 'Alcance',
      data: alcancePorMes,
      borderColor: '#2222FF',
      backgroundColor: '#2222FF15',
      fill: true,
      tension: 0.4,
      pointBackgroundColor: '#2222FF',
      pointRadius: 4,
    }]
  }

  const barData = {
    labels: CANAIS,
    datasets: [{
      label: 'Alcance',
      data: alcancePorCanal,
      backgroundColor: CANAIS.map(c => CANAL_COLOR[c] + '88'),
      borderColor: CANAIS.map(c => CANAL_COLOR[c]),
      borderWidth: 1,
      borderRadius: 6,
    }]
  }

  if (loading) return (
    <div className="space-y-4">
      {[1,2,3].map(i => <div key={i} className="card h-32 animate-pulse" />)}
    </div>
  )

  return (
    <div className="space-y-6">
      {/* Filtro canal */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-[11px] text-gray">Canal:</span>
        {['todos', ...CANAIS].map(c => (
          <button
            key={c}
            onClick={() => setCanalFiltro(c)}
            className={[
              'flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-full border transition-colors',
              canalFiltro === c
                ? 'bg-blue text-white border-blue'
                : 'bg-surface-2 text-gray border-border hover:text-white',
            ].join(' ')}
          >
            {c !== 'todos' && <CanalIcon canal={c} size={12} />}
            <span className="capitalize">{c}</span>
          </button>
        ))}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <MetricBox label="Postados" value={filtrados.length} sub="conteúdos" />
        <MetricBox label="Alcance total" value={totalAlcance.toLocaleString('pt-BR')} />
        <MetricBox label="Impressões" value={totalImpress.toLocaleString('pt-BR')} />
        <MetricBox label="Engajamento" value={totalEngaj.toLocaleString('pt-BR')} sub={`${taxaEngaj}% de taxa`} />
        <MetricBox label="Leads gerados" value={totalLeads.toLocaleString('pt-BR')} />
        <MetricBox label="Novos seguidores" value={totalSeguidores.toLocaleString('pt-BR')} />
      </div>

      {/* Gráficos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card p-4">
          <h4 className="font-display font-bold text-[13px] mb-3">Alcance — últimos 6 meses</h4>
          <div style={{ height: 200 }}>
            <Line data={lineData} options={chartOpts} />
          </div>
        </div>
        <div className="card p-4">
          <h4 className="font-display font-bold text-[13px] mb-3">Alcance por canal</h4>
          <div style={{ height: 200 }}>
            <Bar data={barData} options={chartOpts} />
          </div>
        </div>
      </div>

      {/* Tabela — top conteúdos */}
      {filtrados.length > 0 && (
        <div className="card overflow-hidden">
          <div className="px-4 py-2.5 border-b border-border bg-surface-2">
            <span className="text-[11px] text-gray label-uppercase">Top conteúdos por alcance</span>
          </div>
          <table className="w-full text-[12px]">
            <thead className="text-gray bg-surface-2/50">
              <tr>
                <th className="text-left px-4 py-2 label-uppercase font-normal">Título</th>
                <th className="text-left px-3 py-2 label-uppercase font-normal">Canal</th>
                <th className="text-right px-3 py-2 label-uppercase font-normal">Alcance</th>
                <th className="text-right px-3 py-2 label-uppercase font-normal">Engaj.</th>
                <th className="text-right px-3 py-2 label-uppercase font-normal">Leads</th>
              </tr>
            </thead>
            <tbody>
              {[...filtrados]
                .sort((a, b) => (b.kpi_alcance || 0) - (a.kpi_alcance || 0))
                .slice(0, 10)
                .map(c => (
                  <tr key={c.id} className="border-t border-border hover:bg-surface-2/40">
                    <td className="px-4 py-2.5 text-white truncate max-w-[200px]">{c.titulo}</td>
                    <td className="px-3 py-2.5">
                      {c.canal ? <CanalIcon canal={c.canal} size={14} /> : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-right text-white">{(c.kpi_alcance || 0).toLocaleString('pt-BR')}</td>
                    <td className="px-3 py-2.5 text-right text-white">{(c.kpi_engajamento || 0).toLocaleString('pt-BR')}</td>
                    <td className="px-3 py-2.5 text-right text-white">{c.kpi_leads_gerados || '—'}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {filtrados.length === 0 && (
        <div className="card p-10 text-center text-sm text-gray">
          Nenhum conteúdo postado ainda. Mude o status para "postado" e preencha os KPIs.
        </div>
      )}
    </div>
  )
}
