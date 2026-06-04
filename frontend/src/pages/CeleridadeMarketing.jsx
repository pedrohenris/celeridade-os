/**
 * CeleridadeMarketing.jsx — Central de conteúdo standalone (abre em nova aba).
 * Design system premium (conceito da designer) + dados reais da tabela `conteudos`.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import ConteudoDrawer from '../components/ConteudoDrawer.jsx'
import '../styles/celeridadeMarketing.css'

const GRADS = ['cm-g-a', 'cm-g-b', 'cm-g-c', 'cm-g-d']

// status do conteúdo → coluna do kanban do conceito
const COLUNAS = [
  { key: 'ideias',     label: 'Ideias',     status: ['ideia', 'roteiro'] },
  { key: 'producao',   label: 'Produção',   status: ['producao'] },
  { key: 'aprovacao',  label: 'Aprovação',  status: ['revisao'] },
  { key: 'agendado',   label: 'Agendado',   status: ['agendado'] },
  { key: 'publicado',  label: 'Publicado',  status: ['postado'] },
]

const STATUS_PILL = {
  ideia: 'review', roteiro: 'review', producao: 'review',
  revisao: 'review', agendado: 'approved', postado: 'approved',
}
const STATUS_LABEL = {
  ideia: 'Ideia', roteiro: 'Roteiro', producao: 'Produção',
  revisao: 'Revisão', agendado: 'Agendado', postado: 'Publicado',
}

function fmtCompact(n) {
  const v = Number(n || 0)
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace('.0', '')}M`
  if (v >= 1_000) return `${(v / 1_000).toFixed(1).replace('.0', '')}k`
  return String(v)
}

function progressoPorStatus(s) {
  return { ideia: 15, roteiro: 35, producao: 60, revisao: 78, agendado: 90, postado: 100 }[s] ?? 20
}

export default function CeleridadeMarketing() {
  const { user, profile } = useAuth()
  const [conteudos, setConteudos] = useState([])
  const [loading, setLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [libTab, setLibTab] = useState('todos')
  const [drawer, setDrawer] = useState({ open: false, conteudo: null })
  const kanbanRef = useRef(null)
  const libRef = useRef(null)

  useEffect(() => { document.title = 'Celeridade Marketing'; load() }, [])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('conteudos').select('*').order('created_at', { ascending: false })
    setConteudos(data ?? [])
    setLoading(false)
  }

  async function abrir(c) {
    if (!c?.id) { setDrawer({ open: true, conteudo: null }); return }
    const { data } = await supabase.from('conteudos').select('*').eq('id', c.id).single()
    setDrawer({ open: true, conteudo: data ?? c })
  }
  function fechar() { setDrawer({ open: false, conteudo: null }); load() }

  // ── Métricas reais ──
  const metricas = useMemo(() => {
    const postados = conteudos.filter(c => c.status === 'postado')
    const alcance = postados.reduce((s, c) => s + Number(c.kpi_alcance || 0), 0)
    const eng = postados.reduce((s, c) => s + Number(c.kpi_engajamento || 0), 0)
    const salvos = postados.reduce((s, c) => s + Number(c.kpi_salvamentos || 0), 0)
    const engPct = alcance > 0 ? ((eng / alcance) * 100).toFixed(1) : '0'
    const now = new Date()
    const inicioMes = new Date(now.getFullYear(), now.getMonth(), 1)
    const postadosMes = postados.filter(c => c.data_postagem_real && new Date(c.data_postagem_real) >= inicioMes).length
    return { alcance, engPct, salvos, postadosMes, totalPostados: postados.length }
  }, [conteudos])

  // ── Top postagens (por alcance) ──
  const topPosts = useMemo(() =>
    conteudos.filter(c => c.status === 'postado')
      .sort((a, b) => Number(b.kpi_alcance || 0) - Number(a.kpi_alcance || 0))
      .slice(0, 4)
  , [conteudos])

  // ── Tipos de conteúdo (contagem real) ──
  const tipos = useMemo(() => {
    const m = {}
    for (const c of conteudos) { const t = c.tipo || 'outro'; m[t] = (m[t] || 0) + 1 }
    return Object.entries(m).sort((a, b) => b[1] - a[1])
  }, [conteudos])

  // ── Busca ──
  const filtrarBusca = (lista) => {
    const q = busca.trim().toLowerCase()
    if (!q) return lista
    return lista.filter(c => (c.titulo ?? '').toLowerCase().includes(q) || (c.canal ?? '').toLowerCase().includes(q))
  }

  // ── Biblioteca (por aba) ──
  const biblioteca = useMemo(() => {
    let l = conteudos
    if (libTab === 'prontos') l = l.filter(c => c.status === 'agendado')
    else if (libTab === 'aprovacao') l = l.filter(c => c.status === 'revisao')
    else if (libTab === 'publicado') l = l.filter(c => c.status === 'postado')
    return filtrarBusca(l).slice(0, 8)
  }, [conteudos, libTab, busca])

  // ── Kanban ──
  const colunas = useMemo(() => COLUNAS.map(col => ({
    ...col,
    cards: filtrarBusca(conteudos.filter(c => col.status.includes(c.status))),
  })), [conteudos, busca])

  const emProducao = conteudos.filter(c => ['producao', 'revisao'].includes(c.status)).length
  const aprovacao = conteudos.filter(c => c.status === 'revisao').length
  const prontos = conteudos.filter(c => c.status === 'agendado').length

  const initials = (profile?.nome ?? user?.email ?? 'AI').slice(0, 2).toUpperCase()
  const scrollTo = (ref) => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="cm-app">
      <div className="cm-grid">
        {/* ── Sidebar ── */}
        <aside className="cm-sidebar">
          <div className="cm-brand">
            <div className="cm-logo">C</div>
            <h1>Celeridade<span>Marketing Intelligence</span></h1>
          </div>

          <div className="cm-nav-section">
            <p className="cm-nav-title">Operação</p>
            <button className="cm-nav-link active" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
              <span className="cm-nav-left"><i className="cm-dot" /> Dashboard</span><span className="cm-chip">{conteudos.length}</span>
            </button>
            <button className="cm-nav-link" onClick={() => scrollTo(kanbanRef)}>
              <span className="cm-nav-left"><i className="cm-dot" /> Kanban</span><span>→</span>
            </button>
            <button className="cm-nav-link" onClick={() => scrollTo(libRef)}>
              <span className="cm-nav-left"><i className="cm-dot" /> Biblioteca</span><span>→</span>
            </button>
            <button className="cm-nav-link" onClick={() => scrollTo(kanbanRef)}>
              <span className="cm-nav-left"><i className="cm-dot" /> Aprovação</span><span className="cm-chip">{aprovacao}</span>
            </button>
          </div>

          <div className="cm-nav-section">
            <p className="cm-nav-title">Formatos</p>
            {tipos.slice(0, 5).map(([t, n]) => (
              <button key={t} className="cm-nav-link" onClick={() => scrollTo(libRef)}>
                <span className="cm-nav-left"><i className="cm-dot" /> {t}</span><span>{n}</span>
              </button>
            ))}
          </div>

          <div className="cm-side-card">
            <h3>Fila da semana</h3>
            <p>{prontos} prontos para publicar, {aprovacao} aguardando aprovação e {emProducao} em produção.</p>
            <button className="cm-btn yellow" onClick={() => abrir(null)}>Criar novo conteúdo</button>
          </div>

          <div className="cm-nav-section" style={{ marginTop: 18 }}>
            <a className="cm-nav-link" href="/dashboard">
              <span className="cm-nav-left">← Voltar ao ERP</span>
            </a>
          </div>
        </aside>

        {/* ── Main ── */}
        <main className="cm-main">
          <header className="cm-topbar">
            <label className="cm-search">
              <span>⌘</span>
              <input placeholder="Buscar por título, canal, formato…" value={busca} onChange={e => setBusca(e.target.value)} />
            </label>
            <div className="cm-actions">
              <button className="cm-btn ghost" onClick={() => scrollTo(kanbanRef)}>Ver Kanban</button>
              <button className="cm-btn yellow" onClick={() => abrir(null)}>+ Novo conteúdo</button>
              <div className="cm-avatar">{initials}</div>
            </div>
          </header>

          {/* Hero + atalho criar */}
          <section className="cm-hero">
            <div className="cm-hero-card">
              <span className="cm-eyebrow">⚡ Central de conteúdo</span>
              <h2>Organize, aprove e publique sem virar refém do caos.</h2>
              <p>Carrossel, foto, corte, vídeo roteirizado e campanhas — planejamento, produção e performance num painel só.</p>
              <div className="cm-hero-buttons">
                <button className="cm-btn yellow" onClick={() => scrollTo(kanbanRef)}>Abrir Kanban</button>
                <button className="cm-btn ghost" onClick={() => scrollTo(libRef)}>Ver biblioteca</button>
              </div>
            </div>
            <div className="cm-upload">
              <h3>Novo criativo</h3>
              <p>Crie um conteúdo e suba a mídia, o roteiro e a legenda — com geração por IA disponível no editor.</p>
              <label className="cm-dropzone" onClick={() => abrir(null)}>
                <div>
                  <strong>+ Criar conteúdo</strong>
                  <span>Carrossel · Reels · Foto · Roteiro · Campanha</span>
                </div>
              </label>
            </div>
          </section>

          {/* Métricas reais */}
          <div className="cm-metrics">
            <article className="cm-metric"><div className="cm-metric-label">Alcance total <span>↗</span></div><div className="cm-metric-value">{fmtCompact(metricas.alcance)}</div><span className="cm-trend">{metricas.totalPostados} posts analisados</span></article>
            <article className="cm-metric"><div className="cm-metric-label">Engajamento <span>⚡</span></div><div className="cm-metric-value">{metricas.engPct}%</div><span className="cm-trend">média por alcance</span></article>
            <article className="cm-metric"><div className="cm-metric-label">Salvamentos <span>★</span></div><div className="cm-metric-value">{fmtCompact(metricas.salvos)}</div><span className="cm-trend">conteúdo útil</span></article>
            <article className="cm-metric"><div className="cm-metric-label">Postados no mês <span>◎</span></div><div className="cm-metric-value">{metricas.postadosMes}</div><span className="cm-trend">{prontos} agendados</span></article>
          </div>

          {/* Top postagens (real) */}
          <section className="cm-dash">
            <article className="cm-panel">
              <div className="cm-panel-header"><h3 className="cm-panel-title">Top postagens</h3><span className="cm-status-pill approved">por alcance</span></div>
              <div className="cm-panel-body cm-ranking">
                {topPosts.length === 0 ? (
                  <div className="cm-empty">Nenhum conteúdo publicado com métricas ainda.</div>
                ) : topPosts.map((c, i) => (
                  <div key={c.id} className="cm-rank" onClick={() => abrir(c)}>
                    <div className={`cm-rank-thumb ${GRADS[i % 4]}`} />
                    <div><strong>{c.titulo}</strong><span>{fmtCompact(c.kpi_alcance)} alcance · {fmtCompact(c.kpi_salvamentos)} salvos</span></div>
                    <div className="cm-rank-num">#{i + 1}</div>
                  </div>
                ))}
              </div>
            </article>
            <article className="cm-panel">
              <div className="cm-panel-header"><h3 className="cm-panel-title">Tipos de conteúdo</h3></div>
              <div className="cm-panel-body">
                <div className="cm-types" style={{ gridTemplateColumns: 'repeat(2, 1fr)', margin: 0 }}>
                  {tipos.slice(0, 6).map(([t, n], i) => (
                    <article key={t} className="cm-type">
                      <div className="cm-type-icon">{(t[0] ?? '?').toUpperCase()}</div>
                      <h3 style={{ textTransform: 'capitalize' }}>{t}</h3><span>{n} {n === 1 ? 'peça' : 'peças'}</span>
                    </article>
                  ))}
                </div>
              </div>
            </article>
          </section>

          {/* Biblioteca (real) */}
          <div ref={libRef}>
            <div className="cm-section-head">
              <div><h2>Biblioteca visual</h2><p>Cards com status, formato e evolução de produção.</p></div>
              <div className="cm-tabs">
                {[['todos', 'Todos'], ['prontos', 'Prontos'], ['aprovacao', 'Aprovação'], ['publicado', 'Publicado']].map(([k, l]) => (
                  <span key={k} className={`cm-tab ${libTab === k ? 'active' : ''}`} onClick={() => setLibTab(k)}>{l}</span>
                ))}
              </div>
            </div>
            {loading ? (
              <div className="cm-empty">Carregando…</div>
            ) : biblioteca.length === 0 ? (
              <div className="cm-empty">Nenhum conteúdo nesta visão. Clique em “+ Novo conteúdo”.</div>
            ) : (
              <div className="cm-library">
                {biblioteca.map((c, i) => (
                  <article key={c.id} className="cm-asset" onClick={() => abrir(c)}>
                    <div className={`cm-asset-thumb ${GRADS[i % 4]}`}>
                      <span className="cm-pill">{c.tipo ?? 'conteúdo'}</span>
                      <span className={`cm-status-pill ${STATUS_PILL[c.status] ?? 'review'}`}>{STATUS_LABEL[c.status] ?? c.status}</span>
                    </div>
                    <div className="cm-asset-body">
                      <h3>{c.titulo}</h3>
                      <p>{c.canal ? `${c.canal}${c.pilar ? ' · ' + c.pilar.replace(/_/g, ' ') : ''}` : 'Sem canal definido'}</p>
                      <div className="cm-asset-meta"><span>{c.tipo ?? '—'}</span><span>{STATUS_LABEL[c.status] ?? c.status}</span></div>
                      <div className="cm-progress"><i style={{ width: `${progressoPorStatus(c.status)}%` }} /></div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* Kanban (real) */}
          <div ref={kanbanRef}>
            <div className="cm-section-head">
              <div><h2>Kanban de produção e aprovação</h2><p>Fluxo da ideia à publicação. Clique num card para editar.</p></div>
            </div>
            <div className="cm-kanban">
              {colunas.map(col => (
                <div key={col.key} className="cm-col">
                  <div className="cm-col-head"><span className="cm-col-title"><i className="cm-dot" /> {col.label}</span><span className="cm-col-count">{col.cards.length}</span></div>
                  {col.cards.map((c, i) => (
                    <article key={c.id} className="cm-kcard" onClick={() => abrir(c)}>
                      <div className={`cm-kthumb ${GRADS[i % 4]}`} data-format={(c.tipo ?? 'conteúdo').toUpperCase()} />
                      <h4>{c.titulo}</h4>
                      <p>{c.canal ? c.canal : 'Sem canal'}{c.data_publicacao ? ` · ${new Date(c.data_publicacao).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}` : ''}</p>
                      <div className="cm-kfoot">
                        <span className={`cm-status-pill ${STATUS_PILL[c.status] ?? 'review'}`}>{STATUS_LABEL[c.status] ?? c.status}</span>
                        <span className="cm-due">{c.pilar ? c.pilar.replace(/_/g, ' ') : ''}</span>
                      </div>
                    </article>
                  ))}
                  {col.cards.length === 0 && <div className="cm-empty" style={{ padding: 14, fontSize: 12 }}>Vazio</div>}
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>

      {/* Drawer de criação/edição (reutiliza o do ERP — totalmente funcional) */}
      <ConteudoDrawer
        open={drawer.open}
        conteudo={drawer.conteudo}
        onClose={fechar}
        onSaved={load}
        onDelete={fechar}
        googleToken={null}
        metaAccount={null}
      />
    </div>
  )
}
