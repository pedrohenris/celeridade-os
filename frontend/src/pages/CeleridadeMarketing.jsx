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
import FormatosModal from '../components/marketing/FormatosModal.jsx'
import PostsPublicados from '../components/marketing/PostsPublicados.jsx'
import InsightsCharts from '../components/marketing/InsightsCharts.jsx'
import CanaisMarketing from '../components/marketing/CanaisMarketing.jsx'
import MetaStatusPill from '../components/MetaStatusPill.jsx'
import { IconMarketing } from '../components/Icons.jsx'
import { listarFormatos } from '../lib/formatos.js'
import { listarContasIG } from '../lib/metaContas.js'
import { toast } from '../lib/toast'
import '../styles/celeridadeMarketing.css'

const LOGO_CELERIDADE = '/celeridade-logo.png'
const LOGO_AISTART = '/aistart.png'

const GRADS = ['cm-g-a', 'cm-g-b', 'cm-g-c', 'cm-g-d']

// Miniatura real do post do Instagram (se houver) sobre o card; senão usa o gradiente
const bgThumb = (url) => url
  ? { backgroundImage: `url("${url}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
  : undefined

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
  const [formatos, setFormatos] = useState([])
  const [formatosOpen, setFormatosOpen] = useState(false)
  const [metaAccount, setMetaAccount] = useState(null)
  const [contasIG, setContasIG] = useState([])
  const [contaSel, setContaSel] = useState('todas')  // 'todas' = soma de todas as contas
  const kanbanRef = useRef(null)
  const libRef = useRef(null)
  const blogRef = useRef(null)
  const canaisRef = useRef(null)

  useEffect(() => { load() }, [])

  // Deep-link: /celeridade-marketing?conteudo=<id> abre o card direto (ex.: link do WhatsApp)
  useEffect(() => {
    const cid = new URLSearchParams(window.location.search).get('conteudo')
    if (cid) {
      abrir({ id: cid })
      window.history.replaceState({}, '', '/celeridade-marketing')
    }
  }, [])

  async function load() {
    setLoading(true)
    const [{ data }, fs, contas] = await Promise.all([
      supabase.from('conteudos').select('*').order('created_at', { ascending: false }),
      listarFormatos(),
      listarContasIG(),
    ])
    setConteudos(data ?? [])
    setFormatos(fs)
    setContasIG(contas ?? [])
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

  // ── Escopo das métricas por conta de Instagram (Todas = soma de todas) ──
  const conteudosMetricas = useMemo(
    () => (contaSel === 'todas' ? conteudos : conteudos.filter(c => c.meta_account_id === contaSel)),
    [conteudos, contaSel],
  )

  // ── Métricas reais ──
  const metricas = useMemo(() => {
    const postados = conteudosMetricas.filter(c => c.status === 'postado')
    const alcance = postados.reduce((s, c) => s + Number(c.kpi_alcance || 0), 0)
    const eng = postados.reduce((s, c) => s + Number(c.kpi_engajamento || 0), 0)
    const salvos = postados.reduce((s, c) => s + Number(c.kpi_salvamentos || 0), 0)
    const engPct = alcance > 0 ? ((eng / alcance) * 100).toFixed(1) : '0'
    const now = new Date()
    const inicioMes = new Date(now.getFullYear(), now.getMonth(), 1)
    const postadosMes = postados.filter(c => c.data_postagem_real && new Date(c.data_postagem_real) >= inicioMes).length
    return { alcance, engPct, salvos, postadosMes, totalPostados: postados.length }
  }, [conteudosMetricas])

  // ── Top postagens (por alcance) ──
  const topPosts = useMemo(() =>
    conteudosMetricas.filter(c => c.status === 'postado')
      .sort((a, b) => Number(b.kpi_alcance || 0) - Number(a.kpi_alcance || 0))
      .slice(0, 4)
  , [conteudosMetricas])

  // ── Ranking por Formato (posts publicados, agregado) ──
  const rankingFormatos = useMemo(() => {
    const byId = Object.fromEntries(formatos.map(f => [f.id, f]))
    const agg = {}
    for (const c of conteudosMetricas) {
      if (c.status !== 'postado' || !c.formato_id) continue
      const a = agg[c.formato_id] ?? { id: c.formato_id, nome: byId[c.formato_id]?.nome ?? 'Formato', cor: byId[c.formato_id]?.cor || '#2222FF', posts: 0, alcance: 0, eng: 0 }
      a.posts++; a.alcance += Number(c.kpi_alcance || 0); a.eng += Number(c.kpi_engajamento || 0)
      agg[c.formato_id] = a
    }
    return Object.values(agg)
      .map(a => ({ ...a, engPct: a.alcance ? (a.eng / a.alcance * 100) : 0 }))
      .sort((x, y) => y.alcance - x.alcance)
  }, [conteudosMetricas, formatos])

  // ── Tipos de conteúdo (contagem real) ──
  const tipos = useMemo(() => {
    const m = {}
    for (const c of conteudosMetricas) { const t = c.tipo || 'outro'; m[t] = (m[t] || 0) + 1 }
    return Object.entries(m).sort((a, b) => b[1] - a[1])
  }, [conteudosMetricas])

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
    <div className="cm-app cm-embed space-y-5">
      {/* Header no padrão do ERP (substitui a sidebar/topbar próprios da página) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl flex items-center gap-2"><span className="text-blue"><IconMarketing width={20} height={20} /></span> Marketing / Conteúdo</h2>
          <p className="text-sm text-gray">Planeje, produza e publique — métricas, kanban, biblioteca e blog num só lugar.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button className="btn-secondary" onClick={() => setFormatosOpen(true)}>Formatos</button>
          <MetaStatusPill onAccountChange={setMetaAccount} />
          <button className="btn-primary" onClick={() => abrir(null)}>+ Novo conteúdo</button>
        </div>
      </div>

      <label className="flex items-center gap-2 glass-chip rounded-pill px-3.5 py-2 max-w-xl">
        <span className="text-gray text-[13px]">⌘</span>
        <input className="bg-transparent outline-none text-[13px] placeholder:text-gray w-full" placeholder="Buscar por título, canal, formato…" value={busca} onChange={e => setBusca(e.target.value)} />
      </label>

          {/* Seletor de conta de Instagram — métricas por conta ou soma de todas */}
          {contasIG.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
              <span style={{ fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--cm-muted)' }}>Resultados de</span>
              <button type="button" onClick={() => setContaSel('todas')}
                className={['cm-btn', contaSel === 'todas' ? 'yellow' : 'ghost'].join(' ')} style={{ padding: '6px 14px' }}>
                ✦ Todas as contas
              </button>
              {contasIG.map(c => (
                <button key={c.id} type="button" onClick={() => setContaSel(c.id)}
                  className={['cm-btn', contaSel === c.id ? 'yellow' : 'ghost'].join(' ')} style={{ padding: '6px 14px' }}>
                  @{c.ig_name}
                </button>
              ))}
            </div>
          )}

          {/* Hero + atalho criar */}
          <section className="cm-hero">
            <div className="cm-metrics" style={{ gridTemplateColumns: '1fr 1fr', margin: 0 }}>
              <article className="cm-metric"><div className="cm-metric-label">Alcance total <span>↗</span></div><div className="cm-metric-value">{fmtCompact(metricas.alcance)}</div><span className="cm-trend">{metricas.totalPostados} posts analisados</span></article>
              <article className="cm-metric"><div className="cm-metric-label">Engajamento <span>⚡</span></div><div className="cm-metric-value">{metricas.engPct}%</div><span className="cm-trend">média por alcance</span></article>
              <article className="cm-metric"><div className="cm-metric-label">Salvamentos <span>★</span></div><div className="cm-metric-value">{fmtCompact(metricas.salvos)}</div><span className="cm-trend">conteúdo útil</span></article>
              <article className="cm-metric"><div className="cm-metric-label">Postados no mês <span>◎</span></div><div className="cm-metric-value">{metricas.postadosMes}</div><span className="cm-trend">{prontos} agendados</span></article>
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
            <div className="cm-panel glass-ambar" style={{ padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 20 }}>⏳</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 900, fontSize: 14 }}>{aprovacao} conteúdo(s) aguardando aprovação</div>
                <div style={{ fontSize: 12, color: 'var(--cm-muted)' }}>Revise e aprove para liberar a publicação.</div>
              </div>
              <button className="cm-btn yellow" onClick={() => { setLibTab('aprovacao'); scrollTo(libRef) }}>Ver aprovações</button>
            </div>
          )}

          {/* Gráficos de performance do Instagram (destaque, no topo) */}
          <InsightsCharts rankingFormatos={rankingFormatos} tipos={tipos} contaSel={contaSel} />

          {/* Canais de aquisição */}
          <div ref={canaisRef}><CanaisMarketing /></div>

          {/* Top postagens (real) */}
          <section className="cm-dash" style={{ gridTemplateColumns: '1fr' }}>
            <article className="cm-panel">
              <div className="cm-panel-header"><h3 className="cm-panel-title">Top postagens</h3><span className="cm-status-pill approved">por alcance</span></div>
              <div className="cm-panel-body cm-ranking">
                {topPosts.length === 0 ? (
                  <div className="cm-empty">Nenhum conteúdo publicado com métricas ainda.</div>
                ) : topPosts.map((c, i) => (
                  <div key={c.id} className="cm-rank" onClick={() => abrir(c)}>
                    <div className={`cm-rank-thumb ${c.ig_thumbnail_url ? '' : GRADS[i % 4]}`} style={bgThumb(c.ig_thumbnail_url)} />
                    <div><strong>{c.titulo}</strong><span>{fmtCompact(c.kpi_alcance)} alcance · {fmtCompact(c.kpi_salvamentos)} salvos</span></div>
                    <div className="cm-rank-num">#{i + 1}</div>
                  </div>
                ))}
              </div>
            </article>
          </section>

          {/* Performance por Formato + categorização */}
          <section className="cm-dash">
            <article className="cm-panel">
              <div className="cm-panel-header"><h3 className="cm-panel-title">Ranking por Formato</h3><span className="cm-status-pill approved">por alcance</span></div>
              <div className="cm-panel-body cm-ranking">
                {rankingFormatos.length === 0 ? (
                  <div className="cm-empty">Categorize posts com um Formato (ao lado) para ver o ranking.</div>
                ) : rankingFormatos.map((f, i) => (
                  <div key={f.id} className="cm-rank">
                    <span style={{ width: 12, height: 12, borderRadius: 999, background: f.cor, flexShrink: 0 }} />
                    <div><strong>{f.nome}</strong><span>{f.posts} post{f.posts > 1 ? 's' : ''} · {fmtCompact(f.alcance)} alcance · {f.engPct.toFixed(1)}% eng.</span></div>
                    <div className="cm-rank-num">#{i + 1}</div>
                  </div>
                ))}
              </div>
            </article>
            <article className="cm-panel">
              <div className="cm-panel-header"><h3 className="cm-panel-title">Categorizar publicados</h3><button className="cm-btn ghost" onClick={() => setFormatosOpen(true)}>Gerenciar formatos</button></div>
              <div className="cm-panel-body">
                <PostsPublicados onChange={load} />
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
                    <div className={`cm-asset-thumb ${c.ig_thumbnail_url ? '' : GRADS[i % 4]}`} style={bgThumb(c.ig_thumbnail_url)}>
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
                      <div className={`cm-kthumb ${c.ig_thumbnail_url ? '' : GRADS[i % 4]}`} style={bgThumb(c.ig_thumbnail_url)} data-format={(c.tipo ?? 'conteúdo').toUpperCase()} />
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

      {/* Drawer de criação/edição (reutiliza o do ERP — totalmente funcional) */}
      <ConteudoDrawer
        open={drawer.open}
        conteudo={drawer.conteudo}
        onClose={fechar}
        onSaved={load}
        onDelete={fechar}
        googleToken={null}
        metaAccount={metaAccount}
      />

      <FormatosModal open={formatosOpen} onClose={() => setFormatosOpen(false)} onChange={load} />


      {/* Overlay de arrastar mídia para a tela */}
      {(dragOver || enviandoMidia) && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 300,
          background: 'rgba(34,34,255,.14)', backdropFilter: 'blur(3px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none',
        }}>
          <div className="glass-strong" style={{
            borderRadius: 28, padding: '36px 48px', textAlign: 'center',
            border: '2px dashed rgba(34,34,255,.55)',
          }}>
            <div style={{ fontSize: 44, marginBottom: 10 }}>{enviandoMidia ? '⏳' : '📎'}</div>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#0F1B2D' }}>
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
