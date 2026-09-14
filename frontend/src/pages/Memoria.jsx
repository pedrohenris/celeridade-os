/**
 * Memoria.jsx
 * Memória da empresa — timeline unificada com facetas laterais.
 * Substitui as 10 abas antigas por uma única tela com filtros visuais.
 */

import { useEffect, useMemo, useState } from 'react'
import { useFiltroLembrado } from '../hooks/useFiltroLembrado.js'
import { supabase } from '../lib/supabase'
import PageTour from '../components/PageTour.jsx'

const MEM_TOUR = [
  { el: '[data-tour-el="mem-kpis"]', title: 'O pulso da empresa', desc: 'Total de eventos, leads, clientes, concorrentes e receitas — de relance.' },
  { el: '[data-tour-el="mem-novo"]', title: 'Registrar na memória', desc: 'Guarde um evento, decisão ou marco para nunca se perder.' },
]
import { TIPOS_EVENTO, CATEGORIAS, tiposPorCategoria, tipoConfig } from '../lib/eventoTipos'
import EventoModal from '../components/memoria/EventoModal.jsx'
import PessoaModal from '../components/memoria/PessoaModal.jsx'
import PessoasGrid from '../components/memoria/PessoasGrid.jsx'
import ConcorrentesGrid from '../components/memoria/ConcorrentesGrid.jsx'
import ConcorrenteModal from '../components/memoria/ConcorrenteModal.jsx'
import TimelineUnificada from '../components/memoria/TimelineUnificada.jsx'
import SidebarFacetas from '../components/memoria/SidebarFacetas.jsx'
import MemoriaAI from '../components/memoria/MemoriaAI.jsx'
import { IconPlus, IconSearch, IconContexto } from '../components/Icons.jsx'

// ─── KPI Card ─────────────────────────────────────────────────────────────────

function KpiCard({ label, value, icon, color }) {
  return (
    <div className="card p-4 flex items-center gap-3">
      <div
        className="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0"
        style={{ background: `${color}15`, border: `1px solid ${color}30` }}
      >
        {icon}
      </div>
      <div className="min-w-0">
        <div className="text-[10px] font-semibold uppercase tracking-widest text-gray">{label}</div>
        <div className="text-[22px] font-display font-bold leading-tight" style={{ color }}>{value}</div>
      </div>
    </div>
  )
}

// ─── Página ───────────────────────────────────────────────────────────────────

const PERIODOS = [
  { id: 'tudo',      label: 'Tudo' },
  { id: 'semana',    label: 'Esta semana' },
  { id: 'mes',       label: 'Este mês' },
  { id: 'trimestre', label: 'Trimestre' },
  { id: 'ano',       label: 'Este ano' },
]

export default function Memoria() {
  const [view, setView]               = useFiltroLembrado('mem_view', 'timeline') // 'timeline' | 'pessoas' | 'concorrentes'
  const [eventos, setEventos]         = useState([])
  const [pessoas, setPessoas]         = useState([])
  const [setores, setSetores]         = useState([])
  const [concorrentes, setConcorrentes] = useState([])
  const [loading, setLoading]         = useState(true)
  const [modal, setModal]             = useState({ open: false, evento: null })
  const [pessoaModal, setPessoaModal] = useState({ open: false, pessoa: null })
  const [concModal, setConcModal]     = useState({ open: false, concorrente: null })

  // Filtros
  const [busca, setBusca]               = useState('')
  const [categoriaAtiva, setCategoria]  = useState(null) // 'op' | 'com' | 'pes' | null
  const [filtroTipos, setFiltroTipos]   = useState(new Set()) // Set<tipo>
  const [filtroPessoa, setFiltroPessoa] = useState(null)
  const [filtroSetor, setFiltroSetor]   = useState(null)
  const [filtroTag, setFiltroTag]       = useState(null)
  const [periodo, setPeriodo]           = useFiltroLembrado('mem_periodo', 'tudo')

  // ── Carrega tudo ─────────────────────────────────────────────────────────
  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const [eQ, pQ, sQ, cQ] = await Promise.all([
      supabase.from('eventos').select('*').order('event_date', { ascending: false }),
      supabase.from('pessoas').select('*').order('nome'),
      supabase.from('setores').select('*').order('nome'),
      supabase.from('concorrentes').select('*').order('nome'),
    ])
    setEventos(eQ.data ?? [])
    setPessoas(pQ.data ?? [])
    setSetores(sQ.data ?? [])
    setConcorrentes(cQ.data ?? [])
    setLoading(false)
  }

  // Maps para lookups O(1)
  const pessoasMap = useMemo(() => new Map(pessoas.map(p => [p.id, p.nome])), [pessoas])
  const setoresMap = useMemo(() => new Map(setores.map(s => [s.id, s.nome])), [setores])

  // ── Filtragem ────────────────────────────────────────────────────────────
  const eventosFiltrados = useMemo(() => {
    let list = eventos

    // Busca
    if (busca.trim()) {
      const q = busca.toLowerCase()
      list = list.filter(e =>
        e.titulo?.toLowerCase().includes(q) ||
        e.descricao?.toLowerCase().includes(q) ||
        e.impacto_descricao?.toLowerCase().includes(q) ||
        e.cliente?.toLowerCase().includes(q) ||
        (e.tags ?? []).some(t => t.toLowerCase().includes(q))
      )
    }

    // Categoria
    if (categoriaAtiva) {
      list = list.filter(e => tipoConfig(e.tipo).cat === categoriaAtiva)
    }

    // Tipos específicos
    if (filtroTipos.size > 0) {
      list = list.filter(e => filtroTipos.has(e.tipo))
    }

    // Pessoa / Setor / Tag
    if (filtroPessoa) list = list.filter(e => e.responsavel_id === filtroPessoa)
    if (filtroSetor)  list = list.filter(e => e.setor_id === filtroSetor)
    if (filtroTag)    list = list.filter(e => (e.tags ?? []).includes(filtroTag))

    // Período
    if (periodo !== 'tudo') {
      const now = new Date()
      let cutoff
      if (periodo === 'semana')    cutoff = new Date(now.setDate(now.getDate() - 7))
      if (periodo === 'mes')       cutoff = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
      if (periodo === 'trimestre') cutoff = new Date(new Date().getFullYear(), new Date().getMonth() - 2, 1)
      if (periodo === 'ano')       cutoff = new Date(new Date().getFullYear(), 0, 1)
      if (cutoff) list = list.filter(e => new Date(`${e.event_date}T00:00:00`) >= cutoff)
    }

    return list
  }, [eventos, busca, categoriaAtiva, filtroTipos, filtroPessoa, filtroSetor, filtroTag, periodo])

  // ── KPIs ─────────────────────────────────────────────────────────────────
  const kpis = useMemo(() => {
    const now = new Date()
    const inicioMes = new Date(now.getFullYear(), now.getMonth(), 1)
    const esteMes = eventos.filter(e => new Date(`${e.event_date}T00:00:00`) >= inicioMes).length

    let receitas = 0
    eventos.forEach(e => {
      if (['venda_ganha', 'contrato_fechado'].includes(e.tipo) && e.valor) receitas += Number(e.valor)
    })

    const leads    = pessoas.filter(p => p.categoria === 'lead').length
    const clientes = pessoas.filter(p => p.categoria === 'cliente').length

    return {
      total: eventos.length,
      esteMes,
      leads,
      clientes,
      receitas,
    }
  }, [eventos, pessoas])

  // ── Contadores por categoria/tipo ────────────────────────────────────────
  const contadoresPorTipo = useMemo(() => {
    const map = new Map()
    eventos.forEach(e => map.set(e.tipo, (map.get(e.tipo) ?? 0) + 1))
    return map
  }, [eventos])

  function toggleTipo(tipo) {
    setFiltroTipos(prev => {
      const next = new Set(prev)
      next.has(tipo) ? next.delete(tipo) : next.add(tipo)
      return next
    })
  }

  function limparFiltros() {
    setBusca('')
    setCategoria(null)
    setFiltroTipos(new Set())
    setFiltroPessoa(null)
    setFiltroSetor(null)
    setFiltroTag(null)
    setPeriodo('tudo')
  }

  const filtrosAtivos =
    busca || categoriaAtiva || filtroTipos.size || filtroPessoa || filtroSetor || filtroTag || periodo !== 'tudo'

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5">

      {/* Header */}
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-display font-bold text-xl flex items-center gap-2"><span className="text-blue"><IconContexto width={20} height={20} /></span> Memória da Empresa</h2>
          <p className="text-sm text-gray mt-0.5">
            Linha do tempo unificada + diretório de pessoas — tudo que acontece na AI Start.
          </p>
          <div className="mt-2"><PageTour pageName="Memória" steps={MEM_TOUR} /></div>
        </div>
        <div className="flex gap-2">
          {view === 'pessoas' && (
            <button className="btn-secondary" onClick={() => setPessoaModal({ open: true, pessoa: null })}>
              <IconPlus width={14} height={14} /> Nova pessoa
            </button>
          )}
          {view === 'concorrentes' && (
            <button
              className="btn-secondary"
              style={{ borderColor: '#F97316', color: '#F97316' }}
              onClick={() => setConcModal({ open: true, concorrente: null })}
            >
              <IconPlus width={14} height={14} /> Novo concorrente
            </button>
          )}
          <button data-tour-el="mem-novo" className="btn-primary" onClick={() => setModal({ open: true, evento: null })}>
            <IconPlus width={14} height={14} /> Novo evento
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div data-tour-el="mem-kpis" className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <KpiCard label="Total de eventos" value={kpis.total}    icon="📅" color="#2222FF" />
        <KpiCard label="Este mês"         value={kpis.esteMes}  icon="⚡" color="#8B5CF6" />
        <KpiCard label="Leads"            value={kpis.leads}    icon="🎯" color="#E6B800" />
        <KpiCard label="Clientes"         value={kpis.clientes} icon="💎" color="#10B981" />
        <KpiCard label="Concorrentes"     value={concorrentes.filter(c=>c.ativo).length} icon="🏴‍☠️" color="#F97316" />
        <KpiCard
          label="Receitas"
          value={kpis.receitas > 0
            ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(kpis.receitas)
            : '—'}
          icon="💰"
          color="#06B6D4"
        />
      </div>

      {/* View switcher */}
      <div className="flex gap-1 p-1 bg-surface-2 rounded-pill border border-border w-fit">
        <button
          onClick={() => setView('timeline')}
          className={[
            'text-[12px] px-4 py-1.5 rounded-pill font-semibold transition-all',
            view === 'timeline' ? 'bg-surface shadow-sm text-white' : 'text-gray hover:text-white',
          ].join(' ')}
        >📅 Timeline</button>
        <button
          onClick={() => setView('pessoas')}
          className={[
            'text-[12px] px-4 py-1.5 rounded-pill font-semibold transition-all',
            view === 'pessoas' ? 'bg-surface shadow-sm text-white' : 'text-gray hover:text-white',
          ].join(' ')}
        >👥 Pessoas <span className="text-[10px] text-gray ml-1">({pessoas.length})</span></button>
        <button
          onClick={() => setView('concorrentes')}
          className={[
            'text-[12px] px-4 py-1.5 rounded-pill font-semibold transition-all',
            view === 'concorrentes' ? 'bg-surface shadow-sm text-white' : 'text-gray hover:text-white',
          ].join(' ')}
          style={view === 'concorrentes' ? { color: '#F97316' } : {}}
        >🏴‍☠️ Concorrentes <span className="text-[10px] text-gray ml-1">({concorrentes.filter(c=>c.ativo).length})</span></button>
      </div>

      {/* Layout principal: conteúdo + sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-5">

        {/* Coluna principal */}
        <div className="space-y-4 min-w-0">

          {view === 'concorrentes' ? (
            loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[1,2,3,4,5,6].map(i => <div key={i} className="h-40 rounded-card bg-surface-2 animate-pulse" />)}
              </div>
            ) : (
              <ConcorrentesGrid
                concorrentes={concorrentes}
                onConcorrenteClick={(c) => setConcModal({ open: true, concorrente: c })}
              />
            )
          ) : view === 'pessoas' ? (
            loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[1,2,3,4,5,6].map(i => <div key={i} className="h-32 rounded-card bg-surface-2 animate-pulse" />)}
              </div>
            ) : (
              <PessoasGrid
                pessoas={pessoas}
                eventos={eventos}
                setoresMap={setoresMap}
                onPessoaClick={(p) => setPessoaModal({ open: true, pessoa: p })}
              />
            )
          ) : (
          <>
          {/* Barra de filtros */}
          <div className="card p-3 space-y-3">
            {/* Busca + período */}
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-2 bg-surface-2 rounded-pill px-3 py-1.5 border border-border flex-1 min-w-[200px]">
                <IconSearch width={13} height={13} />
                <input
                  placeholder="Buscar título, descrição, cliente, tag…"
                  className="bg-transparent outline-none text-[13px] placeholder:text-gray w-full"
                  value={busca}
                  onChange={e => setBusca(e.target.value)}
                />
              </div>
              <div className="flex gap-1">
                {PERIODOS.map(p => (
                  <button
                    key={p.id}
                    onClick={() => setPeriodo(p.id)}
                    className={[
                      'text-[11px] px-2.5 py-1.5 rounded-pill border transition-colors',
                      periodo === p.id
                        ? 'bg-blue text-white border-blue'
                        : 'bg-surface-2 text-gray border-border hover:text-white',
                    ].join(' ')}
                  >{p.label}</button>
                ))}
              </div>
            </div>

            {/* Categorias + tipos */}
            <div className="space-y-2">
              {/* Categorias */}
              <div className="flex gap-1.5 flex-wrap">
                <button
                  onClick={() => { setCategoria(null); setFiltroTipos(new Set()) }}
                  className={[
                    'text-[11px] px-3 py-1.5 rounded-full border font-semibold',
                    !categoriaAtiva ? 'bg-blue text-surface border-blue' : 'bg-surface-2 text-gray border-border hover:text-white',
                  ].join(' ')}
                >Todos</button>
                {Object.entries(CATEGORIAS).map(([cat, info]) => (
                  <button
                    key={cat}
                    onClick={() => { setCategoria(categoriaAtiva === cat ? null : cat); setFiltroTipos(new Set()) }}
                    className={[
                      'text-[11px] px-3 py-1.5 rounded-full border transition-all font-semibold',
                      categoriaAtiva === cat ? 'border-transparent' : 'bg-surface-2 text-gray border-border hover:text-white',
                    ].join(' ')}
                    style={categoriaAtiva === cat ? { background: `${info.cor}15`, color: info.cor, borderColor: `${info.cor}30` } : {}}
                  >
                    {info.emoji} {info.label}
                  </button>
                ))}
              </div>

              {/* Tipos da categoria ativa (chips com contagem) */}
              {categoriaAtiva && (
                <div className="flex gap-1.5 flex-wrap pt-1 pl-3 border-l-2" style={{ borderColor: CATEGORIAS[categoriaAtiva].cor + '55' }}>
                  {tiposPorCategoria(categoriaAtiva).map(t => {
                    const count = contadoresPorTipo.get(t.key) ?? 0
                    const active = filtroTipos.has(t.key)
                    return (
                      <button
                        key={t.key}
                        onClick={() => toggleTipo(t.key)}
                        disabled={count === 0}
                        className={[
                          'text-[11px] px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 transition-all',
                          active ? 'shadow-sm' : 'bg-surface text-gray border-border hover:text-white',
                          count === 0 ? 'opacity-40 cursor-not-allowed' : '',
                        ].join(' ')}
                        style={active ? { background: `${t.cor}15`, color: t.cor, borderColor: `${t.cor}40` } : {}}
                      >
                        {t.emoji} {t.label}
                        <span className={['text-[9px] font-bold px-1 py-0 rounded',
                          active ? 'bg-white/40' : 'bg-surface-2'
                        ].join(' ')}>{count}</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Botão limpar filtros */}
            {filtrosAtivos && (
              <div className="flex justify-between items-center pt-2 border-t border-border">
                <div className="text-[11px] text-gray">
                  {eventosFiltrados.length} de {eventos.length} eventos
                </div>
                <button onClick={limparFiltros} className="text-[11px] text-red hover:underline">
                  Limpar filtros
                </button>
              </div>
            )}
          </div>

          {/* Timeline */}
          {loading ? (
            <div className="space-y-2">
              {[1,2,3,4].map(i => (
                <div key={i} className="h-24 rounded-card bg-surface-2 animate-pulse" />
              ))}
            </div>
          ) : (
            <TimelineUnificada
              eventos={eventosFiltrados}
              pessoasMap={pessoasMap}
              setoresMap={setoresMap}
              onEventoClick={(ev) => setModal({ open: true, evento: ev })}
            />
          )}
          </>
          )}
        </div>

        {/* Sidebar direita */}
        <aside className="space-y-3">
          <SidebarFacetas
            eventos={eventos}
            pessoas={pessoas}
            setores={setores}
            filtroPessoa={filtroPessoa}
            filtroSetor={filtroSetor}
            filtroTag={filtroTag}
            onFiltroPessoa={setFiltroPessoa}
            onFiltroSetor={setFiltroSetor}
            onFiltroTag={setFiltroTag}
          />
        </aside>
      </div>

      {/* Modais */}
      <EventoModal
        open={modal.open}
        evento={modal.evento}
        setores={setores}
        pessoas={pessoas}
        concorrentes={concorrentes}
        onClose={() => setModal({ open: false, evento: null })}
        onSaved={load}
      />

      <ConcorrenteModal
        open={concModal.open}
        concorrente={concModal.concorrente}
        onClose={() => setConcModal({ open: false, concorrente: null })}
        onSaved={load}
      />

      <PessoaModal
        open={pessoaModal.open}
        pessoa={pessoaModal.pessoa}
        setores={setores}
        eventos={eventos}
        onClose={() => setPessoaModal({ open: false, pessoa: null })}
        onSaved={load}
      />

      {/* Assistente de IA — chat flutuante sobre o banco de memória */}
      <MemoriaAI />
    </div>
  )
}
