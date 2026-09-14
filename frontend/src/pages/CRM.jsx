import { useEffect, useMemo, useState } from 'react'
import { useFiltroLembrado } from '../hooks/useFiltroLembrado.js'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { marcarLeadComoPerdido } from '../lib/dealAutomation'
import PipelineBoard from '../components/PipelineBoard.jsx'
import LeadModal from '../components/LeadModal.jsx'
import FecharDealModal from '../components/FecharDealModal.jsx'
import MotivoPerdaModal from '../components/MotivoPerdaModal.jsx'
import GerenciarFunisModal from '../components/GerenciarFunisModal.jsx'
import GerenciarProdutosModal from '../components/GerenciarProdutosModal.jsx'
import ProdutosPortfolio from '../components/ProdutosPortfolio.jsx'
import ImportLeadsModal from '../components/ImportLeadsModal.jsx'
import DashboardVendas from '../components/DashboardVendas.jsx'
import GerenciarAutomacoesModal from '../components/GerenciarAutomacoesModal.jsx'
import MetricCard from '../components/MetricCard.jsx'
import ConfirmModal from '../components/ConfirmModal.jsx'
import Modal from '../components/Modal.jsx'
import { IcChat } from '../components/whatsapp/WaIcons.jsx'
import { IcGear, IcRobot, IcBox, IcUpload, IcDownload, IcColumns, IcChart, IcAlarm, IcList, IcArchive } from '../components/ui/UiIcons.jsx'
import LeadsTabela from '../components/LeadsTabela.jsx'
import PageTour from '../components/PageTour.jsx'
import { IconPlus, IconSearch } from '../components/Icons.jsx'
import Dropdown from '../components/Dropdown.jsx'

import { fmtBRL, monthRange } from '../lib/formatters'
import { toast } from '../lib/toast'
import { registrarAtividade } from '../lib/leadScore.js'
import { abrirWhatsappLead } from '../lib/whatsappLead.js'
import { exportarLeads } from '../lib/exportar.js'
import { aplicarAutomacoes } from '../lib/automacoes.js'

const CRM_TOUR = [
  { el: '[data-tour-el="crm-views"]', title: 'Pipeline ou Lista', desc: 'Veja o funil como kanban (arrastar) ou em formato Lista. Alterne aqui.' },
  { el: '[data-tour-el="crm-kpis"]', title: 'Seus números', desc: 'Leads no pipeline, valor em aberto, fechados no mês e taxa de conversão.' },
  { el: '[data-tour-el="crm-filtros"]', title: 'Filtros', desc: 'Filtre por temperatura, produto e responsável — os filtros ativos viram chips.' },
  { el: '[data-tour-el="crm-novo"]', title: 'Novo lead', desc: 'Adicione um lead ao funil em segundos.' },
  { el: '[data-tour-el="crm-board"]', title: 'O funil', desc: 'Arraste os cards entre as etapas. Ao fechar um deal, a automação dispara.' },
  { el: '[data-tour-el="crm-mais"]', title: 'Mais ações', desc: 'Pipelines, automações, produtos, importar e exportar — tudo neste menu.' },
]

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
  const [filtroTemp, setFiltroTemp]     = useFiltroLembrado('crm_temp', 'todos')
  const [filtroProduto, setFiltroProduto] = useFiltroLembrado('crm_produto', 'todos')
  const [filtroVendedor, setFiltroVendedor] = useFiltroLembrado('crm_vendedor', 'todos')

  // Modais
  const [leadModal, setLeadModal]     = useState({ open: false, lead: null })
  const [fecharModal, setFecharModal] = useState({ open: false, lead: null })
  const [funisModal, setFunisModal]   = useState(false)
  const [produtosModal, setProdutosModal] = useState(false)
  const [whatsappModal, setWhatsappModal] = useState(false)

  // Modal de perda de lead (substitui prompt() nativo)
  const [lostModal, setLostModal] = useState({ open: false, lead: null, motivo: '', loading: false })
  const [perdaModal, setPerdaModal] = useState({ open: false, lead: null, tipo: 'perdido' })
  // Novos modais
  const [importModal, setImportModal]         = useState(false)
  const [automacoesModal, setAutomacoesModal] = useState(false)
  const [crmView, setCrmView]                 = useFiltroLembrado('crm_view', 'pipeline') // 'pipeline' | 'lista' | 'dashboard' | 'portfolio'
  const [nudgesAberto, setNudgesAberto]       = useState(false)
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
          ? supabase.from('profiles').select('id,nome,role').in('role', ['vendedor','diretora_comercial','admin','socio']).eq('ativo', true)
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
      if (l.status === 'lixeira') return false // lixeira fica fora do pipeline/lista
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

  // Leads na lixeira (fora do pipeline) — respeita só a busca
  const leadsLixeira = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return leads.filter(l => l.status === 'lixeira' && (!q || (l.nome || '').toLowerCase().includes(q) || (l.empresa || '').toLowerCase().includes(q)))
  }, [leads, busca])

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

  // Passa o lead para outra pessoa. Grava as DUAS colunas de dono: `responsavel`
  // é o que a tela e os relatórios mostram, `owner_id` é o que a RLS usa desde
  // 25/08 para decidir quem enxerga o lead. Gravar só uma criaria o pior dos
  // casos: o novo dono aparece no card e não consegue abrir o registro.
  async function handleTrocarResponsavel(lead, pessoa) {
    const antes = { responsavel: lead.responsavel, owner_id: lead.owner_id }
    if (antes.owner_id === pessoa.id) return

    setLeads((prev) =>
      prev.map((l) => (l.id === lead.id ? { ...l, responsavel: pessoa.id, owner_id: pessoa.id } : l)),
    )

    const { error } = await supabase
      .from('leads')
      .update({ responsavel: pessoa.id, owner_id: pessoa.id, updated_at: new Date().toISOString() })
      .eq('id', lead.id)

    if (error) {
      console.error(error)
      toast.error(`Falha ao trocar o responsável: ${error.message}`)
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, ...antes } : l)))
      return
    }

    const de = ownerById[antes.owner_id] ?? 'ninguém'
    toast.success(`"${lead.nome}" agora é de ${pessoa.nome.split(' ')[0]}`)
    registrarAtividade(supabase, {
      leadId: lead.id,
      tipo: 'status_change',
      descricao: `Responsável alterado de ${de} para ${pessoa.nome}`,
      meta: { de: antes, para: { responsavel: pessoa.id, owner_id: pessoa.id } },
      userId: user?.id,
    })
  }

  // Move o lead de PIPELINE (não de coluna). Cada pipeline tem vocabulário de
  // status próprio — Principal usa "novo"/"contato"/…, Pós-perda usa
  // "na_geladeira"/"nutrindo"/… — e o board casa `leads.status` com a chave
  // normalizada do nome do funil. Trocar só o pipeline deixaria o lead sem
  // coluna no destino e ele sumiria da tela. Por isso ele também é reposicionado
  // na PRIMEIRA etapa do pipeline de destino.
  async function handleMoverPipeline(lead, destino) {
    const etapas = funis
      .filter((f) => (f.pipeline ?? 'Principal') === destino)
      .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
    if (etapas.length === 0) {
      toast.error(`O pipeline "${destino}" não tem nenhuma etapa configurada.`)
      return
    }
    const chave = (nome) =>
      nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_')
    const novoStatus = chave(etapas[0].nome)

    const antes = { pipeline: lead.pipeline, status: lead.status }
    setLeads((prev) =>
      prev.map((l) => (l.id === lead.id ? { ...l, pipeline: destino, status: novoStatus } : l)),
    )

    const { error } = await supabase
      .from('leads')
      .update({ pipeline: destino, status: novoStatus, updated_at: new Date().toISOString() })
      .eq('id', lead.id)

    if (error) {
      console.error(error)
      toast.error(`Falha ao mover de pipeline: ${error.message}`)
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, ...antes } : l)))
      return
    }

    toast.success(`"${lead.nome}" movido para ${destino} · ${etapas[0].nome}`)
    registrarAtividade(supabase, {
      leadId: lead.id,
      tipo: 'status_change',
      descricao: `Movido do pipeline "${antes.pipeline ?? 'Principal'}" para "${destino}" (etapa ${etapas[0].nome})`,
      meta: { de: antes, para: { pipeline: destino, status: novoStatus } },
      userId: user?.id,
    })
  }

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

  // Abre o formulário de diagnóstico ao mover para Perdido/Congelado (obrigatório)
  function handlePerdaRequest(lead, tipo) {
    setPerdaModal({ open: true, lead, tipo })
  }

  // Lixeira — leads sem resposta em nenhum follow. Sai do pipeline (restaurável).
  async function handleLixeira(lead) {
    if (!window.confirm(`Jogar "${lead.nome}" na lixeira? Ele sai do pipeline — dá pra restaurar depois.`)) return
    const prev = lead.status
    setLeads((p) => p.map((l) => (l.id === lead.id ? { ...l, status: 'lixeira' } : l)))
    const { error } = await supabase.from('leads').update({ status: 'lixeira', updated_at: new Date().toISOString() }).eq('id', lead.id)
    if (error) {
      toast.error(`Falha ao mover: ${error.message}`)
      setLeads((p) => p.map((l) => (l.id === lead.id ? { ...l, status: prev } : l)))
      return
    }
    registrarAtividade(supabase, { leadId: lead.id, tipo: 'status_change', descricao: 'Movido para a Lixeira (sem resposta)', meta: { de: prev, para: 'lixeira' }, userId: user?.id })
    toast.success('Lead jogado na lixeira')
  }

  async function handleRestaurar(lead) {
    setLeads((p) => p.map((l) => (l.id === lead.id ? { ...l, status: 'contato' } : l)))
    const { error } = await supabase.from('leads').update({ status: 'contato', updated_at: new Date().toISOString() }).eq('id', lead.id)
    if (error) { toast.error(`Falha ao restaurar: ${error.message}`); load(); return }
    registrarAtividade(supabase, { leadId: lead.id, tipo: 'status_change', descricao: 'Restaurado da Lixeira', meta: { de: 'lixeira', para: 'contato' }, userId: user?.id })
    toast.success('Lead restaurado (voltou para Contato)')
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

  function handleLeadClick(lead, initialTab) {
    setLeadModal({ open: true, lead, initialTab })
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

  const ownerById = useMemo(() => Object.fromEntries((vendedores || []).map(v => [v.id, v.nome])), [vendedores])

  // Filtros ativos (chips removíveis) — exclui a busca, que fica sempre visível
  const filtrosAtivos = [
    filtroTemp !== 'todos' && { k: 'temp', label: filtroTemp[0].toUpperCase() + filtroTemp.slice(1), clear: () => setFiltroTemp('todos') },
    filtroProduto !== 'todos' && { k: 'prod', label: filtroProduto, clear: () => setFiltroProduto('todos') },
    filtroVendedor !== 'todos' && { k: 'vend', label: filtroVendedor === 'meus' ? 'Meus' : (vendedores.find(v => v.id === filtroVendedor)?.nome?.split(' ')[0] ?? 'Responsável'), clear: () => setFiltroVendedor('todos') },
  ].filter(Boolean)
  const limparFiltros = () => { setFiltroTemp('todos'); setFiltroProduto('todos'); setFiltroVendedor('todos') }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:flex-wrap items-stretch lg:items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl">CRM / Vendas</h2>
          <p className="text-sm text-gray">
            Pipeline de vendas — arraste para mover entre etapas. Fechar dispara automação.
          </p>
          <div className="mt-2"><PageTour pageName="CRM" steps={CRM_TOUR} /></div>
        </div>
        <div className="flex items-center gap-2 flex-wrap lg:justify-end">
          {/* Toggle pipeline / dashboard */}
          <div
            data-tour-el="crm-views"
            className="flex gap-1 p-0.5 rounded-input"
            style={{ background: '#F4F6FA', border: '1px solid #E3E9F3' }}
          >
            {[
              { key: 'pipeline', label: 'Pipeline', Icon: IcColumns },
              { key: 'lista', label: 'Lista', Icon: IcList },
              { key: 'dashboard', label: 'Dashboard', Icon: IcChart },
              { key: 'portfolio', label: 'Portfólio', Icon: IcBox },
              { key: 'lixeira', label: 'Lixeira', Icon: IcArchive },
            ].map(v => (
              <button
                key={v.key}
                onClick={() => setCrmView(v.key)}
                className={[
                  'px-3 py-2 rounded-input text-[12px] font-semibold transition-all inline-flex items-center gap-1.5',
                  crmView === v.key ? 'bg-surface text-blue shadow-sm' : 'text-gray hover:text-white',
                ].join(' ')}
              ><v.Icon width={13} height={13} /> {v.label}</button>
            ))}
          </div>

          {(isAdmin || isSocio || isDiretora) && (
            <Dropdown
              data-tour-el="crm-mais"
              title="Mais ações"
              largura={208}
              className="btn-secondary text-[12px] px-3 py-2 min-h-[40px] inline-flex items-center gap-1.5"
              painelClassName="glass-strong rounded-card shadow-card py-1"
              gatilho={(
                <>
                  <IcGear width={14} height={14} /> <span className="hidden sm:inline">Mais</span> <span className="text-[10px] opacity-60">▾</span>
                </>
              )}
            >
              {({ fechar }) => [
                { Icon: IcGear, label: 'Pipelines', on: () => setFunisModal(true), show: true },
                { Icon: IcRobot, label: 'Automações', on: () => setAutomacoesModal(true), show: true },
                { Icon: IcBox, label: 'Produtos', on: () => setProdutosModal(true), show: isAdmin || isSocio },
                { Icon: IcUpload, label: 'Importar CSV', on: () => setImportModal(true), show: isAdmin || isSocio },
                { Icon: IcChat, label: 'Conectar WhatsApp', on: () => setWhatsappModal(true), show: isAdmin || isSocio },
                { Icon: IcDownload, label: 'Exportar leads', on: () => exportarLeads(leadsFiltrados, dealsByLead), show: true },
              ].filter(m => m.show).map(m => (
                <button key={m.label} onClick={() => { fechar(); m.on() }}
                  className="w-full text-left px-3 py-2 text-[13px] text-gray hover:bg-surface-2 hover:text-text-primary inline-flex items-center gap-2">
                  <m.Icon width={14} height={14} /> {m.label}
                </button>
              ))}
            </Dropdown>
          )}
          <button data-tour-el="crm-novo" className="btn-primary min-h-[40px]" onClick={() => setLeadModal({ open: true, lead: null, initialOwner: isVendedor ? user?.id : undefined })}>
            <IconPlus width={14} height={14} /> Novo lead
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div data-tour-el="crm-kpis" className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
        <div
          className="flex gap-1.5 p-1 rounded-card overflow-x-auto"
          style={{ background: '#F4F6FA', border: '1px solid #E3E9F3' }}
        >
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

      {/* Filtros — busca + menu estilo e-commerce + chips ativos */}
      <div className="card p-3 flex flex-wrap items-center gap-2.5">
        <div
          className="flex items-center gap-2 rounded-pill px-3.5 py-1.5 flex-1 min-w-[220px]"
          style={{ background: '#FBFCFE', border: '1px solid #DCE3EF' }}
        >
          <IconSearch width={14} height={14} />
          <input
            placeholder="Buscar nome, empresa, e-mail…"
            className="bg-transparent outline-none text-[13px] placeholder:text-gray w-full"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <Dropdown
          data-tour-el="crm-filtros"
          title="Filtros"
          largura={288}
          className="btn-secondary text-[12px] px-3 py-2 min-h-[40px] inline-flex items-center gap-1.5"
          painelClassName="glass-strong rounded-card shadow-card p-3 space-y-3"
          gatilho={(
            <>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
              Filtros
              {filtrosAtivos.length > 0 && <span className="text-[10px] font-bold bg-blue text-white rounded-full px-1.5 py-0.5 leading-none">{filtrosAtivos.length}</span>}
              <span className="text-[10px] opacity-60">▾</span>
            </>
          )}
        >
                <div>
                  <div className="label-uppercase mb-1.5">Temperatura</div>
                  <div className="flex flex-wrap gap-1.5">
                    {['todos', 'frio', 'morno', 'quente'].map((t) => (
                      <FilterPill key={t} label={t === 'todos' ? 'Todas' : t[0].toUpperCase() + t.slice(1)} active={filtroTemp === t} onClick={() => setFiltroTemp(t)} />
                    ))}
                  </div>
                </div>
                <div>
                  <div className="label-uppercase mb-1.5">Produto</div>
                  <div className="flex flex-wrap gap-1.5">
                    <FilterPill label="Todos" active={filtroProduto === 'todos'} onClick={() => setFiltroProduto('todos')} />
                    {produtos.map((p) => (
                      <FilterPill key={p.id} label={p.nome} active={filtroProduto === p.nome} onClick={() => setFiltroProduto(filtroProduto === p.nome ? 'todos' : p.nome)} />
                    ))}
                  </div>
                </div>
                {isPrivileged && vendedores.length > 0 && (
                  <div>
                    <div className="label-uppercase mb-1.5">Responsável</div>
                    <div className="flex flex-wrap gap-1.5">
                      <FilterPill label="Todos" active={filtroVendedor === 'todos'} onClick={() => setFiltroVendedor('todos')} />
                      {!isDiretora && <FilterPill label="Meus" active={filtroVendedor === 'meus'} onClick={() => setFiltroVendedor('meus')} />}
                      {vendedores.map((v) => (
                        <FilterPill key={v.id} label={v.nome?.split(' ')[0] ?? 'Vendedor'} active={filtroVendedor === v.id} onClick={() => setFiltroVendedor(v.id)} />
                      ))}
                    </div>
                  </div>
                )}
                {filtrosAtivos.length > 0 && (
                  <button className="text-[12px] text-gray hover:text-red" onClick={limparFiltros}>Limpar filtros</button>
                )}
        </Dropdown>

        {filtrosAtivos.map((f) => (
          <button key={f.k} onClick={f.clear} className="glass-chip inline-flex items-center gap-1 text-[12px] text-blue px-2.5 py-1 transition-transform hover:-translate-y-px" style={{ '--tint': 'rgba(34,34,255,0.22)' }} title="Remover filtro">
            {f.label} <span className="text-[14px] leading-none">×</span>
          </button>
        ))}
        {filtrosAtivos.length > 0 && (
          <button className="text-[12px] text-gray hover:text-red" onClick={limparFiltros}>limpar</button>
        )}
      </div>

      {error && (
        <div className="card glass-vermelho text-sm text-red rounded-input px-3 py-2">
          {error}
        </div>
      )}

      {/* 🔔 Nudges: leads sem contato há 5+ dias */}
      {nudges.length > 0 && (crmView === 'pipeline' || crmView === 'lista') && (
        <div className="card glass-ambar fade-up">
          <button onClick={() => setNudgesAberto(v => !v)} className="w-full flex items-center gap-3 p-3 text-left">
            <span className="shrink-0 text-[#A07C00]"><IcAlarm width={18} height={18} /></span>
            <span className="flex-1 text-[13px] font-semibold text-[#7A5C00]">
              {nudges.length} lead{nudges.length > 1 ? 's' : ''} sem contato há 5+ dias
            </span>
            <span className="text-[12px] text-[#946F00] inline-flex items-center gap-1 shrink-0">
              {nudgesAberto ? 'ocultar' : 'ver'} <span className="text-[10px]">{nudgesAberto ? '▴' : '▾'}</span>
            </span>
          </button>
          {nudgesAberto && (
            <div className="flex flex-wrap gap-1.5 px-3 pb-3 pl-[42px]">
              {nudges.slice(0, 12).map(l => (
                <button
                  key={l.id}
                  onClick={() => setLeadModal({ open: true, lead: l })}
                  className="glass-chip text-[11px] px-2.5 py-1 text-[#7A5C00] transition-transform hover:-translate-y-px"
                  style={{ '--tint': 'rgba(224,134,0,0.26)' }}
                >
                  {l.nome}{l.empresa ? ` · ${l.empresa}` : ''}
                </button>
              ))}
              {nudges.length > 12 && (
                <span className="text-[11px] text-[#946F00] self-center">+{nudges.length - 12} mais</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Portfólio de produtos */}
      {crmView === 'portfolio' && (
        <ProdutosPortfolio produtos={produtos} onReload={load} />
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

      {/* Lista */}
      {crmView === 'lista' && (loading ? (
        <div className="card h-[320px] animate-pulse" />
      ) : (
        <LeadsTabela
          leads={leadsFiltrados}
          dealsByLead={dealsByLead}
          ownerById={ownerById}
          userId={user?.id}
          ultimasAtividades={ultimasAtividades}
          onLeadClick={handleLeadClick}
        />
      ))}

      {/* Lixeira — leads sem resposta, fora do pipeline */}
      {crmView === 'lixeira' && (
        <div className="card p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-3">
            <span className="text-gray"><IcArchive width={18} height={18} /></span>
            <h3 className="font-display font-bold text-[15px]">Lixeira</h3>
            <span className="text-[12px] text-gray">{leadsLixeira.length} lead(s) sem resposta — fora do pipeline. Restaure quando quiser.</span>
          </div>
          {leadsLixeira.length === 0 ? (
            <p className="text-[13px] text-gray py-8 text-center">A lixeira está vazia.</p>
          ) : (
            <ul className="divide-y divide-border">
              {leadsLixeira.map((l) => (
                <li key={l.id} className="flex items-center gap-3 py-2.5">
                  <button onClick={() => handleLeadClick(l)} className="flex-1 text-left min-w-0 hover:opacity-70 transition-opacity">
                    <div className="text-[13px] font-semibold truncate">{l.nome || 'Sem nome'}</div>
                    <div className="text-[11px] text-gray truncate">{l.empresa || '—'}{l.origem ? ` · via ${l.origem}` : ''}</div>
                  </button>
                  <button onClick={() => handleRestaurar(l)} className="btn-secondary !py-1.5 !px-3 !text-[12px] shrink-0">Restaurar</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Pipeline */}
      {crmView === 'pipeline' && (loading ? (
        <div className="flex gap-4">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="card w-[280px] h-[400px] animate-pulse shrink-0" />
          ))}
        </div>
      ) : (
        <div data-tour-el="crm-board"><PipelineBoard
          leads={leadsFiltrados}
          dealsByLead={dealsByLead}
          colunas={funisAtivos.length > 0 ? funisAtivos : undefined}
          onLeadClick={handleLeadClick}
          onAddLead={(status) => setLeadModal({ open: true, lead: null, initialStatus: status, initialOwner: isVendedor ? user?.id : undefined })}
          onLeadMove={handleLeadMove}
          onCloseRequest={handleCloseRequest}
          onPerdaRequest={handlePerdaRequest}
          onLixeira={handleLixeira}
          pipelines={pipelines}
          pipelineAtual={pipelineAtivo}
          onMoverPipeline={handleMoverPipeline}
          onWhatsapp={abrirWhatsappLead}
          pessoas={vendedores}
          podeTrocarResponsavel={isPrivileged}
          onResponsavel={handleTrocarResponsavel}
        /></div>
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
        initialTab={leadModal.initialTab}
        pipeline={pipelineAtivo}
        colunas={funisAtivos}
        initialStatus={leadModal.initialStatus}
        vendedores={vendedores}
        onClose={() => setLeadModal({ open: false, lead: null })}
        onSaved={handleLeadSaved}
        onFecharDeal={(lead) => { setLeadModal({ open: false, lead: null }); handleCloseRequest(lead) }}
        onPerderDeal={(lead) => { setLeadModal({ open: false, lead: null }); handleLostRequest(lead) }}
        onLixeira={(lead) => { setLeadModal({ open: false, lead: null }); handleLixeira(lead) }}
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

      <MotivoPerdaModal
        open={perdaModal.open}
        lead={perdaModal.lead}
        tipo={perdaModal.tipo}
        dealId={perdaModal.lead ? dealsByLead[perdaModal.lead.id]?.id : null}
        onClose={() => setPerdaModal({ open: false, lead: null, tipo: 'perdido' })}
        onSaved={() => { setPerdaModal({ open: false, lead: null, tipo: 'perdido' }); load() }}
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

      <Modal open={whatsappModal} onClose={() => setWhatsappModal(false)} title="Conexão do WhatsApp" size="md">
        <div className="text-center space-y-3 py-4">
          <span className="inline-flex w-12 h-12 rounded-full items-center justify-center" style={{ background: '#25D36615', color: '#25D366' }}>
            <IcChat width={24} height={24} />
          </span>
          <p className="text-[13px] text-gray max-w-sm mx-auto">
            A conexão do WhatsApp agora fica em <b>Integrações</b>, junto com Google e Instagram —
            tudo o que é externo num lugar só.
          </p>
          <Link to="/perfil" className="btn-primary text-[13px] inline-flex" onClick={() => setWhatsappModal(false)}>
            Ir para Integrações
          </Link>
        </div>
      </Modal>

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
