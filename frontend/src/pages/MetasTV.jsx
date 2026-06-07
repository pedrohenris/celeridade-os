/**
 * MetasTV.jsx — Painel de Metas em Modo TV (fullscreen, 24h).
 * Auto-refresh dos dados + relógio/countdown ao vivo + confetti ao bater meta.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import {
  calcularProgresso, pctMeta, corridaIncentivo, receitaDeals,
  fmtValor, METRICA_LABEL,
} from '../lib/metas.js'
import '../styles/metasTV.css'

const LOGO_CELERIDADE = 'https://magenta-panther-881806.hostingersite.com/hcgi/platform/api/files/pbc_1380797434/6tfyuqbiia81hob/logotipo_celeridade_jhek0afvbq.png'
const LOGO_AISTART = 'https://magenta-panther-881806.hostingersite.com/hcgi/platform/api/files/pbc_1380797434/zif407h0oz4u0tc/logo_i6vv2me98n.png'
const MEDALHA = ['🥇', '🥈', '🥉']
const CONFETTI_CORES = ['#2222FF', '#FFD000', '#19C37D', '#7C3CFF', '#FF4D6D']

function iniciais(nome) {
  return (nome ?? '?').split(' ').filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase()
}
function countdown(fimISO, now) {
  if (!fimISO) return 'sem prazo'
  const ms = new Date(fimISO).getTime() - now
  if (ms <= 0) return 'Encerrado'
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000)
  const m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000)
  if (d > 0) return `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function Ring({ pct, cor }) {
  const r = 130, c = 2 * Math.PI * r
  const off = c - (Math.min(pct, 100) / 100) * c
  return (
    <div className="mtv-ring-wrap">
      <svg width="300" height="300" viewBox="0 0 300 300" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="150" cy="150" r={r} fill="none" stroke="rgba(255,255,255,.10)" strokeWidth="22" />
        <circle cx="150" cy="150" r={r} fill="none" stroke={cor} strokeWidth="22" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={off} style={{ transition: 'stroke-dashoffset 1s ease' }} />
      </svg>
      <div className="mtv-ring-center">
        <div className="mtv-ring-pct" style={{ color: cor }}>{pct}%</div>
        <div className="mtv-ring-lbl">da meta</div>
      </div>
    </div>
  )
}

export default function MetasTV() {
  const [metas, setMetas] = useState([])
  const [premiacoes, setPremiacoes] = useState([])
  const [incentivos, setIncentivos] = useState([])
  const [premios, setPremios] = useState([])
  const [vencedores, setVencedores] = useState([])
  const [dados, setDados] = useState({ parcelas: [], movimentacoes: [], deals: [], leads: [], profiles: [], setores: [] })
  const [now, setNow] = useState(Date.now())
  const [confetti, setConfetti] = useState(false)
  const batidoRef = useRef(new Set())

  async function load() {
    const [mQ, mpQ, iQ, ipQ, ivQ, parc, mov, deals, leads, profs, set] = await Promise.all([
      supabase.from('metas').select('*').eq('ativo', true).order('destaque', { ascending: false }).order('ordem'),
      supabase.from('meta_premiacoes').select('*'),
      supabase.from('incentivos').select('*').eq('status', 'ativo').order('created_at', { ascending: false }),
      supabase.from('incentivo_premios').select('*').order('posicao'),
      supabase.from('incentivo_vencedores').select('*'),
      supabase.from('parcelas').select('valor, data_pagamento, status'),
      supabase.from('movimentacoes').select('tipo, valor, data'),
      supabase.from('deals').select('status, valor, lead_id, data_fechamento, created_at'),
      supabase.from('leads').select('id, owner_id, created_at'),
      supabase.from('profiles').select('id, nome, avatar_url, role, ativo').eq('ativo', true),
      supabase.from('setores').select('id, nome'),
    ])
    setMetas(mQ.data ?? []); setPremiacoes(mpQ.data ?? [])
    setIncentivos(iQ.data ?? []); setPremios(ipQ.data ?? []); setVencedores(ivQ.data ?? [])
    setDados({
      parcelas: parc.data ?? [], movimentacoes: mov.data ?? [], deals: deals.data ?? [],
      leads: leads.data ?? [], profiles: profs.data ?? [], setores: set.data ?? [],
    })
  }

  useEffect(() => {
    load()
    const tData = setInterval(load, 45000)   // refresh dados
    const tTick = setInterval(() => setNow(Date.now()), 1000) // relógio/countdown
    return () => { clearInterval(tData); clearInterval(tTick) }
  }, [])

  const profileById = useMemo(() => Object.fromEntries(dados.profiles.map(p => [p.id, p])), [dados.profiles])
  const setorById = useMemo(() => Object.fromEntries(dados.setores.map(s => [s.id, s])), [dados.setores])

  const destaque = metas.find(m => m.destaque) ?? metas[0]
  const outras = metas.filter(m => m !== destaque)

  // Leaderboard: receita de deals ganhos por vendedor no período da meta destaque
  const leaderboard = useMemo(() => {
    if (!destaque) return []
    return dados.profiles
      .filter(p => ['vendedor', 'diretora_comercial'].includes(p.role))
      .map(p => ({ profile: p, valor: receitaDeals(dados, destaque.periodo_inicio, destaque.periodo_fim, p.id) }))
      .sort((a, b) => b.valor - a.valor).slice(0, 6)
  }, [dados, destaque])

  // Dispara confetti quando alguma meta cruza 100%
  useEffect(() => {
    let bateu = false
    for (const m of metas) {
      if (pctMeta(calcularProgresso(m, dados), m.valor_meta) >= 100 && !batidoRef.current.has(m.id)) {
        batidoRef.current.add(m.id); bateu = true
      }
    }
    if (bateu) { setConfetti(true); setTimeout(() => setConfetti(false), 9000) }
  }, [metas, dados])

  const relogio = new Date(now)
  const destAtual = destaque ? calcularProgresso(destaque, dados) : 0
  const destPct = destaque ? pctMeta(destAtual, destaque.valor_meta) : 0
  const destFalta = destaque ? Math.max(0, Number(destaque.valor_meta) - destAtual) : 0
  const destPrem = destaque ? premiacoes.filter(p => p.meta_id === destaque.id) : []

  return (
    <div className="mtv-app">
      {confetti && (
        <div className="mtv-confetti">
          {Array.from({ length: 80 }).map((_, i) => (
            <i key={i} style={{
              left: `${Math.random() * 100}%`,
              background: CONFETTI_CORES[i % CONFETTI_CORES.length],
              animationDuration: `${2.5 + Math.random() * 2.5}s`,
              animationDelay: `${Math.random() * 1.5}s`,
              borderRadius: i % 2 ? '50%' : '2px',
            }} />
          ))}
        </div>
      )}

      <div className="mtv-wrap">
        {/* Topo */}
        <div className="mtv-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <img src={LOGO_CELERIDADE} alt="Celeridade" />
            <div>
              <div className="mtv-title">Metas & KPIs</div>
              <div className="mtv-sub">Painel ao vivo · atualiza automaticamente</div>
            </div>
          </div>
          <div className="mtv-clock">
            {relogio.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            <small>{relogio.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</small>
          </div>
        </div>

        {!destaque ? (
          <div className="mtv-card"><div className="mtv-empty">Nenhuma meta cadastrada ainda.</div></div>
        ) : (
          <div className="mtv-grid">
            {/* HERO — meta destaque */}
            <div className="mtv-hero">
              <Ring pct={destPct} cor={destaque.cor} />
              <div>
                <h2>{destaque.icone} {destaque.titulo}</h2>
                <div className="mtv-big" style={{ color: destaque.cor }}>{fmtValor(destAtual, destaque.unidade)}</div>
                <div className="mtv-of">de {fmtValor(destaque.valor_meta, destaque.unidade)} · {METRICA_LABEL[destaque.metrica]}</div>
                {destFalta > 0
                  ? <div className="mtv-falta">⚡ Faltam {fmtValor(destFalta, destaque.unidade)} para bater a meta!</div>
                  : <div className="mtv-falta" style={{ color: 'var(--g)' }}>🎉 Meta batida! Parabéns, time!</div>}
                {destPrem.length > 0 && (
                  <div className="mtv-prizes">
                    {destPrem.map(p => (
                      <span key={p.id} className="mtv-prize">
                        🎁 {p.titulo}{p.valor ? <> · <b>{fmtValor(p.valor, 'R$')}</b></> : ''}{p.beneficiario ? ` (${p.beneficiario})` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Ranking */}
            <div className="mtv-card">
              <h3 className="mtv-card-title">🏅 Ranking de vendedores</h3>
              <div className="mtv-rank">
                {leaderboard.length === 0 && <div className="mtv-empty">Sem vendas no período.</div>}
                {leaderboard.map((r, i) => (
                  <div key={r.profile.id} className={`mtv-rank-item ${i === 0 ? 'top' : ''}`}>
                    <div className="mtv-medal">{MEDALHA[i] ?? (i + 1)}</div>
                    <div className="mtv-av">
                      {r.profile.avatar_url ? <img src={r.profile.avatar_url} alt="" /> : iniciais(r.profile.nome)}
                    </div>
                    <div>
                      <div className="mtv-rank-name">{r.profile.nome}</div>
                      <div className="mtv-rank-sub">{r.profile.role === 'diretora_comercial' ? 'Diretora' : 'Vendedor'}</div>
                    </div>
                    <div className="mtv-rank-val">{fmtValor(r.valor, 'R$')}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Incentivos ao vivo */}
            <div className="mtv-card" style={{ gridColumn: '1 / -1' }}>
              <h3 className="mtv-card-title">⚡ Incentivos relâmpago — corrida ao vivo</h3>
              {incentivos.length === 0 ? (
                <div className="mtv-empty">Nenhum incentivo ativo no momento.</div>
              ) : incentivos.map(inc => {
                const corrida = corridaIncentivo(inc, dados).slice(0, 5)
                const max = Math.max(inc.alvo_quantidade || 1, ...corrida.map(c => c.valor), 1)
                const incPremios = premios.filter(p => p.incentivo_id === inc.id)
                const incVenc = vencedores.filter(v => v.incentivo_id === inc.id)
                return (
                  <div key={inc.id} className="mtv-inc">
                    <div className="mtv-inc-head">
                      <div>
                        <div className="mtv-inc-title">{inc.titulo}</div>
                        <div className="mtv-inc-prizes">
                          {incPremios.map(p => (
                            <span key={p.id} className="mtv-chip">
                              {MEDALHA[p.posicao - 1] ?? `${p.posicao}º`} {p.valor ? fmtValor(p.valor, 'R$') : p.titulo}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="mtv-inc-cd">⏱ {countdown(inc.janela_fim, now)}</div>
                    </div>
                    <div className="mtv-race">
                      {corrida.map((c, i) => {
                        const venc = incVenc.find(v => v.profile_id === c.profile.id)
                        const pct = Math.round((c.valor / max) * 100)
                        return (
                          <div key={c.profile.id} className="mtv-race-row">
                            <span style={{ fontSize: 18, textAlign: 'center' }}>{MEDALHA[i] ?? (i + 1)}</span>
                            <span className="mtv-race-name">
                              {c.profile.nome} {venc && <span className="mtv-winner">🏆</span>}
                            </span>
                            <div className="mtv-race-bar">
                              <div className="mtv-race-fill" style={{
                                width: `${Math.max(pct, 8)}%`,
                                background: venc ? 'linear-gradient(90deg,#FFD000,#19C37D)' : (i === 0 ? '#7C3CFF' : '#5a47a8'),
                              }}>{c.valor}</div>
                            </div>
                          </div>
                        )
                      })}
                      {corrida.length === 0 && <div className="mtv-empty">Sem participantes ainda.</div>}
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Outras metas */}
            {outras.length > 0 && (
              <div className="mtv-card">
                <h3 className="mtv-card-title">🎯 Outras metas</h3>
                <div className="mtv-mini">
                  {outras.map(m => {
                    const a = calcularProgresso(m, dados), pct = pctMeta(a, m.valor_meta)
                    let alvo = m.tipo_alvo === 'pessoa' ? profileById[m.alvo_id]?.nome
                      : m.tipo_alvo === 'setor' ? setorById[m.alvo_id]?.nome : null
                    return (
                      <div key={m.id} className="mtv-mini-item">
                        <div className="mtv-mini-top">
                          <span>{m.icone} {m.titulo}{alvo ? ` · ${alvo}` : ''}</span>
                          <span style={{ color: m.cor }}>{fmtValor(a, m.unidade)} / {fmtValor(m.valor_meta, m.unidade)} ({pct}%)</span>
                        </div>
                        <div className="mtv-mini-bar"><div style={{ width: `${pct}%`, height: '100%', borderRadius: 999, background: m.cor, transition: 'width 1s ease' }} /></div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* KPIs de caixa */}
            <div className="mtv-card" style={outras.length > 0 ? {} : { gridColumn: '1 / -1' }}>
              <h3 className="mtv-card-title">💰 Caixa do período</h3>
              <div className="mtv-kpis">
                {(() => {
                  const ini = destaque.periodo_inicio, fim = destaque.periodo_fim
                  const receita = calcularProgresso({ fonte: 'auto', metrica: 'receita_recebida', periodo_inicio: ini, periodo_fim: fim }, dados)
                  const saldo = calcularProgresso({ fonte: 'auto', metrica: 'saldo_caixa', periodo_inicio: ini, periodo_fim: fim }, dados)
                  const fechados = calcularProgresso({ fonte: 'auto', metrica: 'deals_fechados', tipo_alvo: 'metrica', periodo_inicio: ini, periodo_fim: fim }, dados)
                  return (
                    <>
                      <div className="mtv-kpi"><div className="v" style={{ color: 'var(--g)' }}>{fmtValor(receita, 'R$')}</div><div className="l">Receita recebida</div></div>
                      <div className="mtv-kpi"><div className="v" style={{ color: saldo >= 0 ? 'var(--b)' : 'var(--r)' }}>{fmtValor(saldo, 'R$')}</div><div className="l">Saldo em caixa</div></div>
                      <div className="mtv-kpi"><div className="v" style={{ color: 'var(--y)' }}>{fechados}</div><div className="l">Contratos fechados</div></div>
                      <div className="mtv-kpi"><div className="v" style={{ color: 'var(--p)' }}>{incentivos.length}</div><div className="l">Incentivos ativos</div></div>
                    </>
                  )
                })()}
              </div>
            </div>
          </div>
        )}

        <div className="mtv-foot">
          <span>Celeridade OS</span> · powered by <img src={LOGO_AISTART} alt="AI Start" />
        </div>
      </div>
    </div>
  )
}
