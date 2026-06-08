/**
 * MetasTV.jsx — Painel de Metas em Modo TV (fullscreen, tema claro).
 * Layout: topbar + hero (anel) + KPIs + ranking + missão/7 dias + ticker.
 * Dados reais do Supabase, auto-refresh 45s, relógio ao vivo, confetti ao bater meta.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { receitaRecebida } from '../lib/financeiro.js'
import { calcularProgresso, pctMeta, corridaIncentivo, receitaDeals, fmtValor } from '../lib/metas.js'
import '../styles/metasTV.css'

const LOGO_AISTART = 'https://magenta-panther-881806.hostingersite.com/hcgi/platform/api/files/pbc_1380797434/zif407h0oz4u0tc/logo_i6vv2me98n.png'
const MEDALHAS = ['🥇', '🥈', '🥉', '🏅', '🏅']
const CONFETTI = ['#2440ff', '#ffd000', '#17b26a', '#6071ff', '#ef476f']
const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

function iniciais(nome) {
  return (nome ?? '?').split(' ').filter(Boolean).slice(0, 2).map(s => s[0]).join('').toUpperCase()
}
function roleLabel(r) {
  if (r === 'diretora_comercial') return 'Diretora'
  if (r === 'vendedor') return 'Vendedor'
  if (r === 'admin' || r === 'socio') return 'Growth Tech'
  return r ?? '—'
}
function diaStr(d) { return d.toISOString().slice(0, 10) }
function noPeriodo(dataStr, ini, fim) {
  if (!dataStr) return false
  const d = String(dataStr).slice(0, 10)
  if (ini && d < String(ini).slice(0, 10)) return false
  if (fim && d > String(fim).slice(0, 10)) return false
  return true
}
function countdown(fimISO, now) {
  if (!fimISO) return null
  const ms = new Date(fimISO).getTime() - now
  if (ms <= 0) return 'encerrado'
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  if (d > 0) return `${d}d ${h}h`
  return `${h}h ${m}min`
}

export default function MetasTV() {
  const [metas, setMetas] = useState([])
  const [premiacoes, setPremiacoes] = useState([])
  const [incentivos, setIncentivos] = useState([])
  const [premios, setPremios] = useState([])
  const [dados, setDados] = useState({ parcelas: [], movimentacoes: [], deals: [], leads: [], profiles: [] })
  const [now, setNow] = useState(Date.now())
  const [confetti, setConfetti] = useState(false)
  const batidoRef = useRef(new Set())

  async function load() {
    const [mQ, mpQ, iQ, ipQ, parc, mov, deals, leads, profs] = await Promise.all([
      supabase.from('metas').select('*').eq('ativo', true).order('destaque', { ascending: false }).order('ordem'),
      supabase.from('meta_premiacoes').select('*'),
      supabase.from('incentivos').select('*').eq('status', 'ativo').order('created_at', { ascending: false }),
      supabase.from('incentivo_premios').select('*').order('posicao'),
      supabase.from('parcelas').select('valor, data_pagamento, data_vencimento, status'),
      supabase.from('movimentacoes').select('tipo, valor, data, status, pago_por, forma_pagamento, reembolsado, data_reembolso'),
      supabase.from('deals').select('status, valor, lead_id, data_fechamento, created_at'),
      supabase.from('leads').select('id, owner_id, status, created_at'),
      supabase.from('profiles').select('id, nome, avatar_url, role, ativo').eq('ativo', true),
    ])
    setMetas(mQ.data ?? []); setPremiacoes(mpQ.data ?? [])
    setIncentivos(iQ.data ?? []); setPremios(ipQ.data ?? [])
    setDados({
      parcelas: parc.data ?? [], movimentacoes: mov.data ?? [], deals: deals.data ?? [],
      leads: leads.data ?? [], profiles: profs.data ?? [],
    })
  }

  useEffect(() => {
    load()
    const tData = setInterval(load, 45000)
    const tTick = setInterval(() => setNow(Date.now()), 1000)
    return () => { clearInterval(tData); clearInterval(tTick) }
  }, [])

  // Meta destaque (vendas)
  const destaque = useMemo(() => metas.find(m => m.destaque) ?? metas[0] ?? null, [metas])

  // Confetti quando uma meta cruza 100%
  useEffect(() => {
    let bateu = false
    for (const m of metas) {
      if (pctMeta(calcularProgresso(m, dados), m.valor_meta) >= 100 && !batidoRef.current.has(m.id)) {
        batidoRef.current.add(m.id); bateu = true
      }
    }
    if (bateu) { setConfetti(true); setTimeout(() => setConfetti(false), 9000) }
  }, [metas, dados])

  const view = useMemo(() => {
    const relogio = new Date(now)
    if (!destaque) return { relogio, vazio: true }

    const ini = destaque.periodo_inicio
    const fim = destaque.periodo_fim
    const goal = Number(destaque.valor_meta || 0)
    const revenue = calcularProgresso(destaque, dados)
    const percent = pctMeta(revenue, goal)
    const remaining = Math.max(0, goal - revenue)

    // dias restantes do período (mín. 1)
    let diasRestantes = 26
    if (fim) {
      const ms = new Date(`${String(fim).slice(0, 10)}T23:59:59`).getTime() - now
      diasRestantes = Math.max(1, Math.ceil(ms / 86400000))
    }
    const dailyTarget = remaining > 0 ? Math.ceil(remaining / diasRestantes) : 0

    // Premiações
    const prem = premiacoes.filter(p => p.meta_id === destaque.id)
    const bonus = prem[0]
    const team = prem[1]

    // KPIs
    const fimExcl = fim ? diaStr(new Date(new Date(`${String(fim).slice(0, 10)}T00:00:00`).getTime() + 86400000)) : null
    const ganhos = dados.deals.filter(d => d.status === 'ganho' && noPeriodo(d.data_fechamento ?? d.created_at, ini, fim))
    const perdidos = dados.deals.filter(d => d.status === 'perdido' && noPeriodo(d.data_fechamento ?? d.created_at, ini, fim))
    const conversao = (ganhos.length + perdidos.length) > 0 ? Math.round((ganhos.length / (ganhos.length + perdidos.length)) * 100) : 0
    const leadsAtivos = dados.leads.filter(l => !['fechado', 'perdido'].includes(l.status)).length
    const receitaGanhos = ganhos.reduce((s, d) => s + Number(d.valor || 0), 0)
    const avgTicket = ganhos.length > 0 ? Math.round(receitaGanhos / ganhos.length) : 0
    const pace = percent >= 75 ? { l: 'Forte', c: 'mtv-c-green' } : percent >= 35 ? { l: 'Médio', c: 'mtv-c-yellow' } : { l: 'Baixo', c: 'mtv-c-red' }

    // Ranking
    const vendedores = dados.profiles.filter(p => ['vendedor', 'diretora_comercial'].includes(p.role))
    const metasPessoa = metas.filter(m => m.tipo_alvo === 'pessoa')
    let sellers = vendedores.map(p => {
      const value = receitaDeals(dados, ini, fim, p.id)
      const metaPessoa = metasPessoa.find(m => m.alvo_id === p.id)
      const individualGoal = metaPessoa ? Number(metaPessoa.valor_meta) : (vendedores.length ? goal / vendedores.length : goal)
      const pct = individualGoal > 0 ? Math.min(100, Math.round((value / individualGoal) * 100)) : 0
      return { profile: p, value, percent: pct }
    }).sort((a, b) => b.value - a.value)
    const maxSeller = Math.max(1, ...sellers.map(s => s.value))

    // Últimos 7 dias (receita recebida por dia)
    const last7 = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - i))
      const ds = diaStr(d)
      const next = diaStr(new Date(d.getTime() + 86400000))
      const value = receitaRecebida(dados.parcelas, dados.movimentacoes, ds, next)
      const label = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
      return { label, value }
    })
    const maxDay = Math.max(1, ...last7.map(d => d.value))

    // Incentivos para o ticker
    const incs = incentivos.map(inc => {
      const corrida = corridaIncentivo(inc, dados)
      const lider = corrida[0]
      const premio = premios.find(p => p.incentivo_id === inc.id && p.posicao === 1)
      return {
        titulo: inc.titulo,
        lider: lider && lider.valor > 0 ? lider.profile.nome : '—',
        premio: premio?.valor ? brl.format(premio.valor) : (premio?.titulo ?? ''),
        cd: countdown(inc.janela_fim, now),
      }
    })

    return {
      relogio, vazio: false, goal, revenue, percent, remaining, dailyTarget,
      bonus, team, conversao, leadsAtivos, avgTicket, pace,
      sellers: sellers.slice(0, 5), maxSeller, last7, maxDay, incs,
      eyebrow: destaque.titulo,
    }
  }, [destaque, dados, metas, premiacoes, incentivos, premios, now])

  function toggleFull() {
    if (document.fullscreenElement) document.exitFullscreen?.()
    else document.documentElement.requestFullscreen?.()
  }

  // Anel
  const C = 2 * Math.PI * 140
  const ringOffset = view.vazio ? C : C - (Math.min(100, view.percent) / 100) * C

  return (
    <div className="mtv-app">
      {confetti && (
        <div className="mtv-confetti">
          {Array.from({ length: 80 }).map((_, i) => (
            <i key={i} style={{
              left: `${Math.random() * 100}%`, background: CONFETTI[i % CONFETTI.length],
              animationDuration: `${2.5 + Math.random() * 2.5}s`, animationDelay: `${Math.random() * 1.5}s`,
              borderRadius: i % 2 ? '50%' : '2px',
            }} />
          ))}
        </div>
      )}

      <div className="mtv-viewport">
        <div className="mtv-tv">
          {/* Topbar */}
          <header className="mtv-topbar">
            <div className="mtv-logo"><img src={LOGO_AISTART} alt="AI Start" /></div>
            <div className="mtv-htitle">
              <h1>Metas &amp; KPIs</h1>
              <p>Painel comercial em tempo real — atualiza automaticamente.</p>
            </div>
            <div className="mtv-clock">
              <strong>{view.relogio.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</strong>
              <span>{view.relogio.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}</span>
            </div>
          </header>

          {view.vazio ? (
            <main className="mtv-main"><section className="mtv-card mtv-hero"><div className="mtv-hc"><h2>Nenhuma meta ativa</h2><div className="mtv-subtitle">Cadastre uma meta em destaque no ERP para exibir aqui.</div></div></section></main>
          ) : (
            <main className="mtv-main">
              {/* Hero */}
              <section className="mtv-card mtv-hero">
                <div className="mtv-ring-wrap">
                  <div className="mtv-ring">
                    <svg viewBox="0 0 320 320">
                      <defs>
                        <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#2440ff" />
                          <stop offset="60%" stopColor="#6071ff" />
                          <stop offset="100%" stopColor="#ffd000" />
                        </linearGradient>
                      </defs>
                      <circle className="bg" cx="160" cy="160" r="140" />
                      <circle className="fg" cx="160" cy="160" r="140" strokeDasharray={C} strokeDashoffset={ringOffset} />
                    </svg>
                    <div className="mtv-ring-center">
                      <strong>{view.percent}%</strong>
                      <span>da meta batida</span>
                    </div>
                  </div>
                </div>

                <div className="mtv-hc">
                  <div className="mtv-eyebrow">🏆 {view.eyebrow}</div>
                  <h2>Vendas virando placar.</h2>
                  <div className="mtv-subtitle">Receita recebida do time comercial no período.</div>

                  <div className="mtv-money">
                    <strong>{brl.format(view.revenue)}</strong>
                    <span>receita recebida</span>
                  </div>

                  <div className={`mtv-remaining ${view.remaining <= 0 ? 'ok' : ''}`}>
                    {view.remaining > 0 ? `⚡ Faltam ${brl.format(view.remaining)} para bater a meta` : '🚀 Meta batida! Hora de subir a régua.'}
                  </div>

                  <div className="mtv-rewards">
                    <div className="mtv-reward">
                      <label>{view.bonus?.titulo ?? 'Bonificação líder'}</label>
                      <strong>{view.bonus?.valor ? brl.format(view.bonus.valor) : '—'}</strong>
                    </div>
                    <div className="mtv-reward">
                      <label>{view.team?.titulo ?? 'Brinde da equipe'}</label>
                      <strong>{view.team?.valor ? brl.format(view.team.valor) : (view.team?.descricao ? '🎁' : '—')}</strong>
                    </div>
                    <div className="mtv-reward">
                      <label>Ritmo ideal por dia</label>
                      <strong>{view.dailyTarget > 0 ? `${brl.format(view.dailyTarget)}/dia` : '✓'}</strong>
                    </div>
                  </div>
                </div>
              </section>

              {/* KPIs */}
              <aside className="mtv-card mtv-kpis">
                <div className="mtv-kpi"><label>📈 Conversão</label><strong className="mtv-c-green">{view.conversao}%</strong><small>ganhos ÷ finalizados</small></div>
                <div className="mtv-kpi"><label>💬 Leads ativos</label><strong className="mtv-c-blue">{view.leadsAtivos}</strong><small>em negociação</small></div>
                <div className="mtv-kpi"><label>🚀 Ticket médio</label><strong className="mtv-c-yellow">{brl.format(view.avgTicket)}</strong><small>contratos ganhos</small></div>
                <div className="mtv-kpi"><label>⚡ Ritmo</label><strong className={view.pace.c}>{view.pace.l}</strong><small>status de aceleração</small></div>
              </aside>

              {/* Ranking */}
              <section className="mtv-card mtv-lb">
                <div className="mtv-shead"><h3>🥇 Ranking de vendedores</h3><div className="mtv-live">● Ao vivo</div></div>
                <div className="mtv-sellers">
                  {view.sellers.length === 0 && <div className="mtv-subtitle">Sem vendas no período.</div>}
                  {view.sellers.map((s, i) => (
                    <article key={s.profile.id} className={`mtv-seller ${i === 0 ? 'first' : ''}`} style={{ '--w': `${Math.max(6, Math.round((s.value / view.maxSeller) * 100))}%` }}>
                      <div className="mtv-medal">{MEDALHAS[i] ?? (i + 1)}</div>
                      <div className="mtv-avatar">{s.profile.avatar_url ? <img src={s.profile.avatar_url} alt="" /> : iniciais(s.profile.nome)}</div>
                      <div className="mtv-sinfo">
                        <strong>{s.profile.nome}</strong>
                        <span>{roleLabel(s.profile.role)}</span>
                      </div>
                      <div className="mtv-smeta">
                        <label>Receita</label>
                        <strong>{brl.format(s.value)}</strong>
                      </div>
                      <div className="mtv-smeta">
                        <label>Meta individual</label>
                        <strong>{s.percent}%</strong>
                        <div className="mtv-minibar"><span style={{ '--p': `${s.percent}%` }} /></div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              {/* Side: missão + 7 dias */}
              <section className="mtv-side">
                <div className="mtv-card mtv-mission">
                  <h3>Missão do dia</h3>
                  <p>Nada de lead mofando.</p>
                  <div className="mtv-goalbox">
                    <div>
                      <span>Meta mínima de hoje</span>
                      <strong>{view.dailyTarget > 0 ? brl.format(view.dailyTarget) : 'Meta batida 🎉'}</strong>
                    </div>
                    <button className="mtv-btn" onClick={toggleFull}>Modo ataque</button>
                  </div>
                </div>

                <div className="mtv-card mtv-history">
                  <h3>Últimos 7 dias</h3>
                  <div className="mtv-days">
                    {view.last7.map((d, i) => (
                      <div key={i} className="mtv-day" title={`${d.label}: ${brl.format(d.value)}`}>
                        <span>{d.label}</span>
                        <i style={{ '--h': `${Math.max(10, Math.round((d.value / view.maxDay) * 100))}%` }} />
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </main>
          )}

          {/* Footer ticker */}
          <footer className="mtv-footer">
            <div className="mtv-ticker">
              <span>
                {!view.vazio && <>⚡ <b>Radar:</b> faltam {brl.format(view.remaining)} para a meta &nbsp;&nbsp;•&nbsp;&nbsp;</>}
                {(view.incs ?? []).map((inc, i) => (
                  <span key={i} style={{ padding: 0 }}>
                    🏁 <b>{inc.titulo}</b> — líder: {inc.lider}{inc.premio ? ` • prêmio ${inc.premio}` : ''}{inc.cd ? ` • encerra em ${inc.cd}` : ''} &nbsp;&nbsp;•&nbsp;&nbsp;
                  </span>
                ))}
                📡 Celeridade OS • powered by AI Start
              </span>
            </div>
            <div className="mtv-fright">
              <div className="mtv-status">● online</div>
              <button className="mtv-full" onClick={toggleFull}>Tela cheia</button>
            </div>
          </footer>
        </div>
      </div>
    </div>
  )
}
