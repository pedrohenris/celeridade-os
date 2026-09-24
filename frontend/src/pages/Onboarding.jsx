import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import MetricCard from '../components/MetricCard.jsx'
import OnboardingModal from '../components/OnboardingModal.jsx'
import FichaDoCliente from '../components/FichaDoCliente.jsx'
import { toast } from '../lib/toast'
import { hojeISO } from '../lib/datas'

const STATUS_BADGE = {
  ativo:      'bg-blue/15 text-blue-light',
  concluido:  'bg-green/15 text-green',
  pausado:    'bg-yellow/15 text-yellow',
  cancelado:  'bg-red/15 text-red',
}

function diasRestantes(dataInicio, slaDias) {
  if (!dataInicio || !slaDias) return null
  const prazo = new Date(dataInicio)
  prazo.setDate(prazo.getDate() + slaDias)
  return Math.ceil((prazo.getTime() - Date.now()) / 86_400_000)
}

export default function Onboarding() {
  const [onboardings, setOnboardings] = useState([])
  const [etapas, setEtapas] = useState([])
  const [loading, setLoading] = useState(true)
  const [expandido, setExpandido] = useState({})
  const [editModal, setEditModal] = useState({ open: false, onboarding: null })
  const [links, setLinks] = useState([])
  const [anexos, setAnexos] = useState([])

  async function excluirOnboarding(o) {
    if (!confirm(`Excluir o onboarding de "${o.cliente ?? 'cliente'}"? As etapas também serão removidas. O deal e o contrato não são afetados.`)) return
    // remove etapas primeiro (seguro independente de cascade)
    await supabase.from('onboarding_etapas').delete().eq('onboarding_id', o.id)
    const { error } = await supabase.from('onboardings').delete().eq('id', o.id)
    if (error) return toast.error(`Falha ao excluir: ${error.message}`)
    toast.success('Onboarding excluído')
    load()
  }

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    // Os links e anexos trazem o que o CLIENTE preencheu. Vêm junto porque
    // são poucos por empresa e evitam uma consulta por cartão expandido.
    const [oQ, eQ, lQ, aQ] = await Promise.all([
      supabase.from('onboardings').select('*').order('created_at', { ascending: false }),
      supabase.from('onboarding_etapas').select('*').order('ordem'),
      supabase.from('onboarding_links').select('*').not('onboarding_id', 'is', null),
      supabase.from('onboarding_anexos').select('id,nome,path,mime,tamanho,categoria,onboarding_id').order('created_at'),
    ])
    setOnboardings(oQ.data ?? [])
    setEtapas(eQ.data ?? [])
    setLinks(lQ.data ?? [])
    setAnexos(aQ.data ?? [])
    setLoading(false)
  }

  const linkPorOnb = useMemo(
    () => Object.fromEntries(links.map((l) => [l.onboarding_id, l])),
    [links],
  )
  const anexosPorOnb = useMemo(() => {
    const m = {}
    for (const a of anexos) (m[a.onboarding_id] ??= []).push(a)
    return m
  }, [anexos])

  const etapasPorOnb = useMemo(() => {
    const m = {}
    for (const e of etapas) (m[e.onboarding_id] ??= []).push(e)
    return m
  }, [etapas])

  // Métricas por onboarding
  const enriquecidos = useMemo(() => onboardings.map(o => {
    const ets = etapasPorOnb[o.id] ?? []
    const total = ets.length
    const feitas = ets.filter(e => e.concluido).length
    const pct = total ? Math.round((feitas / total) * 100) : 0
    const dias = diasRestantes(o.data_inicio, o.sla_dias)
    const concluido = o.status === 'concluido' || (total > 0 && feitas === total)
    const atrasado = !concluido && dias !== null && dias < 0
    const emRisco = !concluido && dias !== null && dias >= 0 && dias <= 2
    return { ...o, ets, total, feitas, pct, dias, concluido, atrasado, emRisco }
  }), [onboardings, etapasPorOnb])

  const kpis = useMemo(() => {
    const ativos = enriquecidos.filter(o => !o.concluido && o.status !== 'cancelado')
    const concluidos = enriquecidos.filter(o => o.concluido).length
    const atrasados = enriquecidos.filter(o => o.atrasado).length
    const pctMedio = ativos.length
      ? Math.round(ativos.reduce((s, o) => s + o.pct, 0) / ativos.length)
      : 0
    return { ativos: ativos.length, concluidos, atrasados, pctMedio }
  }, [enriquecidos])

  async function toggleEtapa(etapa) {
    const novo = !etapa.concluido
    setEtapas(prev => prev.map(e => e.id === etapa.id ? { ...e, concluido: novo, data_conclusao: novo ? hojeISO() : null } : e))
    const { error } = await supabase.from('onboarding_etapas')
      .update({ concluido: novo, data_conclusao: novo ? hojeISO() : null })
      .eq('id', etapa.id)
    if (error) toast.error('Falha ao atualizar etapa')
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display font-bold text-xl">Onboarding</h2>
        <p className="text-sm text-gray">Acompanhamento de implantação por cliente — progresso, SLA e alertas de prazo.</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard label="Onboardings ativos" value={kpis.ativos} accent="blue" hint="Em andamento" />
        <MetricCard label="Conclusão média" value={`${kpis.pctMedio}%`} accent={kpis.pctMedio >= 60 ? 'green' : 'yellow'} hint="Dos ativos" />
        <MetricCard label="Atrasados" value={kpis.atrasados} accent={kpis.atrasados > 0 ? 'red' : 'green'} hint="Passaram do SLA" />
        <MetricCard label="Concluídos" value={kpis.concluidos} accent="green" hint="Finalizados" />
      </div>

      {loading ? (
        <div className="card h-64 animate-pulse" />
      ) : enriquecidos.length === 0 ? (
        <div className="card p-12 text-center text-gray text-sm">
          <div className="flex justify-center mb-2 text-gray/50"><svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" /><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z" /><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" /></svg></div>
          Nenhum onboarding ainda. Eles são criados automaticamente ao fechar um deal como ganho.
        </div>
      ) : (
        <div className="space-y-3">
          {enriquecidos.map(o => {
            const aberto = expandido[o.id]
            const barCor = o.concluido ? '#0FA968' : o.atrasado ? '#E9385C' : o.emRisco ? '#E08600' : '#2222FF'
            const tint = o.concluido ? 'glass-verde' : o.atrasado ? 'glass-vermelho' : o.emRisco ? 'glass-ambar' : ''
            return (
              <div key={o.id} className={`card ${tint} hover-lift p-4`}>
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display font-bold text-[15px]">{o.cliente ?? 'Cliente'}</h3>
                      <span className={`badge text-[11px] ${STATUS_BADGE[o.status] ?? 'bg-surface-2 text-gray'}`}>{o.status}</span>
                      {o.atrasado && <span className="badge text-[11px] bg-red/15 text-red inline-flex items-center gap-1"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg> Atrasado</span>}
                      {o.emRisco && <span className="badge text-[11px] bg-yellow/15 text-yellow inline-flex items-center gap-1"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg> Vence em {o.dias}d</span>}
                      {o.concluido && <span className="badge text-[11px] bg-green/15 text-green inline-flex items-center gap-1"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg> Completo</span>}
                    </div>
                    <div className="text-[11px] text-gray mt-1">
                      {o.feitas}/{o.total} etapas
                      {o.sla_dias ? ` · SLA ${o.sla_dias} dias` : ''}
                      {o.dias !== null && !o.concluido ? ` · ${o.dias < 0 ? `${Math.abs(o.dias)}d atrasado` : `${o.dias}d restantes`}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="font-display font-bold text-lg" style={{ color: barCor }}>{o.pct}%</div>
                    </div>
                    {o.total > 0 && (
                      <button onClick={() => setExpandido(e => ({ ...e, [o.id]: !e[o.id] }))}
                        className="text-[11px] text-gray hover:text-blue">
                        {aberto ? '− ocultar' : '+ etapas'}
                      </button>
                    )}
                    <button onClick={() => setEditModal({ open: true, onboarding: o })}
                      className="text-[11px] text-gray hover:text-blue">
                      Editar
                    </button>
                    <button onClick={() => excluirOnboarding(o)}
                      className="text-[11px] text-gray hover:text-red">
                      Excluir
                    </button>
                  </div>
                </div>

                {/* Barra de progresso */}
                <div className="h-2 rounded-full bg-surface-2 overflow-hidden mt-3">
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${o.pct}%`, background: barCor }} />
                </div>

                {/* Etapas */}
                {aberto && (
                  <div className="mt-3 space-y-1.5 border-t border-border pt-3">
                    {o.ets.map(e => (
                      <button
                        key={e.id}
                        onClick={() => toggleEtapa(e)}
                        className="w-full flex items-center gap-2.5 text-left py-1 group"
                      >
                        <span className={[
                          'w-4 h-4 rounded border-2 shrink-0 flex items-center justify-center',
                          e.concluido ? 'bg-green border-green' : 'border-border group-hover:border-green',
                        ].join(' ')}>
                          {e.concluido && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
                        </span>
                        <span className={['text-[12px] flex-1', e.concluido ? 'text-gray line-through' : 'text-[#11121A]'].join(' ')}>
                          {e.titulo}
                        </span>
                        {e.data_conclusao && <span className="text-[10px] text-gray">{new Date(`${e.data_conclusao}T00:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}</span>}
                      </button>
                    ))}

                    <FichaDoCliente link={linkPorOnb[o.id]} anexos={anexosPorOnb[o.id] ?? []} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      <OnboardingModal
        open={editModal.open}
        onboarding={editModal.onboarding}
        onClose={() => setEditModal({ open: false, onboarding: null })}
        onSaved={load}
      />
    </div>
  )
}
