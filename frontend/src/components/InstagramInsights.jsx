/**
 * InstagramInsights.jsx
 * Dashboard visual de performance do Instagram — charts + ligação com calendário de conteúdo.
 */

import { useEffect, useState, useRef } from 'react'
import { Bar, Doughnut } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, BarElement,
  ArcElement, Tooltip, Legend,
} from 'chart.js'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import {
  getIGProfile, getRecentIGPosts, getMediaInsightsFull,
  requestFBLogin, resolveIGAccount, saveMetaAccount,
} from '../lib/metaGraph'

// Detecta erro de token invalidado pelo Meta (troca de senha, sessão revogada, etc.)
function isTokenInvalido(msg = '') {
  return /access token|session has been invalidated|OAuthException|code 190|expired/i.test(String(msg))
}

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend)

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmt = (n) => {
  if (n == null || n === '') return '—'
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000)     return `${(n / 1_000).toFixed(1)}k`
  return String(n)
}

const fmtDate = (iso) => {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

const sameDay = (a, b) => {
  const da = new Date(a), db = new Date(b)
  return da.getFullYear() === db.getFullYear() &&
         da.getMonth() === db.getMonth() &&
         da.getDate() === db.getDate()
}

// ─── KPI Card ─────────────────────────────────────────────────────────────────

function KpiCard({ label, value, icon, color, sub, loading }) {
  return (
    <div className="card p-5 flex flex-col gap-1">
      <div className="text-[10px] font-semibold uppercase tracking-widest text-gray">{label}</div>
      <div className="flex items-end gap-2 mt-1">
        <span className="text-[26px] font-display font-bold leading-none" style={{ color }}>{value}</span>
        <span className="text-lg leading-none mb-0.5">{icon}</span>
      </div>
      {sub && <div className="text-[11px] text-gray mt-0.5">{sub}</div>}
      {loading && <div className="mt-2 h-0.5 rounded bg-border animate-pulse" />}
    </div>
  )
}

// ─── Post Card (estilo Clippy) ────────────────────────────────────────────────

function PostCard({ post, ins = {}, conteudo }) {
  const thumb      = post.thumbnail_url ?? post.media_url
  const isReel     = post.media_product_type === 'REELS'
  const isCarousel = post.media_type === 'CAROUSEL_ALBUM'
  const hasIns     = Object.keys(ins).length > 0
  const icon       = isReel ? '🎬' : isCarousel ? '🎠' : '🖼'
  const typeLabel  = isReel ? 'Reels' : isCarousel ? 'Carrossel' : 'Post'
  const engPct     = ins.reach > 0 ? ((ins.total_interactions / ins.reach) * 100).toFixed(1) : null
  const caption    = (post.caption ?? '').split('\n')[0].slice(0, 60) || `${typeLabel} de ${fmtDate(post.timestamp)}`

  return (
    <a
      href={post.permalink}
      target="_blank"
      rel="noreferrer"
      className="group card overflow-hidden hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 block"
    >
      {/* Thumbnail */}
      <div className="relative aspect-[4/3] bg-surface-2 overflow-hidden">
        {thumb
          ? <img src={thumb} alt={caption} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300" loading="lazy" />
          : <div className="w-full h-full flex items-center justify-center text-4xl">{icon}</div>
        }

        {/* Badge tipo (top-left) */}
        <div className="absolute top-2 left-2 flex items-center gap-1 bg-black/65 backdrop-blur-sm text-white text-[10px] font-medium px-2 py-0.5 rounded-full">
          <span>{icon}</span>
          <span>{typeLabel}</span>
        </div>

        {/* Badge calendário linkado (top-right) */}
        {conteudo && (
          <div
            title={`📅 Calendário: ${conteudo.titulo}`}
            className="absolute top-2 right-2 bg-blue-500 text-white text-[10px] font-medium px-2 py-0.5 rounded-full"
          >📅 Planejado</div>
        )}

        {/* Data (bottom-right) */}
        <div className="absolute bottom-2 right-2 bg-white/95 text-[10px] font-medium px-2 py-0.5 rounded text-[#0F172A]">
          {fmtDate(post.timestamp)}
        </div>
      </div>

      {/* Corpo do card */}
      <div className="p-3 space-y-2">
        {/* Caption */}
        <div className="text-[12px] font-semibold text-[#0F172A] line-clamp-2 leading-snug min-h-[2.5rem]">
          {caption}
        </div>

        {/* Conteúdo planejado (se linkado) */}
        {conteudo && (
          <div className="flex items-center gap-1.5 text-[10px] text-blue-light bg-blue-50 px-2 py-1 rounded">
            <span>📅</span>
            <span className="truncate font-medium">{conteudo.titulo}</span>
          </div>
        )}

        {/* Métricas em linha */}
        <div className="grid grid-cols-4 gap-1 pt-2 border-t border-border">
          <Metric icon="👁"  label="Alcance" val={hasIns ? fmt(ins.reach) : '—'} color="#3B82F6" />
          <Metric icon="❤️" label="Engaj."  val={hasIns ? fmt(ins.total_interactions) : '—'} color="#DD2A7B" />
          <Metric icon="🔖" label="Salvos"  val={hasIns ? fmt(ins.saved) : '—'} color="#7C3AED" />
          <Metric icon="📊" label="Taxa"    val={engPct ? `${engPct}%` : '—'} color="#14B8A6" />
        </div>
      </div>
    </a>
  )
}

function Metric({ icon, label, val, color }) {
  return (
    <div className="text-center">
      <div className="text-[10px] mb-0.5">{icon}</div>
      <div className="text-[12px] font-bold leading-none" style={{ color }}>{val}</div>
      <div className="text-[9px] text-gray mt-0.5">{label}</div>
    </div>
  )
}

// ─── Top Post Card ────────────────────────────────────────────────────────────

function TopPostCard({ post, ins, rank, conteudo }) {
  const thumb  = post.thumbnail_url ?? post.media_url
  const engPct = ins.reach > 0 ? ((ins.total_interactions / ins.reach) * 100).toFixed(1) : '—'

  return (
    <a
      href={post.permalink}
      target="_blank"
      rel="noreferrer"
      className="flex-shrink-0 w-44 card overflow-hidden hover:shadow-md transition-shadow"
    >
      <div className="relative h-40 bg-surface-2">
        {thumb
          ? <img src={thumb} alt="" className="w-full h-full object-cover" loading="lazy" />
          : <div className="w-full h-full flex items-center justify-center text-3xl">📷</div>
        }
        <div className="absolute top-2 left-2 w-6 h-6 rounded-full bg-black/70 flex items-center justify-center text-[10px] font-bold text-white">
          #{rank}
        </div>
        {conteudo && (
          <div className="absolute top-2 right-2 text-[10px] bg-blue-500 text-white px-1.5 py-0.5 rounded">📅</div>
        )}
      </div>
      <div className="p-2.5 space-y-1">
        <div className="text-[10px] text-gray">{fmtDate(post.timestamp)}</div>
        {conteudo && <div className="text-[10px] text-blue-light font-medium truncate">{conteudo.titulo}</div>}
        <div className="grid grid-cols-2 gap-1 mt-1">
          {[
            { label: 'Alcance',  val: fmt(ins.reach) },
            { label: 'Engaj.',   val: fmt(ins.total_interactions) },
            { label: 'Taxa',     val: engPct !== '—' ? `${engPct}%` : '—' },
            { label: 'Salvos',   val: fmt(ins.saved) },
          ].map(m => (
            <div key={m.label}>
              <div className="text-[12px] font-bold">{m.val}</div>
              <div className="text-[9px] text-gray">{m.label}</div>
            </div>
          ))}
        </div>
      </div>
    </a>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────

export default function InstagramInsights() {
  const { user } = useAuth()

  const [accounts,     setAccounts]     = useState([])
  const [loadingAccs,  setLoadingAccs]  = useState(true)
  const [selected,     setSelected]     = useState(null)
  const [profile,      setProfile]      = useState(null)
  const [posts,        setPosts]        = useState([])
  const [postsError,   setPostsError]   = useState('')
  const [insights,     setInsights]     = useState({})
  const [loadingPosts, setLoadingPosts] = useState(false)
  const [loadingIns,   setLoadingIns]   = useState(false)
  const [conteudos,    setConteudos]    = useState([])
  const [lastFetch,    setLastFetch]    = useState(null)
  const [reconectando, setReconectando] = useState(false)

  const insightsFetchId = useRef(0)

  // Reconecta o Instagram (token foi invalidado pelo Meta) — re-autoriza e atualiza o token
  async function reconectar() {
    setReconectando(true)
    setPostsError('')
    try {
      const userToken = await requestFBLogin()
      const acc = await resolveIGAccount(userToken)
      saveMetaAccount({
        pageToken: acc.pageToken, igUserId: acc.igUserId, igUsername: acc.igUsername,
        pageId: acc.pageId, pageName: acc.pageName,
      })
      if (user?.id) {
        await supabase.from('meta_accounts').upsert({
          user_id: user.id, ig_user_id: acc.igUserId, ig_name: acc.igUsername,
          page_token: acc.pageToken,
          expires_at: new Date(Date.now() + 55 * 24 * 60 * 60 * 1000).toISOString(),
          is_active: true, updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,ig_user_id' })
      }
      await loadAccounts()
      // Recarrega com o token novo
      setSelected(s => s ? { ...s, page_token: acc.pageToken, ig_user_id: acc.igUserId, ig_name: acc.igUsername } : s)
    } catch (e) {
      setPostsError(e.message ?? 'Falha ao reconectar')
    } finally {
      setReconectando(false)
    }
  }

  // ── Carrega dados ───────────────────────────────────────────────────────────

  useEffect(() => {
    if (!user?.id) return
    loadAccounts()
    loadConteudos()
  }, [user?.id])

  async function loadAccounts() {
    setLoadingAccs(true)
    const { data } = await supabase
      .from('meta_accounts').select('*')
      .eq('user_id', user.id).eq('is_active', true)
      .order('created_at', { ascending: true })
    setLoadingAccs(false)
    setAccounts(data ?? [])
    if (data?.length && !selected) setSelected(data[0])
  }

  async function loadConteudos() {
    const { data } = await supabase
      .from('conteudos')
      .select('id,titulo,tipo,canal,pilar,data_publicacao,ig_media_id,status')
      .in('canal', ['instagram', 'Instagram'])
      .not('data_publicacao', 'is', null)
    setConteudos(data ?? [])
  }

  useEffect(() => {
    if (!selected) return
    loadProfileAndPosts()
  }, [selected?.ig_user_id])

  // Recarrega ao voltar pra aba (capta posts novos sem F5)
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState === 'visible' && selected) loadProfileAndPosts()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [selected?.ig_user_id]) // eslint-disable-line

  async function loadProfileAndPosts() {
    insightsFetchId.current++
    setLoadingPosts(true)
    setProfile(null)
    setPosts([])
    setInsights({})
    setPostsError('')
    try {
      const [prof, postsRes] = await Promise.allSettled([
        getIGProfile(selected.page_token, selected.ig_user_id),
        getRecentIGPosts(selected.page_token, selected.ig_user_id, 50),
      ])
      if (prof.status    === 'fulfilled') setProfile(prof.value)
      if (postsRes.status === 'fulfilled') {
        const fetched = postsRes.value
        setPosts(fetched)
        setLastFetch(new Date())
        // Debug: mostra ao usuário no console os posts retornados pela Meta
        if (fetched.length > 0) {
          console.log(`[IG] ${fetched.length} posts retornados pela Meta API.`)
          console.log(`[IG] Mais recente: ${fetched[0]?.timestamp} (${fetched[0]?.media_type}/${fetched[0]?.media_product_type})`)
          console.log(`[IG] Mais antigo:  ${fetched[fetched.length - 1]?.timestamp}`)
          console.table(fetched.slice(0, 10).map(p => ({
            data: new Date(p.timestamp).toLocaleString('pt-BR'),
            tipo: `${p.media_type}/${p.media_product_type}`,
            caption: (p.caption ?? '').slice(0, 40),
          })))
        }
      }
      else setPostsError(postsRes.reason?.message ?? 'Erro ao carregar posts')
    } catch (err) {
      setPostsError(err.message)
    } finally {
      setLoadingPosts(false)
    }
  }

  useEffect(() => {
    if (!posts.length || !selected) return
    fetchInsightsBatch()
  }, [posts]) // eslint-disable-line

  async function fetchInsightsBatch() {
    const fetchId = ++insightsFetchId.current
    setLoadingIns(true)
    const acc = {}
    for (let i = 0; i < posts.length; i += 5) {
      if (insightsFetchId.current !== fetchId) return
      const batch = posts.slice(i, i + 5)
      const res = await Promise.allSettled(
        batch.map(p =>
          getMediaInsightsFull(selected.page_token, p.id, p.media_type, p.media_product_type)
            .then(ins => ({ id: p.id, ins }))
        )
      )
      res.forEach(r => { if (r.status === 'fulfilled' && r.value?.id) acc[r.value.id] = r.value.ins })
    }
    if (insightsFetchId.current === fetchId) { setInsights(acc); setLoadingIns(false) }
  }

  // ── Linkagem post ↔ conteúdo ───────────────────────────────────────────────

  function findConteudo(post) {
    if (!post?.timestamp) return null
    return conteudos.find(c =>
      (c.ig_media_id && c.ig_media_id === post.id) ||
      (c.data_publicacao && sameDay(c.data_publicacao, post.timestamp))
    ) ?? null
  }

  async function linkPost(post, conteudo) {
    await supabase.from('conteudos').update({ ig_media_id: post.id }).eq('id', conteudo.id)
    setConteudos(prev => prev.map(c => c.id === conteudo.id ? { ...c, ig_media_id: post.id } : c))
  }

  // ── Métricas agregadas ─────────────────────────────────────────────────────

  const vals = Object.values(insights)
  const totalReach  = vals.reduce((s, v) => s + (v.reach ?? 0), 0)
  const totalEng    = vals.reduce((s, v) => s + (v.total_interactions ?? 0), 0)
  const totalImp    = vals.reduce((s, v) => s + (v.impressions ?? 0), 0)
  const totalSaved  = vals.reduce((s, v) => s + (v.saved ?? 0), 0)
  const avgEng      = totalReach > 0 ? ((totalEng / totalReach) * 100).toFixed(1) : null

  // Posts enriquecidos
  const enriched = posts
    .filter(p => insights[p.id])
    .map(p => ({ ...p, ins: insights[p.id] }))

  const topPosts = [...enriched]
    .sort((a, b) => (b.ins.total_interactions ?? 0) - (a.ins.total_interactions ?? 0))
    .slice(0, 5)

  const byDate = [...enriched].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp)).slice(-10)

  // ── Chart configs ──────────────────────────────────────────────────────────

  const barData = {
    labels: byDate.map(p => fmtDate(p.timestamp)),
    datasets: [
      {
        label: 'Alcance',
        data: byDate.map(p => p.ins.reach ?? 0),
        backgroundColor: 'rgba(59,130,246,0.85)',
        borderRadius: 5,
        borderSkipped: false,
      },
      {
        label: 'Engajamento',
        data: byDate.map(p => p.ins.total_interactions ?? 0),
        backgroundColor: 'rgba(221,42,123,0.85)',
        borderRadius: 5,
        borderSkipped: false,
      },
    ],
  }

  const barOpts = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'top', labels: { boxWidth: 10, font: { size: 11 } } }, tooltip: { mode: 'index' } },
    scales: {
      x: { grid: { display: false }, ticks: { font: { size: 10 } } },
      y: { grid: { color: '#F1F5F9' }, ticks: { font: { size: 10 }, callback: v => fmt(v) } },
    },
  }

  const reelCount     = posts.filter(p => p.media_product_type === 'REELS').length
  const carouselCount = posts.filter(p => p.media_type === 'CAROUSEL_ALBUM').length
  const imageCount    = posts.filter(p => p.media_type === 'IMAGE' && p.media_product_type !== 'REELS').length

  const donutLabels = ['Reels', 'Carrossel', 'Imagem'].filter((_, i) => [reelCount, carouselCount, imageCount][i] > 0)
  const donutValues = [reelCount, carouselCount, imageCount].filter(v => v > 0)
  const donutColors = ['#DD2A7B', '#3B82F6', '#14B8A6']

  const donutData = {
    labels: donutLabels,
    datasets: [{ data: donutValues, backgroundColor: donutColors.slice(0, donutLabels.length), borderWidth: 0, hoverOffset: 6 }],
  }

  const donutOpts = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '72%',
    plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 11 }, padding: 12 } } },
  }

  // Conteúdos planejados sem post linkado
  const unlinked = conteudos.filter(c => {
    if (c.ig_media_id) return false // já linkado manualmente
    const matched = posts.some(p => sameDay(p.timestamp, c.data_publicacao))
    return !matched && new Date(c.data_publicacao) <= new Date()
  })

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">

      {/* ── Conta selecionada ─────────────────────────────────────────────── */}
      <div className="card p-4">
        <div className="label-uppercase text-blue-light mb-3">Conta do Instagram</div>
        {loadingAccs ? (
          <div className="h-12 w-48 rounded-card bg-surface-2 animate-pulse" />
        ) : accounts.length === 0 ? (
          <div className="text-[13px] text-gray text-center py-4">
            📸 Nenhuma conta conectada — use o botão <strong>"Conectar Instagram"</strong> no topo.
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            {accounts.map(acc => (
              <button
                key={acc.id}
                onClick={() => setSelected(acc)}
                className={[
                  'flex items-center gap-3 p-3 rounded-card border transition-all text-left',
                  selected?.ig_user_id === acc.ig_user_id
                    ? 'border-[#DD2A7B] bg-gradient-to-br from-[#FFF0F8] to-[#F5F0FF]'
                    : 'border-border bg-surface-2 hover:border-[#DD2A7B]/40',
                ].join(' ')}
              >
                <div style={{
                  width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                  background: 'linear-gradient(135deg,#F58529,#DD2A7B,#8134AF)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'white', fontWeight: 700, fontSize: 13,
                }}>
                  {(acc.ig_name ?? 'IG')[0].toUpperCase()}
                </div>
                <div>
                  <div className="text-[13px] font-semibold text-[#0F172A]">{acc.ig_name ?? `ID ${acc.ig_user_id}`}</div>
                  <div className="text-[10px] text-gray">
                    {profile && selected?.ig_user_id === acc.ig_user_id && profile.followers_count
                      ? `${fmt(profile.followers_count)} seguidores`
                      : 'Instagram Business'}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {selected && (
        <>
          {/* ── Perfil compacto ────────────────────────────────────────────── */}
          {loadingPosts ? (
            <div className="h-20 rounded-card bg-surface-2 animate-pulse" />
          ) : profile ? (
            <div className="card p-4 flex items-center gap-5 flex-wrap">
              <div style={{
                width: 52, height: 52, borderRadius: '50%', flexShrink: 0,
                background: 'linear-gradient(135deg,#F58529,#DD2A7B,#8134AF)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: 'white', fontWeight: 800, fontSize: 20,
              }}>
                {(profile.name ?? 'IG')[0].toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-[15px] font-bold truncate">{profile.name}</div>
                {profile.biography && (
                  <div className="text-[11px] text-gray line-clamp-1 mt-0.5">{profile.biography}</div>
                )}
              </div>
              <div className="flex gap-8 text-center">
                {[
                  { label: 'Posts',      val: fmt(profile.media_count) },
                  { label: 'Seguidores', val: fmt(profile.followers_count) },
                  { label: 'Seguindo',   val: fmt(profile.follows_count) },
                ].map(s => (
                  <div key={s.label}>
                    <div className="text-[20px] font-display font-bold leading-tight">{s.val}</div>
                    <div className="text-[9px] text-gray uppercase tracking-wide mt-0.5">{s.label}</div>
                  </div>
                ))}
              </div>
              <div className="flex flex-col items-end gap-1 ml-auto">
                <button
                  onClick={loadProfileAndPosts}
                  disabled={loadingPosts}
                  className="text-[11px] bg-blue-light text-white px-3 py-1.5 rounded-full font-medium hover:bg-blue-light/90 disabled:opacity-50 transition-colors"
                >
                  {loadingPosts ? '↻ Carregando…' : '↻ Atualizar agora'}
                </button>
                {lastFetch && (
                  <div className="text-[10px] text-gray">
                    Atualizado às {lastFetch.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} · {posts.length} posts
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {postsError && (
            isTokenInvalido(postsError) ? (
              <div className="card p-4 border-l-4 border-yellow bg-yellow/5">
                <div className="flex items-start gap-3 flex-wrap">
                  <span className="text-xl">⚠️</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-bold text-[#92400E] mb-0.5">Conexão do Instagram expirou</div>
                    <p className="text-[12px] text-gray">
                      O token foi invalidado pelo Meta (geralmente após troca de senha do Instagram/Facebook
                      ou por segurança). É preciso reconectar para voltar a sincronizar os dados.
                    </p>
                  </div>
                  <button
                    onClick={reconectar}
                    disabled={reconectando}
                    className="text-[12px] font-semibold px-4 py-2 rounded-input text-white disabled:opacity-60"
                    style={{ background: 'linear-gradient(135deg,#F58529,#DD2A7B,#8134AF)' }}
                  >
                    {reconectando ? 'Reconectando…' : '🔄 Reconectar Instagram'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-[12px] text-red bg-red/10 border border-red/20 rounded-card p-3">
                ⚠️ {postsError}
              </div>
            )
          )}

          {/* Painel de status da sincronização — sempre visível */}
          {posts.length > 0 && (() => {
            const newest    = new Date(posts[0].timestamp)
            const minutesAgo = Math.floor((Date.now() - newest.getTime()) / (1000 * 60))
            const hoursAgo   = minutesAgo / 60
            const daysAgo    = Math.floor(hoursAgo / 24)

            let timeAgo, status, statusColor, bgColor, borderColor, msg
            if (minutesAgo < 60) {
              timeAgo = `${minutesAgo} min atrás`
              status  = 'sincronizado'
              statusColor = 'text-green'
              bgColor = 'bg-green/10'
              borderColor = 'border-green/30'
              msg = 'Dados frescos da Meta Graph API.'
            } else if (hoursAgo < 24) {
              timeAgo = `${Math.floor(hoursAgo)}h atrás`
              status  = 'sincronizado'
              statusColor = 'text-green'
              bgColor = 'bg-green/10'
              borderColor = 'border-green/30'
              msg = 'Dados atualizados.'
            } else {
              timeAgo = `${daysAgo} dia${daysAgo > 1 ? 's' : ''} atrás`
              status  = 'aguardando indexação'
              statusColor = 'text-yellow'
              bgColor = 'bg-yellow/10'
              borderColor = 'border-yellow/30'
              msg = `A Meta Graph API ainda não indexou seus posts mais recentes. Reels e carrosséis costumam levar de 30min a algumas horas. Posts mais antigos aparecem normalmente.`
            }

            return (
              <div className={`card border ${borderColor} ${bgColor} p-4 flex items-center gap-4 flex-wrap`}>
                <div className="flex items-center gap-2">
                  <div className={`w-2 h-2 rounded-full ${status === 'sincronizado' ? 'bg-green animate-pulse' : 'bg-yellow'}`} />
                  <span className={`text-[12px] font-bold uppercase tracking-wide ${statusColor}`}>{status}</span>
                </div>
                <div className="flex gap-6 text-[12px]">
                  <div>
                    <div className="text-[10px] text-gray uppercase tracking-wide">Posts retornados</div>
                    <div className="font-bold text-[14px]">{posts.length}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-gray uppercase tracking-wide">Post mais recente</div>
                    <div className="font-bold text-[14px]">{fmtDate(posts[0].timestamp)} <span className="text-gray font-normal">({timeAgo})</span></div>
                  </div>
                  {lastFetch && (
                    <div>
                      <div className="text-[10px] text-gray uppercase tracking-wide">Última sincronização</div>
                      <div className="font-bold text-[14px]">{lastFetch.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                  )}
                </div>
                <div className="text-[11px] text-gray flex-1 min-w-[200px]">{msg}</div>
                <button
                  onClick={loadProfileAndPosts}
                  disabled={loadingPosts}
                  className="text-[11px] bg-blue-light text-white px-3 py-1.5 rounded-full font-medium hover:bg-blue-light/90 disabled:opacity-50"
                >
                  {loadingPosts ? '↻ Sincronizando…' : '↻ Sincronizar agora'}
                </button>
              </div>
            )
          })()}

          {/* ── KPIs ──────────────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <KpiCard
              label="Alcance total"
              value={fmt(totalReach)}
              icon="👁"
              color="#3B82F6"
              sub={`${posts.length} posts analisados`}
              loading={loadingIns}
            />
            <KpiCard
              label="Engajamento total"
              value={fmt(totalEng)}
              icon="❤️"
              color="#DD2A7B"
              sub={`${fmt(totalEng / Math.max(posts.length, 1))} por post`}
              loading={loadingIns}
            />
            <KpiCard
              label="Taxa de engajamento"
              value={avgEng ? `${avgEng}%` : '—'}
              icon="📊"
              color="#14B8A6"
              sub={avgEng > 3 ? '🟢 Acima da média' : avgEng ? '🟡 Abaixo da média' : ''}
              loading={loadingIns}
            />
            <KpiCard
              label="Salvamentos"
              value={fmt(totalSaved)}
              icon="🔖"
              color="#7C3AED"
              sub={totalImp > 0 ? `${fmt(totalImp)} impressões` : ''}
              loading={loadingIns}
            />
          </div>

          {/* ── Charts ────────────────────────────────────────────────────── */}
          {enriched.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Bar chart — últimos 10 posts */}
              <div className="card p-4 md:col-span-2">
                <div className="label-uppercase text-blue-light mb-3">
                  Alcance vs Engajamento — últimos {byDate.length} posts
                </div>
                <div style={{ height: 200 }}>
                  <Bar data={barData} options={barOpts} />
                </div>
              </div>

              {/* Donut — tipos de conteúdo */}
              <div className="card p-4 flex flex-col">
                <div className="label-uppercase text-blue-light mb-3">Tipos de conteúdo</div>
                <div className="flex-1 flex flex-col items-center justify-center" style={{ height: 180 }}>
                  <Doughnut data={donutData} options={donutOpts} />
                </div>
                <div className="mt-3 space-y-1">
                  {donutLabels.map((label, i) => (
                    <div key={label} className="flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <div className="w-2 h-2 rounded-full" style={{ background: donutColors[i] }} />
                        <span className="text-gray">{label}</span>
                      </div>
                      <span className="font-semibold">{donutValues[i]} posts</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Top 5 posts por engajamento ──────────────────────────────── */}
          {topPosts.length > 0 && (
            <div>
              <div className="label-uppercase text-blue-light mb-3">🏆 Top posts por engajamento</div>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {topPosts.map((post, i) => (
                  <TopPostCard
                    key={post.id}
                    post={post}
                    ins={post.ins}
                    rank={i + 1}
                    conteudo={findConteudo(post)}
                  />
                ))}
              </div>
            </div>
          )}

          {/* ── Calendário sem post linkado ───────────────────────────────── */}
          {unlinked.length > 0 && (
            <div className="card p-4">
              <div className="label-uppercase text-blue-light mb-3">📅 Conteúdos planejados não encontrados no Instagram</div>
              <div className="space-y-2">
                {unlinked.slice(0, 5).map(c => (
                  <div key={c.id} className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-surface-2 border border-border">
                    <div>
                      <div className="text-[13px] font-medium">{c.titulo}</div>
                      <div className="text-[10px] text-gray">{fmtDate(c.data_publicacao)} · {c.tipo} · {c.pilar}</div>
                    </div>
                    <div className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      c.status === 'postado' ? 'bg-green/15 text-green' : 'bg-yellow/15 text-yellow'
                    }`}>{c.status}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Grid de todos os posts ────────────────────────────────────── */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="label-uppercase text-blue-light">
                Posts recentes
                {loadingIns && <span className="ml-2 text-gray normal-case font-normal text-[11px]">carregando métricas…</span>}
              </div>
            </div>

            {loadingPosts ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {Array(8).fill(0).map((_, i) => (
                  <div key={i} className="rounded-card bg-surface-2 animate-pulse" style={{ height: 320 }} />
                ))}
              </div>
            ) : posts.length === 0 && !postsError ? (
              <div className="card p-8 text-center text-gray text-[13px]">Nenhum post encontrado.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {posts.map(post => (
                  <PostCard
                    key={post.id}
                    post={post}
                    ins={insights[post.id] ?? {}}
                    conteudo={findConteudo(post)}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
