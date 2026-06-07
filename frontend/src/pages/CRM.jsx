import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { marcarLeadComoPerdido } from '../lib/dealAutomation'
import PipelineBoard from '../components/PipelineBoard.jsx'
import LeadModal from '../components/LeadModal.jsx'
import FecharDealModal from '../components/FecharDealModal.jsx'
import GerenciarFunisModal from '../components/GerenciarFunisModal.jsx'
import GerenciarProdutosModal from '../components/GerenciarProdutosModal.jsx'
import ImportLeadsModal from '../components/ImportLeadsModal.jsx'
import DashboardVendas from '../components/DashboardVendas.jsx'
import GerenciarAutomacoesModal from '../components/GerenciarAutomacoesModal.jsx'
import MetricCard from '../components/MetricCard.jsx'
import ConfirmModal from '../components/ConfirmModal.jsx'
import { IconPlus, IconSearch } from '../components/Icons.jsx'

import { fmtBRL, monthRange } from '../lib/formatters'
import { toast } from '../lib/toast'
import { registrarAtividade } from '../lib/leadScore.js'
import { exportarLeads } from '../lib/exportar.js'
import { aplicarAutomacoes } from '../lib/automacoes.js'

export default function CRM() {
  const { user, isAdmin, isSocio, isVendedor, isDiretora, isPrivileged } = useAuth()

  const [leads, setLeads]       = useState([])
  const [deals, setDeals]       = useState([])
  const [vendedores, setVendedores] = useState([])
  const [funis, setFunis]       = useState([])
  const [produtos, setProdutos] = useState([])
  const [loading, setLoading]   = useState(true)
  const [error, setError]       = useState('')

  // Pipeline ativo
  const [pipelineAtivo, setPipelineAtivo] = useState('Principal')

  // Filtros
  const [busca, setBusca]               = useState('')
  const [filtroTemp, setFiltroTemp]     = useState('todos')
  const [filtroProduto, setFiltroProduto] = useState('todos')
  const [filtroVendedor, setFiltroVendedor] = useState('todos')

  // Modais
  const [leadModal, setLeadModal]     = useState({ open: false, lead: null })
  const [fecharModal, setFecharModal] = useState({ open: false, lead: null })
  const [funisModal, setFunisModal]   = useState(false)
  const [produtosModal, setProdutosModal] = useState(false)

  // Modal de perda de lead (substitui prompt() nativo)
  const [lostModal, setLostModal] = useState({ open: false, lead: null, motivo: '', loading: false })
  // Novos modais
  const [importModal, setImportModal]         = useState(false)
  const [automacoesModal, setAutomacoesModal] = useState(false)
  const [crmView, setCrmView]                 = useState('pipeline') // 'pipeline' | 'dashboard'
  // Atividades para cálculo de nudges (leads sem contato)
  const [ultimasAtividades, setUltimasAtividades] = useState({}) // lead_id → last created_at

  useEffect(() => {
    load()
  }, [user?.id])

  // Carrega última atividade por lead (para nudges)
  useEffect(() => {
    async function loadAtividades() {
      const { data } = await supabase
        .from('lead_atividades')
        .select('lead_id, created_at')
        .order('created_at', { ascending: false })
      if (!data) return
      const mapa = {}
      for (const a of data) {
        if (!mapa[a.lead_id]) mapa[a.lead_id] = a.created_at
      }
      setUltimasAtividades(mapa)
    }
    loadAtividades()
  }, [leads.length])

  async function load() {
    if (!user) return
    setLoading(true)
    setError('')
    try {
      // Carregar leads — vendedor só vê os seus (RLS já filtra, mas garantimos via query)
      let leadsQuery = supabase.from('leads').select('*').order('created_at', { ascending: false })
      if (isVendedor) {
        leadsQuery = leadsQuery.eq('owner_id', user.id)
      }

      const [leadsQ, dealsQ, vendQ, funisQ, prodQ] = await Promise.all([
        leadsQuery,
        supabase.from('deals').select('*').order('created_at', { ascending: false }),
        isPrivileged
          ? supabase.from('profiles').select('id,nome,role').in('role', ['vendedor','diretora_comercial']).eq('ativo', true)
          : Promise.resolve({ data: [] }),
        supabase.from('funis').select('*').eq('tipo','crm').eq('ativo', true).order('pipeline').order('ordem'),
        supabase.from('produtos').select('*').eq('ativo', true).order('created_at'),
      ])
      if (leadsQ.error) throw leadsQ.error
      if (dealsQ.error) throw dealsQ.error
      setLeads(leadsQ.data ?? [])
      setDeals(dealsQ.data ?? [])
      setVendedores(vendQ.data ?? [])
      setFunis(funisQ.data ?? [])
      setProdutos(prodQ.data ?? [])
    } catch (e) {
      console.error(e)
      setError(e.message || 'Falha ao carregar dados.')
    } finally {
      setLoading(false)
    }
  }

  // Mapa lead_id → deal mais recente (o primeiro da lista, já ordenada desc)
  const dealsByLead = useMemo(() => {
    const map = {}
    for (const d of deals) {
      if (!d.lead_id) continue
      if (!map[d.lead_id]) map[d.lead_id] = d
    }
    return map
  }, [deals])

  // Pipelines únicos carregados dos funis
  const pipelines = useMemo(() => {
    const nomes = [...new Set(funis.map(f => f.pipeline).filter(Boolean))].sort()
    return nomes.length > 0 ? nomes : ['Principal']
  }, [funis])

  // Funis do pipeline ativo
  const funisAtivos = useMemo(
    () => funis.filter(f => (f.pipeline ?? 'Principal') === pipelineAtivo),
    [funis, pipelineAtivo]
  )

  // Leads filtrados
  const leadsFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return leads.filter((l) => {
      // Filtrar por pipeline ativo
      if ((l.pipeline ?? 'Principal') !== pipelineAtivo) return false
      if (filtroTemp !== 'todos' && l.temperatura !== filtroTemp) return false
      if (filtroProduto !== 'todos') {
        const deal = dealsByLead[l.id]
        if (!deal || deal.produto !== filtroProduto) return false
      }
      // Filtro de vendedor (privileged only)
      if (isPrivileged) {
        if (filtroVendedor === 'meus' && l.owner_id !== user?.id) return false
        if (filtroVendedor !== 'todos' && filtroVendedor !== 'meus' && l.owner_id !== filtroVendedor) return false
      }
      if (q) {
        const hit =
          l.nome?.toLowerCase().includes(q) ||
          l.empresa?.toLowerCase().includes(q) ||
          l.email?.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [leads, busca, filtroTemp, filtroProduto, dealsByLead, filtroVendedor, isPrivileged, user?.id, pipelineAtivo])

  // KPIs do pipeline — calculados dos leads sem filtro (visão macro)
  const kpis = useMemo(() => {
    const pipelineStatuses = ['novo', 'contato', 'proposta', 'negociacao']
    const totalPipeline = leads.filter((l) => pipelineStatuses.includes(l.status)).length

    const valorEmAberto = leads
      .filter((l) => pipelineStatuses.includes(l.status))
      .reduce((s, l) => s + Number(dealsByLead[l.id]?.valor || 0), 0)

    // Fechados no mês (ITEM-06): conta deals ganhos E leads movidos para 'fechado' no mês.
    // Usa Set de lead_ids para não duplicar quando há deal ganho + lead fechado.
    const { start, end } = monthRange()
    const fechadoLeadIds = new Set()
    deals.forEach((d) => {
      const df = (d.data_fechamento || '').slice(0, 10)
      if (d.status === 'ganho' && df && df >= start && df < end) fechadoLeadIds.add(d.lead_id)
    })
    leads.forEach((l) => {
      const upd = (l.updated_at || l.created_at || '').slice(0, 10)
      if (l.status === 'fechado' && upd >= start && upd < end) fechadoLeadIds.add(l.id)
    })
    const fechadosMes = fechadoLeadIds.size
    const receitaMes = [...fechadoLeadIds].reduce((s, id) => s + Number(dealsByLead[id]?.valor || 0), 0)

    const finalizados = leads.filter((l) => l.status === 'fechado' || l.status === 'perdido')
    const ganhos = leads.filter((l) => l.status === 'fechado').length
    const taxa = finalizados.length ? Math.round((ganhos / finalizados.length) * 100) : 0

    return { totalPipeline, valorEmAberto, fechadosMes, receitaMes, taxa }
  }, [leads, deals, dealsByLead])

  // Move lead entre colunas (não-terminais) — update otimista com rollback
  async function handleLeadMove(lead, novoStatus) {
    const prevStatus = lead.status
    setLeads((prev) =>
      prev.map((l) => (l.id === lead.id ? { ...l, status: novoStatus, pipeline: pipelineAtivo } : l)),
    )
    const { error } = await supabase
      .from('leads')
      .update({ status: novoStatus, pipeline: pipelineAtivo, updated_at: new Date().toISOString() })
      .eq('id', lead.id)
    if (error) {
      console.error(error)
      toast.error(`Falha ao mover lead: ${error.message}`)
      setLeads((prev) =>
        prev.map((l) => (l.id === lead.id ? { ...l, status: prevStatus } : l)),
      )
    } else {
      // Registrar atividade na timeline
      await registrarAtividade(supabase, {
        leadId: lead.id,
        tipo: 'status_change',
        descricao: `Status alterado de "${prevStatus}" para "${novoStatus}"`,
        meta: { de: prevStatus, para: novoStatus },
        userId: user?.id,
      })
      setUltimasAtividades(prev => ({ ...prev, [lead.id]: new Date().toISOString() }))

      // Dispara automações (Workflow Builder)
      const n = await aplicarAutomacoes({
        gatilho: 'lead_status_change',
        lead: { ...lead, status: novoStatus },
        de: prevStatus,
        para: novoStatus,
        userId: user?.id,
      })
      if (n > 0) toast.success(`${n} automação(ões) executada(s)`)
    }
  }

  // Abre modal de fechamento
  function handleCloseRequest(lead) {
    setFecharModal({ open: true, lead })
  }

  // Abre modal de perda
  function handleLostRequest(lead) {
    setLostModal({ open: true, lead, motivo: '', loading: false })
  }

  // Confirma perda via modal
  async function handleLostConfirm() {
    const { lead, motivo } = lostModal
    setLostModal(s => ({ ...s, loading: true }))
    const deal = dealsByLead[lead.id]
    try {
      await marcarLeadComoPerdido({ leadId: lead.id, dealId: deal?.id, motivo })
      setLostModal({ open: false, lead: null, motivo: '', loading: false })
      load()
    } catch (e) {
      setLostModal(s => ({ ...s, loading: false }))
      setError(`Falha ao marcar como perdido: ${e.message}`)
    }
  }

  function handleLeadClick(lead) {
    setLeadModal({ open: true, lead })
  }

  function handleLeadSaved({ lead, deal }) {
    if (lead?._deleted) {
      setLeads((prev) => prev.filter((l) => l.id !== lead.id))
      setDeals((prev) => prev.filter((d) => d.lead_id !== lead.id))
      return
    }
    // Atualiza/insere lead
    setLeads((prev) => {
      const idx = prev.findIndex((l) => l.id === lead.id)
      return idx >= 0 ? prev.map((l) => (l.id === lead.id ? lead : l)) : [lead, ...prev]
    })
    // Atualiza/insere deal
    if (deal) {
      setDeals((prev) => {
        const idx = prev.findIndex((d) => d.id === deal.id)
        return idx >= 0 ? prev.map((d) => (d.id === deal.id ? deal : d)) : [deal, ...prev]
      })
    }
  }

  // Nudges: leads sem atividade há 5+ dias (só ativos, não fechados/perdidos)
  const nudges = useMemo(() => {
    const cincoAgo = Date.now() - 5 * 86_400_000
    return leadsFiltrados.filter(l => {
      if (l.status === 'fechado' || l.status === 'perdido') return false
      const ultima = ultimasAtividades[l.id]
      if (!ultima) return new Date(l.created_at).getTime() < cincoAgo
      return new Date(ultima).getTime() < cincoAgo
    })
  }, [leadsFiltrados, ultimasAtividades])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:flex-wrap items-stretch lg:items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl">CRM / Vendas</h2>
          <p className="text-sm text-gray">
            Pipeline de vendas — arraste para mover entre etapas. Fechar dispara automação.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap lg:justify-end">
          {/* Toggle pipeline / dashboard */}
          <div className="flex gap-1 p-0.5 bg-surface-2 border border-border rounded-input">
            {[
              { key: 'pipeline', label: '⬛ Pipeline' },
              { key: 'dashboard', label: '📊 Dashboard' },
            ].map(v => (
              <button
                key={v.key}
                onClick={() => setCrmView(v.key)}
                className={[
                  'px-3 py-2 rounded-input text-[12px] font-semibold transition-all',
                  crmView === v.key ? 'bg-surface text-blue shadow-sm' : 'text-gray hover:text-white',
                ].join(' ')}
              >{v.label}</button>
            ))}
          </div>

          {(isAdmin || isSocio || isDiretora) && (
            <>
              <button className="btn-secondary text-[12px] px-3 py-2 min-h-[40px]" onClick={() => setFunisModal(true)} title="Pipelines">
                ⚙️ <span className="hidden sm:inline">Pipelines</span>
              </button>
              <button className="btn-secondary text-[12px] px-3 py-2 min-h-[40px]" onClick={() => setAutomacoesModal(true)} title="Automações">
                🤖 <span className="hidden sm:inline">Automações</span>
              </button>
              {(isAdmin || isSocio) && (
                <>
                  <button className="btn-secondary text-[12px] px-3 py-2 min-h-[40px]" onClick={() => setProdutosModal(true)} title="Produtos">
                    📦 <span className="hidden sm:inline">Produtos</span>
                  </button>
                  <button className="btn-secondary text-[12px] px-3 py-2 min-h-[40px]" onClick={() => setImportModal(true)} title="Importar CSV">
                    📥 <span className="hidden sm:inline">Importar CSV</span>
                  </button>
                </>
              )}
              <button
                className="btn-secondary text-[12px] px-3 py-2 min-h-[40px]"
                onClick={() => exportarLeads(leadsFiltrados, dealsByLead)}
                title="Exportar leads filtrados para CSV/Excel"
              >
                ⬇ <span className="hidden sm:inline">Exportar</span>
              </button>
            </>
          )}
          <button className="btn-primary min-h-[40px]" onClick={() => setLeadModal({ open: true, lead: null, initialOwner: isVendedor ? user?.id : undefined })}>
            <IconPlus width={14} height={14} /> Novo lead
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <MetricCard
          label="Leads no pipeline"
          value={kpis.totalPipeline}
          accent="blue"
          hint="Ativos (novo → negociação)"
        />
        <MetricCard
          label="Valor em aberto"
          value={fmtBRL(kpis.valorEmAberto)}
          accent="yellow"
          hint="Somatório de deals em aberto"
        />
        <MetricCard
          label="Fechados no mês"
          value={kpis.fechadosMes}
          accent="green"
          hint={fmtBRL(kpis.receitaMes)}
        />
        <MetricCard
          label="Taxa de conversão"
          value={`${kpis.taxa}%`}
          accent={kpis.taxa >= 30 ? 'green' : 'red'}
          hint="Fechados ÷ (fechados + perdidos)"
        />
      </div>

      {/* Seletor de Pipeline — só aparece se houver mais de um */}
      {pipelines.length > 1 && (
        <div className="flex gap-1.5 p-1 rounded-card bg-surface-2 border border-border overflow-x-auto">
          {pipelines.map(p => (
            <button
              key={p}
              onClick={() => setPipelineAtivo(p)}
              className={[
                'px-4 py-2 rounded-input text-[13px] font-semibold transition-all whitespace-nowrap',
                pipelineAtivo === p
                  ? 'bg-surface text-blue shadow-card'
                  : 'text-gray hover:text-white',
              ].join(' ')}
            >
              {p}
              <span className={`ml-1.5 text-[11px] ${pipelineAtivo === p ? 'text-blue/60' : 'text-gray/60'}`}>
                {leads.filter(l => (l.pipeline ?? 'Principal') === p).length}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Filtros */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 bg-surface-2 rounded-pill px-3.5 py-1.5 border border-border flex-1 min-w-[220px]">
          <IconSearch width={14} height={14} />
          <input
            placeholder="Buscar nome, empresa, e-mail…"
            className="bg-transparent outline-none text-[13px] placeholder:text-gray w-full"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="label-uppercase mr-1">Temperatura</span>
          {['todos', 'frio', 'morno', 'quente'].map((t) => (
            <FilterPill
              key={t}
              label={t === 'todos' ? 'Todas' : t[0].toUpperCase() + t.slice(1)}
              active={filtroTemp === t}
              onClick={() => setFiltroTemp(t)}
            />
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="label-uppercase mr-1">Produto</span>
          <FilterPill
            label="Todos"
            active={filtroProduto === 'todos'}
            onClick={() => setFiltroProduto('todos')}
          />
          {produtos.map((p) => (
            <FilterPill
              key={p.id}
              label={p.nome}
              active={filtroProduto === p.nome}
              onClick={() => setFiltroProduto(filtroProduto === p.nome ? 'todos' : p.nome)}
            />
          ))}
        </div>

        {/* Selector de vendedor — privileged (admin/socio/diretora) */}
        {isPrivileged && vendedores.length > 0 && (
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="label-uppercase mr-1">Responsável</span>
            <FilterPill label="Todos" active={filtroVendedor === 'todos'} onClick={() => setFiltroVendedor('todos')} />
            {!isDiretora && (
              <FilterPill label="Meus" active={filtroVendedor === 'meus'} onClick={() => setFiltroVendedor('meus')} />
            )}
            {vendedores.map((v) => (
              <FilterPill
                key={v.id}
                label={v.nome?.split(' ')[0] ?? 'Vendedor'}
                active={filtroVendedor === v.id}
                onClick={() => setFiltroVendedor(v.id)}
              />
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">
          {error}
        </div>
      )}

      {/* 🔔 Nudges: leads sem contato há 5+ dias */}
      {nudges.length > 0 && crmView === 'pipeline' && (
        <div className="flex items-start gap-3 p-3 rounded-card border border-yellow/40 bg-yellow/10">
          <span className="text-lg shrink-0">⏰</span>
          <div className="flex-1 min-w-0">
            <div className="text-[13px] font-semibold text-yellow mb-0.5">
              {nudges.length} lead{nudges.length > 1 ? 's' : ''} sem contato há 5+ dias
            </div>
            <div className="flex flex-wrap gap-1.5">
              {nudges.slice(0, 8).map(l => (
                <button
                  key={l.id}
                  onClick={() => setLeadModal({ open: true, lead: l })}
                  className="text-[11px] px-2 py-0.5 rounded-full border border-yellow/40 text-yellow hover:bg-yellow/20 transition-colors"
                >
                  {l.nome}{l.empresa ? ` · ${l.empresa}` : ''}
                </button>
              ))}
              {nudges.length > 8 && (
                <span className="text-[11px] text-yellow/70">+{nudges.length - 8} mais</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Dashboard de Vendas */}
      {crmView === 'dashboard' && (
        <DashboardVendas
          leads={leads}
          deals={deals}
          funis={funis}
          pipeline={pipelineAtivo}
        />
      )}

      {/* Pipeline */}
      {crmView === 'pipeline' && (loading ? (
        <div className="flex gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="card w-[280px] h-[400px] animate-pulse shrink-0" />
          ))}
        </div>
      ) : (
        <PipelineBoard
          leads={leadsFiltrados}
          dealsByLead={dealsByLead}
          colunas={funisAtivos.length > 0 ? funisAtivos : undefined}
          onLeadClick={handleLeadClick}
          onAddLead={(status) => setLeadModal({ open: true, lead: null, initialStatus: status, initialOwner: isVendedor ? user?.id : undefined })}
          onLeadMove={handleLeadMove}
          onCloseRequest={handleCloseRequest}
          onLostRequest={handleLostRequest}
        />
      ))}

      {/* Modais */}
      <ImportLeadsModal
        open={importModal}
        onClose={() => setImportModal(false)}
        onImported={load}
        pipeline={pipelineAtivo}
      />

      <GerenciarAutomacoesModal
        open={automacoesModal}
        onClose={() => setAutomacoesModal(false)}
      />

      <LeadModal
        open={leadModal.open}
        lead={leadModal.lead}
        deal={leadModal.lead ? dealsByLead[leadModal.lead.id] : null}
        initialOwner={leadModal.initialOwner}
        pipeline={pipelineAtivo}
        vendedores={vendedores}
        onClose={() => setLeadModal({ open: false, lead: null })}
        onSaved={handleLeadSaved}
      />

      <FecharDealModal
        open={fecharModal.open}
        lead={fecharModal.lead}
        deal={fecharModal.lead ? dealsByLead[fecharModal.lead.id] : null}
        onClose={() => setFecharModal({ open: false, lead: null })}
        onSuccess={() => {
          setFecharModal({ open: false, lead: null })
          load()
        }}
      />

      <GerenciarFunisModal
        open={funisModal}
        onClose={() => setFunisModal(false)}
        onSaved={load}
      />

      <GerenciarProdutosModal
        open={produtosModal}
        onClose={() => setProdutosModal(false)}
        onSaved={load}
      />

      {/* Modal de perda de lead */}
      <ConfirmModal
        open={lostModal.open}
        onClose={() => !lostModal.loading && setLostModal(s => ({ ...s, open: false }))}
        onConfirm={handleLostConfirm}
        title="Marcar como perdido"
        message={`Tem certeza que deseja marcar "${lostModal.lead?.nome}" como lead perdido? O deal será encerrado.`}
        confirmLabel="Marcar como perdido"
        cancelLabel="Cancelar"
        danger
        loading={lostModal.loading}
        withInput
        inputLabel="Motivo da perda (opcional)"
        inputValue={lostModal.motivo}
        onInputChange={(v) => setLostModal(s => ({ ...s, motivo: v }))}
        inputPlaceholder="Ex.: Preço, sem orçamento, perdeu para concorrente…"
      />
    </div>
  )
}

function FilterPill({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={[
        'badge capitalize transition-colors border',
        active
          ? 'bg-blue border-blue text-surface'
          : 'bg-surface-2 text-gray border-border hover:bg-border hover:text-white',
      ].join(' ')}
    >
      {label}
    </button>
  )
}
