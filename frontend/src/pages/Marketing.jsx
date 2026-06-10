import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import MetricCard from '../components/MetricCard.jsx'
import ConteudoDrawer from '../components/ConteudoDrawer.jsx'
import KanbanProducao from '../components/KanbanProducao.jsx'
import CalendarioConteudo from '../components/CalendarioConteudo.jsx'
import ConteudosTabela from '../components/ConteudosTabela.jsx'
import PerformanceDashboard from '../components/PerformanceDashboard.jsx'
import CanaisPage from '../components/CanaisPage.jsx'
import GoogleCalendarButton from '../components/GoogleCalendarButton.jsx'
import MetaConnectButton from '../components/MetaConnectButton.jsx'
import InstagramInsights from '../components/InstagramInsights.jsx'
import BlogManager from '../components/blog/BlogManager.jsx'
import { IconPlus } from '../components/Icons.jsx'

const ABAS = [
  // Planejar — onde o conteúdo é criado e organizado
  { id: 'kanban',      emoji: '🗂',  label: 'Kanban',     grupo: 'plan' },
  { id: 'calendario',  emoji: '📅',  label: 'Calendário', grupo: 'plan' },
  { id: 'tabela',      emoji: '📋',  label: 'Lista',      grupo: 'plan' },
  // Publicar — canais próprios
  { id: 'blog',        emoji: '📝',  label: 'Blog',       grupo: 'publicar' },
  // Analisar — resultados e referência de canais
  { id: 'performance', emoji: '📊',  label: 'Desempenho', grupo: 'analise' },
  { id: 'instagram',   emoji: '📸',  label: 'Instagram',  grupo: 'analise' },
  { id: 'canais',      emoji: '📡',  label: 'Canais',     grupo: 'analise' },
]

const GRUPOS = [
  { key: 'plan',     label: 'Planejar' },
  { key: 'publicar', label: 'Publicar' },
  { key: 'analise',  label: 'Analisar' },
]

const monthRange = () => {
  const now = new Date()
  return {
    start: new Date(now.getFullYear(), now.getMonth(), 1),
    end:   new Date(now.getFullYear(), now.getMonth() + 1, 1),
  }
}

export default function Marketing() {
  const [aba, setAba]           = useState('kanban')
  const [conteudos, setConteudos] = useState([])
  const [loading, setLoading]   = useState(true)
  const [refreshKey, setRefreshKey] = useState(0)

  // Google Calendar token
  const [googleToken, setGoogleToken] = useState(null)

  // Meta / Instagram account
  const [metaAccount, setMetaAccount] = useState(null)

  // Drawer state — conteudo = objeto completo ou null para criação
  const [drawer, setDrawer] = useState({ open: false, conteudo: null })

  useEffect(() => { loadKpis() }, [refreshKey])

  async function loadKpis() {
    setLoading(true)
    const { data } = await supabase
      .from('conteudos')
      .select('id, status, canal, data_publicacao, data_postagem_real')
    setLoading(false)
    setConteudos(data ?? [])
  }

  async function openDrawer(partial) {
    if (!partial?.id) {
      // Novo conteúdo
      setDrawer({ open: true, conteudo: null })
      return
    }
    // Busca registro completo antes de abrir
    const { data } = await supabase.from('conteudos').select('*').eq('id', partial.id).single()
    setDrawer({ open: true, conteudo: data ?? partial })
  }

  function closeDrawer() {
    setDrawer({ open: false, conteudo: null })
    setRefreshKey(k => k + 1)
  }

  async function handleDuplicate(card) {
    // Busca o registro completo (pode ter campos extras não no card)
    const { data: original } = await supabase.from('conteudos').select('*').eq('id', card.id).single()
    if (!original) return

    // Copia todos os campos relevantes, reseta campos de publicação/pós
    const { id, created_at, updated_at, google_calendar_event_id, data_publicacao,
            data_postagem_real, link_post, kpi_alcance, kpi_impressoes,
            kpi_engajamento, kpi_cliques, kpi_salvamentos, ...rest } = original

    await supabase.from('conteudos').insert({
      ...rest,
      titulo: `Cópia de ${original.titulo}`,
      status: 'ideia',
    })
    setRefreshKey(k => k + 1)
  }

  // KPI macro (sem filtros, baseado em loadKpis)
  const kpis = useMemo(() => {
    const agora = new Date()
    const em7d  = new Date(agora.getTime() + 7 * 24 * 60 * 60 * 1000)
    const { start, end } = monthRange()

    const emProducao = conteudos.filter(c =>
      c.status === 'producao' || c.status === 'revisao'
    ).length

    const postadosMes = conteudos.filter(c => {
      if (c.status !== 'postado') return false
      const d = c.data_postagem_real ? new Date(c.data_postagem_real) : null
      return d && d >= start && d < end
    }).length

    const agendados = conteudos.filter(c => {
      if (!c.data_publicacao || c.status === 'postado') return false
      const d = new Date(c.data_publicacao)
      return d >= agora && d < em7d
    }).length

    const porCanal = {}
    conteudos.forEach(c => {
      if (!c.canal || c.status === 'postado') return
      porCanal[c.canal] = (porCanal[c.canal] || 0) + 1
    })
    const topCanal = Object.entries(porCanal).sort((a, b) => b[1] - a[1])[0]

    return { emProducao, postadosMes, agendados, topCanal }
  }, [conteudos])

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl">📣 Marketing / Conteúdo</h2>
          <p className="text-sm text-gray">
            Sistema operacional de conteúdo — planeje, produza e analise.
          </p>
        </div>
        <button className="btn-primary" onClick={() => openDrawer(null)}>
          <IconPlus width={14} height={14} /> Novo conteúdo
        </button>
      </div>

      {/* Conexões — agrupadas e identificadas */}
      <div className="flex items-center gap-2 flex-wrap justify-end">
        <span className="text-[11px] text-gray font-semibold mr-1">🔗 Conexões</span>
        <MetaConnectButton onAccountChange={setMetaAccount} />
        <GoogleCalendarButton onTokenChange={setGoogleToken} />
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          label="Em produção"
          value={loading ? '…' : kpis.emProducao}
          accent="yellow"
          hint="Produção + revisão"
        />
        <MetricCard
          label="Postados no mês"
          value={loading ? '…' : kpis.postadosMes}
          accent="green"
          hint="Com data real no mês"
        />
        <MetricCard
          label="Agendados (7 dias)"
          value={loading ? '…' : kpis.agendados}
          accent="blue"
          hint="Próximos 7 dias"
        />
        <MetricCard
          label="Canal dominante"
          value={loading ? '…' : (kpis.topCanal ? kpis.topCanal[0] : '—')}
          accent="blue"
          hint={kpis.topCanal ? `${kpis.topCanal[1]} peças em aberto` : 'Sem dados'}
        />
      </div>

      {/* Sub-nav agrupada: Planejar | Analisar */}
      <div className="card p-2 overflow-x-auto">
        <div className="flex items-center gap-3 min-w-max">
          {GRUPOS.map((g, gi) => (
            <div key={g.key} className="flex items-center gap-2">
              {gi > 0 && <div className="w-px h-7 bg-border mx-1" />}
              <span className="text-[10px] font-bold uppercase tracking-wider text-gray px-1 shrink-0">
                {g.label}
              </span>
              {ABAS.filter(a => a.grupo === g.key).map(a => (
                <button
                  key={a.id}
                  onClick={() => setAba(a.id)}
                  className={[
                    'flex items-center gap-1.5 text-[12px] px-3 py-2 rounded-input border transition-colors whitespace-nowrap',
                    aba === a.id
                      ? 'bg-blue text-white border-blue'
                      : 'bg-surface-2 text-gray border-border hover:text-white',
                  ].join(' ')}
                >
                  <span>{a.emoji}</span>
                  <span>{a.label}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Conteúdo da aba */}
      {aba === 'kanban' && (
        <KanbanProducao
          onCardClick={openDrawer}
          onNovoClick={() => setDrawer({ open: true, conteudoId: null })}
          onDuplicate={handleDuplicate}
          refreshKey={refreshKey}
        />
      )}

      {aba === 'calendario' && (
        <CalendarioConteudo
          onEventClick={openDrawer}
          refreshKey={refreshKey}
        />
      )}

      {aba === 'tabela' && (
        <ConteudosTabela
          onRowClick={openDrawer}
          onNovoClick={() => setDrawer({ open: true, conteudoId: null })}
          refreshKey={refreshKey}
        />
      )}

      {aba === 'blog' && (
        <BlogManager />
      )}

      {aba === 'canais' && (
        <CanaisPage refreshKey={refreshKey} />
      )}

      {aba === 'performance' && (
        <PerformanceDashboard refreshKey={refreshKey} />
      )}

      {aba === 'instagram' && (
        <InstagramInsights />
      )}

      {/* Drawer central */}
      <ConteudoDrawer
        open={drawer.open}
        conteudo={drawer.conteudo}
        onClose={closeDrawer}
        onSaved={() => setRefreshKey(k => k + 1)}
        onDelete={() => { closeDrawer(); setRefreshKey(k => k + 1) }}
        googleToken={googleToken}
        metaAccount={metaAccount}
      />
    </div>
  )
}
