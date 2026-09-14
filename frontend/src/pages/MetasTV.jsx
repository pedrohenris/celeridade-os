/**
 * MetasTV.jsx — Painel Geral (modo TV / kiosk).
 *
 * Fica numa TV da sala o dia inteiro, sem ninguém interagir. Isso define tudo:
 *   · palco fixo 1600×900 escalado para a tela, para nunca haver rolagem;
 *   · nada é clicável — quem olha está a três metros de distância;
 *   · os números se recarregam sozinhos e um holofote circula pelos blocos,
 *     porque painel parado vira papel de parede e some da atenção.
 *
 * Regra que vale a pena manter: bloco sem fonte de dado mostra que está sem
 * fonte. Nunca preencher com número plausível — numa TV da empresa isso vira
 * decisão errada tomada de longe.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { carregarPainel } from '../lib/painelOperacao.js'
import { getIGProfile } from '../lib/metaGraph.js'
import { hojeISO } from '../lib/datas'

/* ── constantes (todas no topo: usadas dentro dos componentes abaixo) ────── */

const LOGO_AISTART = '/aistart.png'

const CORES = {
  fundo:    '#EDECE8',
  cartao:   '#FFFFFF',
  tinta:    '#14161A',
  tinta2:   '#6B7280',
  tinta3:   '#9CA3AF',
  escuro:   '#14161A',
  sage:     '#A9D6C8',
  sageEsc:  '#2E6B5C',
  creme:    '#F3E7CC',
  alerta:   '#E4573D',
}

const LEADS_CHAMA   = 15    // acima disso o funil está pegando fogo
const LEADS_GELO    = 3     // abaixo disso está esfriando

const MS_HOLOFOTE = 6000    // troca de bloco em destaque
const MS_DADOS    = 60000   // recarga dos números
// O perfil do IG bate na API da Meta, que tem limite por hora. A cada minuto
// seria desperdício: seguidor não muda nesse ritmo. 10 min = 6 chamadas/hora.
const MS_INSTAGRAM = 600000
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']

const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
const hoje = () => hojeISO()

function somaDias(d, n) {
  const x = new Date(d); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10)
}

function iniciais(nome) {
  return String(nome ?? '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase()
}

/** Cor estável por pessoa — o mesmo rosto sem foto sempre no mesmo tom. */
function corDeNome(nome) {
  const paleta = ['#2E6B5C', '#B4643C', '#3D5A80', '#7C5295', '#8A6D3B', '#4A6B2A']
  let h = 0
  for (const c of String(nome ?? '')) h = (h * 31 + c.charCodeAt(0)) % 997
  return paleta[h % paleta.length]
}


/* ── peças visuais ──────────────────────────────────────────────────────── */

function Rosto({ pessoa, tam = 38, borda = '#FFFFFF' }) {
  if (!pessoa) return null
  const estilo = {
    width: tam, height: tam, borderRadius: '50%', flexShrink: 0,
    border: `2px solid ${borda}`, objectFit: 'cover',
    boxShadow: '0 2px 6px rgba(20,22,26,0.14)',
  }
  if (pessoa.avatar_url) return <img src={pessoa.avatar_url} alt={pessoa.nome} style={estilo} />
  return (
    <div style={{ ...estilo, background: corDeNome(pessoa.nome), color: '#fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: tam * 0.36, fontWeight: 700, letterSpacing: '.02em' }}>
      {iniciais(pessoa.nome)}
    </div>
  )
}

function Pilha({ pessoas = [], tam = 34, max = 4, borda = '#FFFFFF' }) {
  const lista = pessoas.filter(Boolean).slice(0, max)
  const resto = pessoas.filter(Boolean).length - lista.length
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      {lista.map((p, i) => (
        <div key={p.id ?? i} style={{ marginLeft: i === 0 ? 0 : -tam * 0.34 }}>
          <Rosto pessoa={p} tam={tam} borda={borda} />
        </div>
      ))}
      {resto > 0 && (
        <div style={{ marginLeft: -tam * 0.34, width: tam, height: tam, borderRadius: '50%',
          background: '#E7E5E0', border: `2px solid ${borda}`, color: CORES.tinta2,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: tam * 0.32, fontWeight: 700 }}>+{resto}</div>
      )}
    </div>
  )
}

/** Número que sobe até o valor. Reanima a cada recarga — é o pulso do painel. */
function Contador({ valor, formato = (v) => v, dur = 900 }) {
  const [n, setN] = useState(0)
  const anterior = useRef(0)
  useEffect(() => {
    const de = anterior.current
    const ate = Number(valor || 0)
    anterior.current = ate
    if (de === ate) { setN(ate); return }
    const t0 = performance.now()
    let raf
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / dur)
      const suave = 1 - Math.pow(1 - p, 3)
      setN(de + (ate - de) * suave)
      if (p < 1) raf = requestAnimationFrame(passo)
    }
    raf = requestAnimationFrame(passo)
    return () => cancelAnimationFrame(raf)
  }, [valor, dur])
  return <>{formato(n)}</>
}

function Cartao({ children, destaque, estilo = {}, escuro, fundo }) {
  return (
    <div style={{
      background: fundo ?? (escuro ? CORES.escuro : CORES.cartao),
      color: escuro ? '#F5F5F3' : CORES.tinta,
      borderRadius: 26,
      padding: 22,
      position: 'relative',
      overflow: 'hidden',
      transition: 'transform .5s cubic-bezier(.2,.8,.2,1), box-shadow .5s, background 1.2s ease',
      transform: destaque ? 'translateY(-6px)' : 'none',
      boxShadow: destaque
        ? '0 22px 50px rgba(20,22,26,0.18), 0 0 0 2px rgba(169,214,200,0.9)'
        : '0 2px 10px rgba(20,22,26,0.06)',
      ...estilo,
    }}>
      {children}
    </div>
  )
}

function Rotulo({ children, tom }) {
  return (
    <div style={{ fontSize: 12.5, letterSpacing: '.13em', textTransform: 'uppercase',
      fontWeight: 700, color: tom ?? CORES.tinta3 }}>{children}</div>
  )
}

/* ── página ─────────────────────────────────────────────────────────────── */

export default function MetasTV() {
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')
  const [agora, setAgora] = useState(Date.now())
  const [foco, setFoco] = useState(0)
  const [pulso, setPulso] = useState(0)      // muda a cada recarga → reanima
  const [igPerfil, setIgPerfil] = useState(null)
  const palcoRef = useRef(null)
  const retryRef = useRef(null)

  useEffect(() => {
    carregar()
    const tDados = setInterval(carregar, MS_DADOS)
    const tRelogio = setInterval(() => setAgora(Date.now()), 1000)
    const tFoco = setInterval(() => setFoco(f => (f + 1) % 7), MS_HOLOFOTE)
    return () => {
      clearInterval(tDados); clearInterval(tRelogio); clearInterval(tFoco)
      clearTimeout(retryRef.current)
    }
  }, [])

  // Seguidores vêm da Graph API, então têm cadência própria (ver MS_INSTAGRAM).
  // Falha aqui não derruba o bloco: o alcance/engajamento vêm do histórico.
  useEffect(() => {
    const conta = d?.instagram
    if (!conta?.page_token || !conta?.ig_user_id) { setIgPerfil(null); return }
    let vivo = true
    const buscar = () => getIGProfile(conta.page_token, conta.ig_user_id)
      .then(p => { if (vivo) setIgPerfil(p) })
      .catch(() => { if (vivo) setIgPerfil({ erro: true }) })
    buscar()
    const t = setInterval(buscar, MS_INSTAGRAM)
    return () => { vivo = false; clearInterval(t) }
  }, [d?.instagram?.ig_user_id, d?.instagram?.page_token])

  // Palco fixo 16:9 escalado — cabe em qualquer TV sem rolagem nem quebra.
  useEffect(() => {
    function ajustar() {
      const s = Math.min(window.innerWidth / 1600, window.innerHeight / 900)
      if (palcoRef.current) palcoRef.current.style.transform = `scale(${s})`
    }
    ajustar()
    window.addEventListener('resize', ajustar)
    return () => window.removeEventListener('resize', ajustar)
  }, [])

  async function carregar() {
    // Mesma fonte do Dashboard: ver lib/painelOperacao.js.
    try { setD(await carregarPainel()); setErro(''); setPulso(p => p + 1) }
    catch (e) { setErro(e.message ?? 'Falha ao carregar') }
  }

  const relogio = new Date(agora)
  const hora = relogio.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
  const dataExt = relogio.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })

  // Compromissos agrupados por dia — é assim que a semana se lê de longe.
  const porDia = useMemo(() => {
    const m = new Map()
    for (const c of d?.compromissos ?? []) {
      if (!m.has(c.data_vencimento)) m.set(c.data_vencimento, [])
      m.get(c.data_vencimento).push(c)
    }
    return [...m.entries()].slice(0, 5)
  }, [d?.compromissos])

  return (
    <div style={{ position: 'fixed', inset: 0, background: CORES.fundo, overflow: 'hidden',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: "'Inter', 'Outfit', sans-serif", color: CORES.tinta }}>

      <style>{`
        @keyframes tvFlutua { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-5px)} }
        @keyframes tvPulsa  { 0%,100%{opacity:1} 50%{opacity:.45} }
        @keyframes tvEntra  { from{opacity:0; transform:translateY(14px)} to{opacity:1; transform:none} }
        @keyframes tvVarre  { from{transform:translateX(-100%)} to{transform:translateX(400%)} }
        @keyframes tvGira   { to{transform:rotate(360deg)} }

        /* Chama: brilho quente subindo do pé do cartão. Sutil de propósito —
           é uma TV de sala, não um alarme. */
        @keyframes tvChama {
          0%,100% { opacity:.55; transform:translateY(0)    scaleY(1)    }
          35%     { opacity:.85; transform:translateY(-5px) scaleY(1.13) }
          65%     { opacity:.62; transform:translateY(-2px) scaleY(.95)  }
        }
        @keyframes tvBrasa {
          0%   { opacity:0;  transform:translateY(0)     scale(.6) }
          25%  { opacity:.8;                                       }
          100% { opacity:0;  transform:translateY(-96px) scale(1.1) }
        }
        /* Congelando: respiro frio + cristais que aparecem devagar. */
        @keyframes tvGelo {
          0%,100% { opacity:.34 }
          50%     { opacity:.62 }
        }
        @keyframes tvCristal {
          0%,100% { opacity:.28; transform:rotate(0deg)   scale(1)    }
          50%     { opacity:.6;  transform:rotate(22deg)  scale(1.14) }
        }
        .tv-entra { animation: tvEntra .6s cubic-bezier(.2,.8,.2,1) both; }
      `}</style>

      <div ref={palcoRef} style={{ width: 1600, height: 900, transformOrigin: 'center',
        padding: 30, display: 'flex', flexDirection: 'column', gap: 18 }}>

        {/* ── topo ── */}
        <header style={{ display: 'flex', alignItems: 'center', gap: 18, flexShrink: 0 }}>
          <div style={{ background: CORES.cartao, borderRadius: 100, padding: '11px 24px',
            display: 'flex', alignItems: 'center', gap: 14, boxShadow: '0 2px 10px rgba(20,22,26,0.06)' }}>
            <img src={LOGO_AISTART} alt="AI Start" style={{ height: 26, width: 'auto', display: 'block' }} />
            <span style={{ width: 1, height: 20, background: '#E3E1DC' }} />
            <span style={{ fontSize: 15, fontWeight: 600 }}>Painel Geral</span>
          </div>

          <div style={{ background: CORES.escuro, color: '#F5F5F3', borderRadius: 100,
            padding: '11px 24px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: CORES.sage,
              animation: 'tvPulsa 2s ease-in-out infinite' }} />
            <span style={{ fontSize: 15, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{hora}</span>
            <span style={{ fontSize: 13, color: '#A5A9A7', textTransform: 'capitalize' }}>{dataExt}</span>
          </div>

          <div style={{ flex: 1 }} />

          <div style={{ background: CORES.cartao, borderRadius: 100, padding: '9px 18px 9px 14px',
            display: 'flex', alignItems: 'center', gap: 12, boxShadow: '0 2px 10px rgba(20,22,26,0.06)' }}>
            <Pilha pessoas={d?.perfis ?? []} tam={32} max={6} />
            <span style={{ fontSize: 13, color: CORES.tinta2, fontWeight: 600 }}>
              {(d?.perfis ?? []).length} no time
            </span>
          </div>
        </header>

        {erro && (
          <div style={{ background: '#FBE9E6', color: '#9B3320', borderRadius: 16, padding: '10px 18px', fontSize: 14 }}>
            Falha ao atualizar: {erro}
          </div>
        )}

        {/* ── grade ── */}
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '360px 1fr 340px', gap: 18, minHeight: 0 }}>

          {/* coluna esquerda ── caixa + leads quentes */}
          <div style={{ display: 'grid', gridTemplateRows: '1.15fr 1fr', gap: 18, minHeight: 0 }}>
            <Cartao destaque={foco === 0} estilo={{
              background: `linear-gradient(158deg, ${CORES.sage} 0%, #CDE7DF 55%, #E8F2EE 100%)`,
              display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Rotulo tom={CORES.sageEsc}>Caixa da empresa</Rotulo>
                <Pilha pessoas={d?.caixaDonos ?? []} tam={34} max={3} />
              </div>
              <div>
                <div key={`caixa-${pulso}`} className="tv-entra" style={{
                  fontSize: 58, fontWeight: 800, letterSpacing: '-.035em', lineHeight: 1,
                  color: (d?.caixa ?? 0) < 0 ? CORES.alerta : '#173D33',
                }}>
                  {d ? <Contador valor={d.caixa} formato={(v) => brl(v)} /> : '—'}
                </div>
                <div style={{ fontSize: 13.5, color: CORES.sageEsc, marginTop: 8, opacity: .85 }}>
                  Entradas recebidas menos saídas, acumulado
                </div>
              </div>

              {/* Recorte do mês: o acumulado sozinho não diz se está melhorando. */}
              <div style={{ display: 'flex', gap: 10 }}>
                {[
                  { r: 'Recebido no mês', v: d?.entradasMes, c: '#1B6B4F' },
                  { r: 'A receber',       v: d?.previstoMes, c: '#8A6D3B' },
                ].map(x => (
                  <div key={x.r} style={{ flex: 1, background: 'rgba(255,255,255,0.62)',
                    borderRadius: 15, padding: '11px 13px' }}>
                    <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '.08em',
                      textTransform: 'uppercase', color: CORES.sageEsc, opacity: .8 }}>{x.r}</div>
                    <div style={{ fontSize: 20, fontWeight: 750, marginTop: 3, color: x.c,
                      letterSpacing: '-.02em' }}>{d ? brl(x.v) : '—'}</div>
                  </div>
                ))}
              </div>
            </Cartao>

            <CartaoLeads
              destaque={foco === 1}
              pulso={pulso}
              quentes={d?.quentes}
              donos={d?.quentesDonos ?? []}
            />
          </div>

          {/* coluna central ── três números + semana */}
          <div style={{ display: 'grid', gridTemplateRows: 'auto 1fr', gap: 18, minHeight: 0 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 18 }}>
              <BlocoNumero
                destaque={foco === 2} pulso={pulso}
                rotulo="Projetos ativos" valor={d?.projetos.length}
                pessoas={d?.projetosDonos}
                rodape={(d?.projetos ?? []).slice(0, 2).map(p => p.nome).join(' · ') || '—'}
              />
              <BlocoNumero
                destaque={foco === 3} pulso={pulso}
                rotulo="Tarefas em atraso" valor={d?.atrasadas.length}
                pessoas={d?.atrasadasDonos} cor={CORES.alerta}
                rodape={d ? `${d.atrasadasDonos[0]?.nome?.split(' ')[0] ?? '—'} concentra a maior parte` : '—'}
              />
              <BlocoNumero
                destaque={foco === 4} pulso={pulso}
                rotulo="Deals em aberto" valor={d?.deals.length}
                pessoas={d?.dealsDonos}
                rodape={d ? `${brl(d.dealsValor)} em jogo` : '—'}
              />
            </div>

            <Cartao destaque={foco === 5} estilo={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
                  <span style={{ fontSize: 27, fontWeight: 700, letterSpacing: '-.025em' }}>Compromissos da semana</span>
                  <span style={{ fontSize: 14, color: CORES.tinta3 }}>
                    {(d?.compromissos ?? []).length} nos próximos 7 dias
                  </span>
                </div>
                <Pilha pessoas={d?.compromissosDonos ?? []} tam={34} max={4} />
              </div>

              <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${Math.max(porDia.length, 1)}, 1fr)`, gap: 12, minHeight: 0 }}>
                {porDia.length === 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',
                    color: CORES.tinta3, fontSize: 15 }}>
                    {d ? 'Semana livre.' : 'Carregando…'}
                  </div>
                )}
                {porDia.map(([dia, itens], i) => {
                  const dt = new Date(dia + 'T12:00:00')
                  const ehHoje = dia === hoje()
                  return (
                    <div key={dia} className="tv-entra" style={{
                      animationDelay: `${i * 70}ms`,
                      background: ehHoje ? CORES.creme : '#F6F5F2',
                      borderRadius: 18, padding: 14, display: 'flex', flexDirection: 'column', gap: 9,
                      minHeight: 0, overflow: 'hidden',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 7 }}>
                        <span style={{ fontSize: 25, fontWeight: 800, letterSpacing: '-.03em' }}>{dt.getDate()}</span>
                        <span style={{ fontSize: 12.5, fontWeight: 700, color: CORES.tinta2, textTransform: 'uppercase' }}>
                          {DIAS_SEMANA[dt.getDay()]}
                        </span>
                        {ehHoje && <span style={{ fontSize: 10.5, fontWeight: 800, background: CORES.escuro,
                          color: '#fff', borderRadius: 100, padding: '2px 8px', letterSpacing: '.06em' }}>HOJE</span>}
                      </div>
                      {itens.slice(0, 5).map(t => (
                        <div key={t.id} style={{ display: 'flex', gap: 8, alignItems: 'center', minWidth: 0 }}>
                          <Rosto pessoa={(d?.perfis ?? []).find(p => p.id === t.responsavel)} tam={24} />
                          <span style={{ fontSize: 12.5, lineHeight: 1.3, overflow: 'hidden',
                            textOverflow: 'ellipsis', display: '-webkit-box',
                            WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{t.titulo}</span>
                        </div>
                      ))}
                      {itens.length > 5 && (
                        <span style={{ fontSize: 11.5, color: CORES.tinta3, marginTop: 'auto' }}>
                          +{itens.length - 5}
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            </Cartao>
          </div>

          {/* coluna direita ── instagram + time */}
          <div style={{ display: 'grid', gridTemplateRows: '1fr 1fr', gap: 18, minHeight: 0 }}>
            <Cartao destaque={foco === 6} estilo={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <Rotulo>Instagram</Rotulo>
                <Pilha pessoas={d?.marketingDonos ?? []} tam={34} max={2} />
              </div>

              {d?.instagram ? (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 14, minHeight: 0 }}>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 650, color: CORES.tinta2 }}>@{d.instagram.ig_name}</div>
                    <div key={`ig-${igPerfil?.followers_count ?? 'x'}`} className="tv-entra" style={{
                      fontSize: 46, fontWeight: 800, letterSpacing: '-.035em', lineHeight: 1.05, marginTop: 2,
                    }}>
                      {igPerfil?.followers_count != null
                        ? <Contador valor={igPerfil.followers_count} formato={(v) => Math.round(v).toLocaleString('pt-BR')} />
                        : (igPerfil?.erro ? '—' : '…')}
                    </div>
                    <div style={{ fontSize: 12.5, color: CORES.tinta3 }}>
                      seguidores{igPerfil?.erro ? ' · token recusado' : ''}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 10 }}>
                    {[
                      { r: 'Alcance 30d',     v: d.igHistorico?.alcance },
                      { r: 'Engajamento 30d', v: d.igHistorico?.engajamento },
                    ].map(x => (
                      <div key={x.r} style={{ flex: 1, background: '#F5F4F1', borderRadius: 14, padding: '10px 12px' }}>
                        <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '.07em',
                          textTransform: 'uppercase', color: CORES.tinta3 }}>{x.r}</div>
                        <div style={{ fontSize: 19, fontWeight: 750, marginTop: 2, letterSpacing: '-.02em' }}>
                          {x.v ? Math.round(x.v).toLocaleString('pt-BR') : '—'}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Dizer ATÉ QUANDO o dado vai: o cron parou enquanto a conta
                      esteve desconectada, e número velho passando por atual é o
                      erro mais caro que uma TV pode cometer. */}
                  <div style={{ fontSize: 11.5, color: CORES.tinta3, marginTop: 'auto' }}>
                    {d.igHistorico?.posts
                      ? `${d.igHistorico.posts} publicações · dados até ${new Date(d.igHistorico.ate + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}`
                      : 'sem métricas coletadas ainda'}
                  </div>
                </div>
              ) : (
                /* Sem conta conectada não há métrica. Um painel de TV que inventa
                   número vira decisão errada tomada de longe. */
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <div style={{ width: 46, height: 46, borderRadius: 14, background: '#F1EFEA',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke={CORES.tinta3} strokeWidth="2">
                      <rect x="2" y="2" width="20" height="20" rx="5" />
                      <circle cx="12" cy="12" r="4" />
                      <circle cx="17.5" cy="6.5" r="1" fill={CORES.tinta3} stroke="none" />
                    </svg>
                  </div>
                  <div style={{ fontSize: 19, fontWeight: 700, letterSpacing: '-.02em', lineHeight: 1.25 }}>
                    Sem conta conectada
                  </div>
                  <div style={{ fontSize: 13.5, color: CORES.tinta2, marginTop: 8, lineHeight: 1.5 }}>
                    As métricas aparecem aqui assim que alguém reconectar a conta
                    em Meu Perfil → Contas do Instagram.
                  </div>
                </div>
              )}

              <div style={{ height: 4, borderRadius: 100, background: '#F1EFEA', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: '28%', borderRadius: 100, background: CORES.sage,
                  animation: 'tvVarre 3.2s ease-in-out infinite' }} />
              </div>
            </Cartao>

            <Cartao estilo={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
              background: `linear-gradient(200deg, #F7F6F3 0%, ${CORES.creme} 130%)` }}>
              <Rotulo>Quem está tocando</Rotulo>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                {(d?.perfis ?? []).slice(0, 5).map((p, i) => (
                  <div key={p.id} className="tv-entra" style={{ animationDelay: `${i * 80}ms`,
                    display: 'flex', alignItems: 'center', gap: 11 }}>
                    <div style={{ animation: `tvFlutua ${3 + i * 0.35}s ease-in-out infinite` }}>
                      <Rosto pessoa={p} tam={36} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 650, whiteSpace: 'nowrap',
                        overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.nome}</div>
                      <div style={{ fontSize: 11.5, color: CORES.tinta3, textTransform: 'capitalize' }}>
                        {String(p.role ?? '').replace(/_/g, ' ')}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ fontSize: 11.5, color: CORES.tinta3 }}>
                Atualiza sozinho a cada minuto
              </div>
            </Cartao>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── leads quentes: o cartão muda de temperatura conforme o volume ───────
   Acima de 15 pega fogo, abaixo de 3 congela. O efeito é deliberadamente
   contido: é uma TV de sala vista o dia inteiro, então tem que dar para ler
   o estado de longe sem virar alarme piscando no canto do olho.            */

function CartaoLeads({ quentes, donos, destaque, pulso }) {
  const n = quentes?.length ?? null
  const pegandoFogo = n != null && n > LEADS_CHAMA
  const congelando  = n != null && n < LEADS_GELO

  const corNumero = pegandoFogo ? '#FFC28F' : congelando ? '#CDEAFB' : CORES.sage
  const legenda = pegandoFogo ? 'o funil está quente' : congelando ? 'o funil esfriou' : 'prontos para fechar agora'

  // O fundo é o sinal mais forte que um cartão tem — a três metros de distância
  // a cor chega antes do número. Brasa quando ferve, azul-noite quando congela,
  // grafite neutro no meio. A transição é lenta (1,2s) de propósito: numa TV,
  // troca brusca de cor puxa o olho como se fosse alerta.
  const fundo = pegandoFogo
    ? 'linear-gradient(162deg, #3E1608 0%, #6E2711 52%, #93380F 100%)'
    : congelando
      ? 'linear-gradient(162deg, #0E1F31 0%, #16324B 52%, #1F4665 100%)'
      : CORES.escuro

  const bordaRosto = pegandoFogo ? '#5B2010' : congelando ? '#14314A' : CORES.escuro
  const corChip = pegandoFogo ? 'rgba(255,255,255,0.13)' : congelando ? 'rgba(255,255,255,0.12)' : '#23262B'
  const corRotulo = pegandoFogo ? '#E8B79A' : congelando ? '#9FC4DC' : '#8D9A95'
  const corLegenda = pegandoFogo ? '#E0AC8E' : congelando ? '#9DC2DA' : '#A5A9A7'

  return (
    <Cartao destaque={destaque} escuro fundo={fundo} estilo={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      {pegandoFogo && (
        <>
          {/* brasa subindo do pé do cartão */}
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
            <div style={{
              position: 'absolute', left: 0, right: 0, bottom: -30, height: 150,
              background: 'radial-gradient(60% 100% at 50% 100%, rgba(255,122,52,0.42) 0%, rgba(255,86,32,0.16) 45%, transparent 78%)',
              animation: 'tvChama 2.6s ease-in-out infinite', transformOrigin: 'bottom',
            }} />
            {[14, 38, 58, 76, 90].map((x, i) => (
              <span key={x} style={{
                position: 'absolute', left: `${x}%`, bottom: 8, width: 4, height: 4,
                borderRadius: '50%', background: i % 2 ? '#FFB27A' : '#FF7A34',
                animation: `tvBrasa ${3.4 + i * 0.45}s ease-out ${i * 0.7}s infinite`,
              }} />
            ))}
          </div>
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none',
            boxShadow: 'inset 0 -34px 46px -30px rgba(255,110,44,0.55)', borderRadius: 26 }} />
        </>
      )}

      {congelando && (
        <>
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none',
            background: 'linear-gradient(200deg, rgba(150,205,235,0.22) 0%, transparent 58%)',
            animation: 'tvGelo 4.2s ease-in-out infinite', borderRadius: 26 }} />
          {[{ t: 14, l: 78, s: 15 }, { t: 62, l: 8, s: 11 }, { t: 34, l: 90, s: 9 }].map((c, i) => (
            <svg key={i} width={c.s} height={c.s} viewBox="0 0 24 24" stroke="#BFE3F5" strokeWidth="1.6"
              strokeLinecap="round" fill="none" style={{
                position: 'absolute', top: `${c.t}%`, left: `${c.l}%`, pointerEvents: 'none',
                animation: `tvCristal ${5 + i * 1.3}s ease-in-out ${i * 0.9}s infinite`,
              }}>
              <path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" />
            </svg>
          ))}
        </>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', position: 'relative' }}>
        <Rotulo tom={corRotulo}>Leads quentes</Rotulo>
        <Pilha pessoas={donos} tam={34} max={3} borda={bordaRosto} />
      </div>

      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 16, position: 'relative' }}>
        <div key={`q-${pulso}`} className="tv-entra" style={{
          fontSize: 72, fontWeight: 800, letterSpacing: '-.04em', lineHeight: .95, color: corNumero,
          textShadow: pegandoFogo ? '0 0 26px rgba(255,122,52,0.42)'
            : congelando ? '0 0 22px rgba(168,216,240,0.35)' : 'none',
          transition: 'color .6s',
        }}>
          {n == null ? '—' : <Contador valor={n} formato={(v) => Math.round(v)} />}
        </div>
        <div style={{ paddingBottom: 12, fontSize: 13.5, color: corLegenda, lineHeight: 1.5, maxWidth: 110 }}>
          {legenda}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', position: 'relative' }}>
        {(quentes ?? []).slice(0, 6).map(l => (
          <span key={l.id} style={{ fontSize: 12, background: corChip, color: '#E4E9EC',
            borderRadius: 100, padding: '5px 11px', whiteSpace: 'nowrap',
            maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {l.empresa || l.nome}
          </span>
        ))}
      </div>
    </Cartao>
  )
}

/* ── bloco de número com rosto do responsável ───────────────────────────── */

function BlocoNumero({ rotulo, valor, pessoas = [], rodape, cor, destaque, pulso }) {
  return (
    <Cartao destaque={destaque} estilo={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 168 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Rotulo>{rotulo}</Rotulo>
        <Pilha pessoas={pessoas} tam={32} max={3} />
      </div>
      <div key={`${rotulo}-${pulso}`} className="tv-entra" style={{
        fontSize: 62, fontWeight: 800, letterSpacing: '-.04em', lineHeight: 1,
        color: cor ?? CORES.tinta,
      }}>
        {valor == null ? '—' : <Contador valor={valor} formato={(v) => Math.round(v)} />}
      </div>
      <div style={{ fontSize: 12.5, color: CORES.tinta3, whiteSpace: 'nowrap',
        overflow: 'hidden', textOverflow: 'ellipsis' }}>{rodape}</div>
    </Cartao>
  )
}
