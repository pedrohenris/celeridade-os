/**
 * Marketing.jsx — LAYOUT do módulo de Marketing (navegação por páginas).
 *
 * Substitui a antiga página única de 7 abas. Agora cada visão é uma ROTA própria
 * sob /marketing (ver App.jsx). Este layout segura o que é comum a todas as rotas:
 * cabeçalho, KPIs macro, conexões (Meta/Google), a sub-navegação e o drawer/modais
 * compartilhados. As rotas-filhas recebem tudo via <Outlet context={...} />.
 */
import { useEffect, useMemo, useState } from 'react'
import { NavLink, Outlet, useNavigate, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import PostDrawer from '../components/PostDrawer.jsx'
import GoogleCalendarButton from '../components/GoogleCalendarButton.jsx'
import MetaStatusPill from '../components/MetaStatusPill.jsx'
import PlanejarSemanaModal from '../components/PlanejarSemanaModal.jsx'
import { IconPlus, IconMarketing, IconCalendar, IconTarefas } from '../components/Icons.jsx'

/* Marketing enxuto: o quadro de posts e as métricas do Instagram.
   As telas antigas (calendário, biblioteca, blog, desempenho, canais)
   continuam funcionando pela URL — só saíram do menu. Nada foi apagado:
   o blog tem quase cem posts publicados por trás de /marketing/blog. */
const NAV = [
  { grupo: '', itens: [
    { to: '',          label: 'Posts', end: true },
    { to: 'instagram', label: 'Instagram' },
  ]},
]

const monthRange = () => {
  const now = new Date()
  return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: new Date(now.getFullYear(), now.getMonth() + 1, 1) }
}

export default function Marketing() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [conteudos, setConteudos] = useState([])
  const [loading, setLoading]   = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)
  const [googleToken, setGoogleToken] = useState(null)
  const [metaAccount, setMetaAccount] = useState(null)
  const [drawer, setDrawer] = useState({ open: false, conteudo: null, statusInicial: null })
  const [planSemana, setPlanSemana] = useState(false)

  useEffect(() => { loadKpis() }, [refreshKey])

  // Deep-link de aprovação (ex.: WhatsApp → /marketing?conteudo=<id>): abre o drawer.
  useEffect(() => {
    const cid = searchParams.get('conteudo')
    if (!cid) return
    openDrawer({ id: cid })
    const next = new URLSearchParams(searchParams); next.delete('conteudo'); setSearchParams(next, { replace: true })
  }, [searchParams]) // eslint-disable-line react-hooks/exhaustive-deps

  async function loadKpis() {
    setLoading(true)
    const { data } = await supabase
      .from('conteudos')
      .select('id, titulo, status, canal, tipo, data_publicacao, data_postagem_real')
      .order('data_publicacao', { ascending: true })
    setLoading(false)
    setConteudos(data ?? [])
  }

  async function openDrawer(partial) {
    if (!partial?.id) { setDrawer({ open: true, conteudo: null, statusInicial: 'ideia' }); return }
    const { data } = await supabase.from('conteudos').select('*').eq('id', partial.id).single()
    setDrawer({ open: true, conteudo: data ?? partial, statusInicial: null })
  }
  function closeDrawer() { setDrawer({ open: false, conteudo: null }); setRefreshKey(k => k + 1) }

  async function handleDuplicate(card) {
    const { data: original } = await supabase.from('conteudos').select('*').eq('id', card.id).single()
    if (!original) return
    const { id, created_at, updated_at, google_calendar_event_id, data_publicacao,
            data_postagem_real, link_post, kpi_alcance, kpi_impressoes,
            kpi_engajamento, kpi_cliques, kpi_salvamentos, ...rest } = original
    await supabase.from('conteudos').insert({ ...rest, titulo: `Cópia de ${original.titulo}`, status: 'ideia' })
    setRefreshKey(k => k + 1)
  }


  const novoPost = (status) => setDrawer({ open: true, conteudo: null, statusInicial: status ?? 'ideia' })

  const ctx = { openDrawer, novoPost, refreshKey, setRefreshKey, handleDuplicate, googleToken, metaAccount, conteudos, loading }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl flex items-center gap-2">
            <span className="text-blue"><IconMarketing width={20} height={20} /></span> Marketing / Conteúdo
          </h2>
          <p className="text-sm text-gray">Planeje, produza e publique — cada etapa na sua própria página.</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-secondary" onClick={() => setPlanSemana(true)}>
            <IconTarefas width={14} height={14} /> Planejar semana
          </button>
          <button className="btn-primary" onClick={() => navigate('/marketing/criar')}>
            <IconPlus width={14} height={14} /> Criar post
          </button>
        </div>
      </div>

      {/* Conexões */}
      <div className="flex items-center gap-2 flex-wrap justify-end">
        <span className="text-[11px] text-gray font-semibold mr-1 inline-flex items-center gap-1"><IconCalendar width={12} height={12} /> Conexões</span>
        <MetaStatusPill onAccountChange={setMetaAccount} />
        <GoogleCalendarButton onTokenChange={setGoogleToken} />
      </div>

      {/* KPIs removidos: as colunas do kanban já mostram produção, agendado e
          postado. Número repetido em dois lugares diverge no primeiro bug. */}

      {/* Sub-navegação por páginas */}
      <div className="card p-2 overflow-x-auto">
        <div className="flex items-center gap-3 min-w-max">
          {NAV.map((g, gi) => (
            <div key={g.grupo} className="flex items-center gap-2">
              {gi > 0 && <div className="w-px h-7 bg-border mx-1" />}
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray px-1 shrink-0">{g.grupo}</span>
              {g.itens.map(it => (
                <NavLink
                  key={it.to || 'home'}
                  to={it.to ? `/marketing/${it.to}` : '/marketing'}
                  end={it.end}
                  className={({ isActive }) => [
                    'text-[12px] px-3 py-2 rounded-input border transition-colors whitespace-nowrap',
                    isActive ? 'bg-blue text-white border-blue' : 'bg-surface-2 text-gray border-border hover:text-white',
                  ].join(' ')}
                >
                  {it.label}
                </NavLink>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Página filha */}
      <Outlet context={ctx} />

      {/* Compartilhados */}
      <PostDrawer
        open={drawer.open}
        conteudo={drawer.conteudo}
        statusInicial={drawer.statusInicial}
        onClose={closeDrawer}
        onSaved={(c) => { setRefreshKey(k => k + 1); if (c?._deleted) closeDrawer() }}
      />
      <PlanejarSemanaModal
        open={planSemana}
        onClose={() => setPlanSemana(false)}
        onCreated={() => { setPlanSemana(false); setRefreshKey(k => k + 1) }}
      />
    </div>
  )
}
