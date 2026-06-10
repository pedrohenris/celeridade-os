/**
 * CeleridadeMarketing.jsx — Central de conteúdo standalone (abre em nova aba).
 * Design system premium (conceito da designer) + dados reais da tabela `conteudos`.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { tenantPath } from '../lib/tenant'
import ConteudoDrawer from '../components/ConteudoDrawer.jsx'
import TipoConteudoIcon from '../components/TipoConteudoIcon.jsx'
import BlogManager from '../components/blog/BlogManager.jsx'
import { toast } from '../lib/toast'
import '../styles/celeridadeMarketing.css'

const LOGO_CELERIDADE = 'https://magenta-panther-881806.hostingersite.com/hcgi/platform/api/files/pbc_1380797434/6tfyuqbiia81hob/logotipo_celeridade_jhek0afvbq.png'
const LOGO_AISTART = 'https://magenta-panther-881806.hostingersite.com/hcgi/platform/api/files/pbc_1380797434/zif407h0oz4u0tc/logo_i6vv2me98n.png'

const GRADS = ['cm-g-a', 'cm-g-b', 'cm-g-c', 'cm-g-d']

function tipoPorArquivo(file) {
  const ext = (file.name.split('.').pop() ?? '').toLowerCase()
  if (['mp4', 'mov', 'avi', 'webm'].includes(ext)) return 'video'
  return 'post'
}
function midiaTipo(file) {
  const ext = (file.name.split('.').pop() ?? '').toLowerCase()
  if (['mp4', 'mov', 'avi', 'webm'].includes(ext)) return 'video'
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(ext)) return 'imagem'
  return 'documento'
}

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
  const blogRef = useRef(null)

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

  // ── Upload de mídia direto: cria o conteúdo JÁ com a mídia e abre o editor ──
  const [enviandoMidia, setEnviandoMidia] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef(null)

  async function criarComMidia(fileList) {
    const lista = Array.from(fileList || []).filter(f => f.type.startsWith('image/') || f.type.startsWith('video/'))
    if (!lista.length) { toast.error('Solte imagens ou vídeos.'); return }
    setEnviandoMidia(true)
    try {
      const primeiro = lista[0]
      const baseNome = primeiro.name.replace(/\.[^.]+$/, '')
      const { data: novo, error } = await supabase.from('conteudos')
        .insert({ titulo: baseNome, tipo: tipoPorArquivo(primeiro), status: 'ideia', canal: 'instagram', responsavel: user?.id ?? null })
        .select().single()
      if (error) throw error
      let ordem = 0
      for (const file of lista) {
        const path = tenantPath(novo.id, `${Date.now()}-${file.name}`)
        const { error: upErr } = await supabase.storage.from('conteudo-midias').upload(path, file, { contentType: file.type, upsert: false })
        if (upErr) { console.warn(upErr); continue }
        const { data: urlData } = supabase.storage.from('conteudo-midias').getPublicUrl(path)
        await supabase.from('conteudo_midias').insert({
          conteudo_id: novo.id, nome: file.name, tipo: midiaTipo(file), storage_path: path,
          url_publica: urlData?.publicUrl, tamanho_bytes: file.size, ordem: ordem++,
        })
      }
      toast.success(`Conteúdo criado com ${lista.length} mídia(s). Complete os detalhes.`)
      await load()
      abrir(novo)
    } catch (e) {
      toast.error('Falha ao criar: ' + (e.message ?? e))
    } finally {
      setEnviandoMidia(false)
    }
  }

  // Drag-and-drop em qualquer lugar da tela
  useEffect(() => {
    let depth = 0
    const onOver = (e) => { e.preventDefault() }
    const onEnter = (e) => { if (e.dataTransfer?.types?.includes('Files')) { depth++; setDragOver(true) } }
    const onLeave = () => { depth = Math.max(0, depth - 1); if (depth === 0) setDragOver(false) }
    const onDrop = (e) => {
      e.preventDefault(); depth = 0; setDragOver(false)
      if (e.dataTransfer?.files?.length) criarComMidia(e.dataTransfer.files)
    }
    window.addEventListener('dragover', onOver)
    window.addEventListener('dragenter', onEnter)
    window.addEventListener('dragleave', onLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', onOver)
      window.removeEventListener('dragenter', onEnter)
      window.removeEventListener('dragleave', onLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [user?.id])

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
          <div className="cm-brand" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
            <img
              src={LOGO_CELERIDADE}
              alt="Celeridade"
              style={{ height: 34, width: 'auto', objectFit: 'contain', objectPosition: 'left' }}
              onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex' }}
            />
            <div style={{ display: 'none', alignItems: 'center', gap: 10 }}>
              <div className="cm-logo">C</div>
              <h1 style={{ margin: 0 }}>Celeridade</h1>
            </div>
            <span style={{ fontSize: 11, color: 'var(--cm-muted)', fontWeight: 700, letterSpacing: '.02em' }}>
              Marketing Intelligence
            </span>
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
            <button className="cm-nav-link" onClick={() => scrollTo(blogRef)}>
              <span className="cm-nav-left"><i className="cm-dot" /> Blog</span><span>→</span>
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
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '14px 12px 4px', marginTop: 6, borderTop: '1px solid var(--cm-line)' }}>
              <span style={{ fontSize: 9, color: '#b9bccb', fontWeight: 700, letterSpacing: '.05em', textTransform: 'uppercase' }}>powered by</span>
              <img src={LOGO_AISTART} alt="AI Start" style={{ height: 13, width: 'auto', opacity: 0.5, objectFit: 'contain' }}
                onError={e => { e.target.replaceWith(Object.assign(document.createElement('span'), { textContent: 'AI Start', style: 'font-size:10px;color:#b9bccb;font-weight:800' })) }} />
            </div>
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
              <p>Arraste a mídia direto para a tela (ou clique abaixo). O conteúdo é criado já com o arquivo anexado — depois é só completar roteiro, legenda e canal.</p>
              <label className="cm-dropzone" style={dragOver ? { borderColor: '#2222ff', background: 'rgba(34,34,255,.10)' } : undefined}>
                <input ref={fileInputRef} type="file" multiple accept="image/*,video/*"
                  onChange={e => { if (e.target.files?.length) criarComMidia(e.target.files); e.target.value = '' }} />
                <div>
                  <strong>{enviandoMidia ? '⏳ Enviando mídia…' : '📎 Arraste ou clique para anexar'}</strong>
                  <span>Imagem ou vídeo · cria o conteúdo já com a mídia</span>
                </div>
              </label>
              <button type="button" className="cm-btn ghost" style={{ marginTop: 12, width: '100%' }} onClick={() => abrir(null)}>
                Criar em branco (sem mídia)
              </button>
            </div>
          </section>

          {/* Alerta de aprovações pendentes */}
          {aprovacao > 0 && (
            <div className="cm-panel" style={{ borderLeft: '4px solid #FFD000', padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 20 }}>⏳</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 900, fontSize: 14 }}>{aprovacao} conteúdo(s) aguardando aprovação</div>
                <div style={{ fontSize: 12, color: 'var(--cm-muted)' }}>Revise e aprove para liberar a publicação.</div>
              </div>
              <button className="cm-btn yellow" onClick={() => { setLibTab('aprovacao'); scrollTo(libRef) }}>Ver aprovações</button>
            </div>
          )}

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
                  {tipos.slice(0, 6).map(([t, n]) => (
                    <article key={t} className="cm-type">
                      <div className="cm-type-icon"><TipoConteudoIcon tipo={t} size={20} /></div>
                      <h3 style={{ textTransform: 'capitalize' }}>{t.replace(/_/g, ' ')}</h3><span>{n} {n === 1 ? 'peça' : 'peças'}</span>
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
                      <span className="cm-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, textTransform: 'capitalize' }}>
                        <TipoConteudoIcon tipo={c.tipo} size={13} /> {(c.tipo ?? 'conteúdo').replace(/_/g, ' ')}
                      </span>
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

          {/* Blog (CMS — grava direto no blog público em SSR) */}
          <div ref={blogRef} style={{ marginTop: 28 }}>
            <div className="cm-section-head">
              <div>
                <h2>Blog</h2>
                <p>Escreva, edite e publique artigos no blog público (blog.aistart.com.br). Publicar grava no ar em segundos.</p>
              </div>
            </div>
            <div className="cm-panel" style={{ padding: 18 }}>
              <BlogManager />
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

      {/* Overlay de arrastar mídia para a tela */}
      {(dragOver || enviandoMidia) && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 300,
          background: 'rgba(34,34,255,.14)', backdropFilter: 'blur(3px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
        }}>
          <div style={{
            background: '#fff', borderRadius: 28, padding: '36px 48px', textAlign: 'center',
            border: '2px dashed #2222ff', boxShadow: '0 30px 90px rgba(17,18,26,.25)',
          }}>
            <div style={{ fontSize: 44, marginBottom: 10 }}>{enviandoMidia ? '⏳' : '📎'}</div>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#11121a' }}>
              {enviandoMidia ? 'Enviando mídia…' : 'Solte para criar o conteúdo'}
            </div>
            <div style={{ fontSize: 13, color: '#72758a', marginTop: 4 }}>
              {enviandoMidia ? 'Quase lá' : 'Imagem ou vídeo · vira um conteúdo novo na hora'}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
