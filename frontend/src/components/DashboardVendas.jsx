/**
 * DashboardVendas.jsx — Funil visual, conversão por etapa, forecast e métricas do pipeline.
 * Renderizado dentro do CRM como painel lateral ou aba.
 */
import { useMemo } from 'react'

function fmtBRL(v) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(Number(v || 0))
}

function fmtK(v) {
  const n = Number(v || 0)
  if (n >= 1_000_000) return `R$${(n/1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `R$${(n/1_000).toFixed(0)}k`
  return fmtBRL(n)
}

// Tempo médio entre created_at do lead e hoje (em dias)
function avgDiasNaEtapa(leadsNaEtapa) {
  if (!leadsNaEtapa.length) return 0
  const now = Date.now()
  const sum = leadsNaEtapa.reduce((acc, l) => {
    const dias = (now - new Date(l.updated_at ?? l.created_at).getTime()) / 86_400_000
    return acc + dias
  }, 0)
  return Math.round(sum / leadsNaEtapa.length)
}

// Cor por posição no funil
const STAGE_COLORS = [
  '#3B82F6', '#7C3AED', '#14B8A6', '#FDAB3D', '#00C875', '#E2445C',
]

export default function DashboardVendas({ leads, deals, funis, pipeline }) {
  const dealsByLead = useMemo(() => {
    const m = {}
    for (const d of deals) { if (d.lead_id && !m[d.lead_id]) m[d.lead_id] = d }
    return m
  }, [deals])

  const funisAtivos = useMemo(
    () => funis.filter(f => (f.pipeline ?? 'Principal') === pipeline).sort((a,b) => a.ordem - b.ordem),
    [funis, pipeline]
  )

  const leadsNoPipeline = useMemo(
    () => leads.filter(l => (l.pipeline ?? 'Principal') === pipeline && l.status !== 'perdido'),
    [leads, pipeline]
  )

  // Dados por etapa do funil
  const etapaStats = useMemo(() => {
    return funisAtivos.map((f, idx) => {
      const leadsNaEtapa = leadsNoPipeline.filter(l => l.funi_id === f.id || l.status === f.nome?.toLowerCase())
      const valorTotal = leadsNaEtapa.reduce((acc, l) => acc + Number(dealsByLead[l.id]?.valor || 0), 0)
      const dias = avgDiasNaEtapa(leadsNaEtapa)
      return {
        nome: f.nome,
        cor: f.cor ?? STAGE_COLORS[idx % STAGE_COLORS.length],
        count: leadsNaEtapa.length,
        valor: valorTotal,
        diasMedio: dias,
      }
    })
  }, [funisAtivos, leadsNoPipeline, dealsByLead])

  const maxCount = Math.max(1, ...etapaStats.map(e => e.count))

  // KPIs gerais
  const totalLeads = leadsNoPipeline.length
  const fechados = leads.filter(l => (l.pipeline ?? 'Principal') === pipeline && l.status === 'fechado').length
  const perdidos = leads.filter(l => (l.pipeline ?? 'Principal') === pipeline && l.status === 'perdido').length
  const finalizados = fechados + perdidos
  const taxaConversao = finalizados > 0 ? Math.round((fechados / finalizados) * 100) : 0

  const valorForecast = leadsNoPipeline.reduce((acc, l) => acc + Number(dealsByLead[l.id]?.valor || 0), 0)
  const valorFechado = leads
    .filter(l => (l.pipeline ?? 'Principal') === pipeline && l.status === 'fechado')
    .reduce((acc, l) => acc + Number(dealsByLead[l.id]?.valor || 0), 0)

  // Leads criados nos últimos 30 dias
  const thirtyDaysAgo = Date.now() - 30 * 86_400_000
  const leadsRecentes = leads.filter(
    l => (l.pipeline ?? 'Principal') === pipeline && new Date(l.created_at).getTime() > thirtyDaysAgo
  ).length

  if (funisAtivos.length === 0) {
    return (
      <div className="card p-8 text-center text-gray text-[13px]">
        Configure as etapas do pipeline para ver o dashboard.
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* KPIs topo */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Leads ativos', value: totalLeads, sub: `+${leadsRecentes} em 30 dias`, accent: '#3B82F6' },
          { label: 'Taxa de conv.', value: `${taxaConversao}%`, sub: `${fechados} fechados`, accent: '#00C875' },
          { label: 'Forecast', value: fmtK(valorForecast), sub: 'Pipeline aberto', accent: '#FDAB3D' },
          { label: 'Receita fechada', value: fmtK(valorFechado), sub: 'Deals ganhos', accent: '#00C875' },
        ].map(k => (
          <div key={k.label} className="card p-3 border-l-2" style={{ borderColor: k.accent }}>
            <div className="text-[11px] text-gray label-uppercase mb-1">{k.label}</div>
            <div className="text-[20px] font-display font-bold" style={{ color: k.accent }}>{k.value}</div>
            <div className="text-[10px] text-gray mt-0.5">{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Funil visual */}
      <div className="card p-4">
        <div className="label-uppercase mb-4">Funil do pipeline — {pipeline}</div>
        <div className="space-y-2">
          {etapaStats.map((e, idx) => {
            const pct = Math.round((e.count / maxCount) * 100)
            const convPct = idx === 0
              ? 100
              : etapaStats[0].count > 0
                ? Math.round((e.count / etapaStats[0].count) * 100)
                : 0
            return (
              <div key={e.nome} className="space-y-1">
                <div className="flex items-center justify-between text-[12px]">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: e.cor }} />
                    <span className="font-medium">{e.nome}</span>
                    <span className="text-gray">({e.count})</span>
                    {idx > 0 && (
                      <span
                        className="text-[10px] px-1.5 rounded-full"
                        style={{ background: `${e.cor}22`, color: e.cor }}
                      >
                        {convPct}% do topo
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-gray text-[11px]">
                    {e.valor > 0 && <span className="font-semibold text-white">{fmtK(e.valor)}</span>}
                    {e.diasMedio > 0 && <span>~{e.diasMedio}d</span>}
                  </div>
                </div>
                <div className="h-6 rounded-input bg-surface-2 overflow-hidden">
                  <div
                    className="h-full rounded-input transition-all duration-700 flex items-center pl-2"
                    style={{ width: `${Math.max(pct, 4)}%`, background: e.cor + 'CC' }}
                  >
                    {pct > 15 && (
                      <span className="text-[10px] font-bold text-white">{e.count} lead{e.count !== 1 ? 's' : ''}</span>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Velocidade do pipeline */}
      <div className="card p-4">
        <div className="label-uppercase mb-3">Tempo médio por etapa</div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {etapaStats.filter(e => e.count > 0).map(e => (
            <div key={e.nome} className="flex items-center gap-2 p-2 bg-surface-2 rounded-input border border-border">
              <div className="w-2 h-2 rounded-full shrink-0" style={{ background: e.cor }} />
              <div className="min-w-0">
                <div className="text-[11px] text-gray truncate">{e.nome}</div>
                <div className="text-[13px] font-semibold">
                  {e.diasMedio === 0 ? '<1d' : `${e.diasMedio}d`}
                </div>
              </div>
            </div>
          ))}
        </div>
        {etapaStats.every(e => e.count === 0) && (
          <div className="text-center text-gray text-[12px] py-2">Nenhum lead ativo no pipeline.</div>
        )}
      </div>
    </div>
  )
}
