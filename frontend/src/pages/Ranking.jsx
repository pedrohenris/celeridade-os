/**
 * Ranking.jsx — Dashboard de performance comercial
 * Visível para: admin, socio, diretora_comercial
 * Métricas: leads adquiridos, follow-ups (mensagens / calls / emails),
 *           deals fechados, taxa de conversão, média de follow-up por lead
 */
import { useEffect, useMemo, useState } from 'react'
import { useFiltroLembrado } from '../hooks/useFiltroLembrado.js'
import { supabase } from '../lib/supabase'
import { IconRanking } from '../components/Icons.jsx'
import { useAuth } from '../hooks/useAuth.jsx'

const PERIODOS = [
  { key: 'mes',       label: 'Este mês' },
  { key: 'trimestre', label: 'Trimestre' },
  { key: 'ano',       label: 'Este ano' },
  { key: 'tudo',      label: 'Tudo' },
]

function periodStart(key) {
  const now = new Date()
  if (key === 'mes') return new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
  if (key === 'trimestre') {
    const q = Math.floor(now.getMonth() / 3)
    return new Date(now.getFullYear(), q * 3, 1).toISOString()
  }
  if (key === 'ano') return new Date(now.getFullYear(), 0, 1).toISOString()
  return null // tudo
}

const MEDAL = ['🥇', '🥈', '🥉']
const BADGE_COLORS = {
  admin:              { bg: '#EFF6FF', color: '#2222FF' },
  socio:              { bg: '#F5F3FF', color: '#7C3CFF' },
  diretora_comercial: { bg: '#FFF7ED', color: '#EA580C' },
  vendedor:           { bg: '#F0FDFA', color: '#14B8A6' },
}
const ROLE_LABEL = {
  admin: 'Admin', socio: 'Sócio',
  diretora_comercial: 'Diretora', vendedor: 'Vendedor',
}

function Avatar({ profile }) {
  const initials = profile?.nome
    ? profile.nome.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase()
    : '?'
  if (profile?.avatar_url) {
    return (
      <img
        src={profile.avatar_url}
        alt={profile.nome}
        style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover', border: '2px solid #E3E9F3' }}
      />
    )
  }
  return (
    <div style={{
      width: 40, height: 40, borderRadius: '50%', flexShrink: 0,
      background: 'linear-gradient(135deg, #2222FF, #7C3CFF)',
      color: 'white', display: 'flex', alignItems: 'center',
      justifyContent: 'center', fontSize: 14, fontWeight: 700,
    }}>
      {initials}
    </div>
  )
}

function StatCell({ value, sub, accent = '#11121A' }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 20, fontWeight: 700, color: accent }}>{value ?? 0}</div>
      {sub && <div style={{ fontSize: 10, color: '#94A3B8', marginTop: 1 }}>{sub}</div>}
    </div>
  )
}

function ProgressBar({ value, max, color = '#2222FF' }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0
  return (
    <div style={{ height: 4, borderRadius: 4, background: '#F4F6FA', boxShadow: 'inset 0 1px 2px rgba(31,56,100,0.08)', overflow: 'hidden', width: '100%' }}>
      <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: 4, transition: 'width 0.4s ease' }} />
    </div>
  )
}

export default function Ranking() {
  const { user } = useAuth()
  const [periodo, setPeriodo] = useFiltroLembrado('rank_periodo', 'mes')
  const [loading, setLoading] = useState(true)
  const [profiles, setProfiles]     = useState([])
  const [leads, setLeads]           = useState([])
  const [followups, setFollowups]   = useState([])
  const [deals, setDeals]           = useState([])
  const [prospects, setProspects]   = useState([])
  const [sortBy, setSortBy]         = useState('score')

  useEffect(() => { load() }, [periodo])

  async function load() {
    setLoading(true)
    const since = periodStart(periodo)

    const queries = [
      supabase.from('profiles').select('id, nome, cargo, role, avatar_url, ativo').eq('ativo', true),
      since
        ? supabase.from('leads').select('id, owner_id, status, created_at').gte('created_at', since)
        : supabase.from('leads').select('id, owner_id, status, created_at'),
      since
        ? supabase.from('followups').select('id, lead_id, prospect_id, tipo, realizado, criado_por, created_at').gte('created_at', since)
        : supabase.from('followups').select('id, lead_id, prospect_id, tipo, realizado, criado_por, created_at'),
      since
        ? supabase.from('deals').select('id, lead_id, status, valor, created_at').gte('created_at', since)
        : supabase.from('deals').select('id, lead_id, status, valor, created_at'),
      since
        ? supabase.from('prospects').select('id, subido_por, owner_id, created_at').gte('created_at', since)
        : supabase.from('prospects').select('id, subido_por, owner_id, created_at'),
    ]

    const [p, l, f, d, pr] = await Promise.all(queries)
    setProfiles(p.data ?? [])
    setLeads(l.data ?? [])
    setFollowups(f.data ?? [])
    setDeals(d.data ?? [])
    setProspects(pr.data ?? [])
    setLoading(false)
  }

  // Só mostrar vendedores e diretora_comercial no ranking
  const vendedores = useMemo(
    () => profiles.filter(p => ['vendedor', 'diretora_comercial'].includes(p.role)),
    [profiles]
  )

  // Métricas por usuário
  const stats = useMemo(() => {
    return vendedores.map(p => {
      const uid = p.id
      const leadsAdquiridos   = leads.filter(l => l.owner_id === uid).length
      const prospectsSubidos  = prospects.filter(pr => pr.subido_por === uid).length
      const fuByUser          = followups.filter(f => f.criado_por === uid)
      const mensagens         = fuByUser.filter(f => f.tipo === 'mensagem').length
      const calls             = fuByUser.filter(f => f.tipo === 'call').length
      const emails            = fuByUser.filter(f => f.tipo === 'email').length
      const totalFu           = fuByUser.length

      // Deals do usuário via leads
      const meuLeadIds = new Set(leads.filter(l => l.owner_id === uid).map(l => l.id))
      const meusDeals  = deals.filter(d => meuLeadIds.has(d.lead_id))
      const dealsFechados = meusDeals.filter(d => d.status === 'ganho').length
      const receitaTotal  = meusDeals.filter(d => d.status === 'ganho').reduce((s, d) => s + Number(d.valor || 0), 0)

      // Conversão %
      const dealsFinalizados = meusDeals.filter(d => d.status === 'ganho' || d.status === 'perdido').length
      const taxa = dealsFinalizados > 0 ? Math.round((dealsFechados / dealsFinalizados) * 100) : 0

      // Score ponderado (heurístico)
      const score = leadsAdquiridos * 3 + prospectsSubidos * 2 + dealsFechados * 10 + Math.round(totalFu * 0.5)

      return {
        profile: p,
        leadsAdquiridos,
        prospectsSubidos,
        mensagens,
        calls,
        emails,
        totalFu,
        dealsFechados,
        receitaTotal,
        taxa,
        score,
      }
    })
  }, [vendedores, leads, followups, deals, prospects])

  const sorted = useMemo(() => {
    const s = [...stats]
    const key = {
      score:         (a, b) => b.score - a.score,
      leads:         (a, b) => b.leadsAdquiridos - a.leadsAdquiridos,
      prospects:     (a, b) => b.prospectsSubidos - a.prospectsSubidos,
      followups:     (a, b) => b.totalFu - a.totalFu,
      deals:         (a, b) => b.dealsFechados - a.dealsFechados,
      conversao:     (a, b) => b.taxa - a.taxa,
    }[sortBy] ?? ((a, b) => b.score - a.score)
    return s.sort(key)
  }, [stats, sortBy])

  const maxScore = sorted[0]?.score || 1
  const maxLeads = Math.max(1, ...stats.map(s => s.leadsAdquiridos))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl flex items-center gap-2"><span className="text-yellow"><IconRanking width={20} height={20} /></span> Ranking Comercial</h2>
          <p className="text-sm text-gray mt-1">Performance individual do time de vendas.</p>
        </div>

        {/* Período */}
        <div className="flex gap-1.5 p-1 glass-chip">
          {PERIODOS.map(p => (
            <button
              key={p.key}
              onClick={() => setPeriodo(p.key)}
              className={[
                'px-3 py-1.5 rounded-input text-[12px] font-semibold transition-all',
                periodo === p.key ? 'bg-surface text-blue shadow-card' : 'text-gray hover:text-white',
              ].join(' ')}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Ordenar por */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="label-uppercase">Ordenar por</span>
        {[
          { key: 'score',     label: '⭐ Score' },
          { key: 'leads',     label: '🎯 Leads' },
          { key: 'prospects', label: '📋 Prospects' },
          { key: 'followups', label: '💬 Follow-ups' },
          { key: 'deals',     label: '✅ Fechamentos' },
          { key: 'conversao', label: '📈 Conversão' },
        ].map(opt => (
          <button
            key={opt.key}
            onClick={() => setSortBy(opt.key)}
            className={[
              'px-3 py-1 rounded-pill text-[11px] font-semibold border transition-all',
              sortBy === opt.key
                ? 'bg-blue text-white border-blue'
                : 'bg-surface text-gray border-border hover:border-blue/40 hover:text-white',
            ].join(' ')}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map(i => (
            <div key={i} className="card h-20 animate-pulse" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <div className="card p-12 text-center text-gray text-sm">
          Nenhum vendedor ativo encontrado.
        </div>
      ) : (
        <div className="space-y-3">
          {sorted.map((s, idx) => {
            const badge = BADGE_COLORS[s.profile.role] ?? BADGE_COLORS.vendedor
            return (
              <div
                key={s.profile.id}
                className={['card hover-lift fade-up p-4', idx === 0 ? 'glass-ambar' : idx === 1 ? 'glass-azul' : idx === 2 ? 'glass-roxo' : ''].join(' ')}
                style={{ animationDelay: `${idx * 45}ms` }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  {/* Posição + avatar */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 200, flex: '0 0 auto' }}>
                    <div style={{ fontSize: 20, width: 28, textAlign: 'center' }}>
                      {MEDAL[idx] ?? <span style={{ fontSize: 14, color: '#94A3B8', fontWeight: 700 }}>#{idx + 1}</span>}
                    </div>
                    <Avatar profile={s.profile} />
                    <div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#11121A' }}>
                        {s.profile.nome ?? '—'}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                        <span style={{
                          fontSize: 9, fontWeight: 600, padding: '1px 6px', borderRadius: 100,
                          backgroundColor: badge.bg, color: badge.color,
                        }}>
                          {ROLE_LABEL[s.profile.role] ?? s.profile.role}
                        </span>
                        {s.profile.cargo && (
                          <span style={{ fontSize: 10, color: '#94A3B8' }}>{s.profile.cargo}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Barra de progresso score */}
                  <div style={{ flex: '1 1 120px', minWidth: 100 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 10, color: '#72758A' }}>Score</span>
                      <span style={{ fontSize: 12, fontWeight: 700, color: '#2222FF' }}>{s.score}</span>
                    </div>
                    <ProgressBar value={s.score} max={maxScore} color="#2222FF" />
                  </div>

                  {/* Métricas */}
                  <div style={{ display: 'flex', gap: 20, flex: '0 0 auto', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                    <StatCell value={s.leadsAdquiridos} sub="Leads" accent="#2222FF" />
                    <StatCell value={s.prospectsSubidos} sub="Prospects" accent="#7C3CFF" />
                    <StatCell value={s.mensagens} sub="Mensagens" accent="#14B8A6" />
                    <StatCell value={s.calls} sub="Calls" accent="#FFD000" />
                    <StatCell value={s.emails} sub="Emails" accent="#72758A" />
                    <StatCell value={s.dealsFechados} sub="Fechados" accent="#19C37D" />
                    <StatCell value={`${s.taxa}%`} sub="Conversão" accent={s.taxa >= 30 ? '#19C37D' : '#FF4D6D'} />
                  </div>
                </div>

                {/* Barra de leads */}
                <div style={{ marginTop: 8, paddingLeft: 38 }}>
                  <ProgressBar value={s.leadsAdquiridos} max={maxLeads} color="#2222FF" />
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Legenda score */}
      <div className="card p-4">
        <div className="label-uppercase mb-3">Como o score é calculado</div>
        <div className="flex flex-wrap gap-4 text-[12px] text-gray">
          <span>🎯 Lead adquirido = <strong className="text-white">3 pts</strong></span>
          <span>📋 Prospect subido = <strong className="text-white">2 pts</strong></span>
          <span>✅ Deal fechado = <strong className="text-white">10 pts</strong></span>
          <span>💬 Follow-up = <strong className="text-white">0.5 pts</strong></span>
        </div>
        <p className="text-[11px] text-gray mt-2">
          Follow-ups são rastreados pelo campo <code className="bg-surface-2 px-1 rounded">criado_por</code> na tabela followups.
          Registre follow-ups vinculados ao seu usuário para aparecerem aqui.
        </p>
      </div>
    </div>
  )
}
