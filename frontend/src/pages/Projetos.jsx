/**
 * Projetos.jsx
 * Serve DUAS abas com a mesma página: Projetos (iniciativa interna) e
 * Serviços (entrega para cliente, Growth Tech). A diferença é só a coluna
 * `categoria` da tabela `projetos` — tarefas, board, membros e página valem
 * igual nas duas, e melhoria feita aqui chega nas duas sem cópia de código.
 *
 * Página com 3 views:
 *  - Cards (grid atual)
 *  - Kanban (projetos em colunas por status, drag-and-drop)
 *  - Scrum Unificado (todas as tasks de todos os projetos num board Kanban)
 */

import { useEffect, useState, useMemo } from 'react'
import { useFiltroLembrado } from '../hooks/useFiltroLembrado.js'
import { Link } from 'react-router-dom'
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import PageTour from '../components/PageTour.jsx'

const PROJ_TOUR = [
  { el: '[data-tour-el="proj-views"]', title: 'Cards, lista ou kanban', desc: 'Veja os projetos do jeito que preferir.' },
  { el: '[data-tour-el="proj-novo"]', title: 'Novo projeto', desc: 'Crie um projeto e comece a planejar sprints, roadmap e tasks.' },
]
import { fmtDataCurta as fmtData } from '../lib/formatters'
import { IconPlus, IconProjects } from '../components/Icons.jsx'
import KanbanScroller from '../components/KanbanScroller.jsx'
import { IcGrid, IcColumns, IcList, IcArchive, IcWarning } from '../components/ui/UiIcons.jsx'
import ProjetoModal from '../components/ProjetoModal.jsx'
import { STATUS_TAREFA, agruparPorStatus, statusInfo } from '../lib/statusTarefa.js'
import { hojeISO } from '../lib/datas'

// Tudo que muda entre as duas abas mora aqui. O resto da página é idêntico.
export const CATEGORIAS = {
  projeto: {
    base: '/projetos', titulo: 'Projetos', singular: 'projeto', artigo: 'o',
    descricao: 'Implantações ativas — acompanhe progresso e tasks.',
    chaveFiltro: 'proj_filtro', chaveView: 'proj_view',
  },
  servico: {
    base: '/servicos', titulo: 'Serviços', singular: 'serviço', artigo: 'o',
    descricao: 'Growth Techs e serviços de cliente — acompanhe entrega e tasks.',
    chaveFiltro: 'serv_filtro', chaveView: 'serv_view',
  },
}

const STATUS_CONFIG = {
  ativo:     { label: 'Ativo',     cor: '#10B981' },
  pausado:   { label: 'Pausado',   cor: '#E6B800' },
  concluido: { label: 'Concluído', cor: '#2222FF' },
  cancelado: { label: 'Cancelado', cor: '#EF4444' },
}
const Dot = ({ cor, size = 8 }) => (
  <span className="rounded-full inline-block shrink-0" style={{ width: size, height: size, background: cor }} />
)

const VIEWS = [
  { key: 'cards',  label: 'Cards',           Icon: IcGrid,    desc: 'Grade de projetos' },
  { key: 'kanban', label: 'Kanban',          Icon: IcColumns, desc: 'Por status' },
  { key: 'scrum',  label: 'Scrum Unificado', Icon: IcList,    desc: 'Todas as tasks' },
]

// ─── View Cards ────────────────────────────────────────────────────────────────
function ProjetoCard({ p, contagens, base }) {
  const c   = contagens[p.id] ?? { total: 0, abertas: 0, atrasadas: 0 }
  const cfg = STATUS_CONFIG[p.status] ?? STATUS_CONFIG.ativo
  const pct = c.total ? Math.round(((c.total - c.abertas) / c.total) * 100) : 0

  return (
    <Link to={`${base}/${p.id}`} className="pasta" style={{ '--cor-pasta': cfg.cor }}>
      {/* Cliente primeiro: é por ele que se procura um projeto. */}
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[#7A88A6] truncate">
          {p.cliente || 'Interno'}
        </span>
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold shrink-0" style={{ color: cfg.cor }}>
          <Dot cor={cfg.cor} size={6} />{cfg.label}
        </span>
      </div>

      <h3 className="font-display font-bold text-[16px] leading-snug text-[#12203A] truncate">{p.nome}</h3>

      {/* Uma linha resume o volume, como o "233 notes" da referência. */}
      <p className="text-[12.5px] text-[#6B7896] mt-1">
        {c.total === 0
          ? 'sem tarefas'
          : `${c.total} tarefa${c.total === 1 ? '' : 's'} · ${c.abertas} aberta${c.abertas === 1 ? '' : 's'}`}
        {c.atrasadas > 0 && <span className="text-red font-medium"> · {c.atrasadas} atrasada{c.atrasadas === 1 ? '' : 's'}</span>}
      </p>

      {c.total > 0 && (
        <div className="mt-3">
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: '#DDE5F2' }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: cfg.cor }} />
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#8593AF] mt-1.5">
            <span>{pct}% concluído</span>
            <span>{fmtData(p.data_fim) || '—'}</span>
          </div>
        </div>
      )}

      <span className="pasta-status" />
    </Link>
  )
}

// ─── View Kanban de Projetos ─────────────────────────────────────────────────
function KanbanProjetos({ projetos, contagens, onMover, onAbrir }) {
  const colunas = ['ativo', 'pausado', 'concluido', 'cancelado']

  function handleDragEnd(result) {
    if (!result.destination) return
    const novoStatus = result.destination.droppableId
    const proj = projetos.find(p => p.id === result.draggableId)
    if (!proj || proj.status === novoStatus) return
    onMover?.(proj, novoStatus)
  }

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <KanbanScroller className="pb-2">
        <div className="flex gap-4 min-w-max">
          {colunas.map(status => {
            const cfg   = STATUS_CONFIG[status]
            const items = projetos.filter(p => p.status === status)
            return (
              <div key={status} className="w-[280px] shrink-0 flex flex-col">
                <div className="card rounded-b-none border-b-0 flex items-center justify-between px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Dot cor={cfg.cor} />
                    <span className="font-display font-bold text-[13px]" style={{ color: cfg.cor }}>
                      {cfg.label}
                    </span>
                    <span className="text-[11px] text-gray">({items.length})</span>
                  </div>
                </div>
                <Droppable droppableId={status}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={[
                        'card rounded-t-none flex-1 p-2 space-y-2 min-h-[300px] transition-colors',
                        snapshot.isDraggingOver ? 'glass-azul' : '',
                      ].join(' ')}
                    >
                      {items.length === 0 && !snapshot.isDraggingOver && (
                        <div className="text-center text-[11px] text-gray py-8">Arraste aqui</div>
                      )}
                      {items.map((p, index) => {
                        const c   = contagens[p.id] ?? { total: 0, abertas: 0 }
                        const pct = c.total ? Math.round(((c.total - c.abertas) / c.total) * 100) : 0
                        return (
                          <Draggable key={p.id} draggableId={p.id} index={index}>
                            {(prov, snap) => (
                              <div
                                ref={prov.innerRef}
                                {...prov.draggableProps}
                                {...prov.dragHandleProps}
                                className={[
                                  'lead-glass rounded-lg p-3 cursor-pointer select-none',
                                  snap.isDragging ? 'shadow-xl' : '',
                                ].join(' ')}
                                onClick={() => onAbrir?.(p)}
                              >
                                <div className="text-[11px] text-gray mb-0.5">{p.cliente}</div>
                                <div className="text-[13px] font-bold text-white leading-snug">{p.nome}</div>
                                {c.total > 0 && (
                                  <div className="mt-2">
                                    <div className="flex justify-between text-[10px] text-gray mb-1">
                                      <span>{pct}%</span>
                                      <span>{c.total - c.abertas}/{c.total}</span>
                                    </div>
                                    <div className="h-1 rounded-full" style={{ background: '#F4F6FA' }}>
                                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: cfg.cor }} />
                                    </div>
                                  </div>
                                )}
                                {/* Mover (funciona no mobile, onde o drag não pega) — ITEM-07 */}
                                <select
                                  value={status}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => { e.stopPropagation(); if (e.target.value !== status) onMover?.(p, e.target.value) }}
                                  className="mt-2 w-full text-[11px] rounded-md border px-2 py-1.5 text-gray cursor-pointer" style={{ background: '#E3E9F3', borderColor: '#E3E9F3' }}
                                  title="Mover para outra coluna"
                                >
                                  {colunas.map(s => (
                                    <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
                                  ))}
                                </select>
                              </div>
                            )}
                          </Draggable>
                        )
                      })}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            )
          })}
        </div>
      </KanbanScroller>
    </DragDropContext>
  )
}

// ─── View Scrum Unificado ────────────────────────────────────────────────────
function ScrumUnificado({ tasks, projetos, profiles, base }) {
  const [filtroProj, setFiltroProj] = useState(null)
  const [busca, setBusca] = useState('')

  const projetosMap = useMemo(() => new Map(projetos.map(p => [p.id, p])), [projetos])
  const profilesMap = useMemo(() => new Map(profiles.map(p => [p.id, p.nome ?? p.email])), [profiles])

  const tasksFiltradas = useMemo(() => {
    let list = tasks.filter(t => t.projeto_id)
    if (filtroProj) list = list.filter(t => t.projeto_id === filtroProj)
    if (busca.trim()) {
      const q = busca.toLowerCase()
      list = list.filter(t => t.titulo?.toLowerCase().includes(q))
    }
    return list
  }, [tasks, filtroProj, busca])

  const colunas = STATUS_TAREFA.map((s) => s.key)
  const hoje    = hojeISO()

  const porStatus = useMemo(() => agruparPorStatus(tasksFiltradas), [tasksFiltradas])

  return (
    <div className="space-y-4">
      {/* Filtros */}
      <div className="card p-3 flex items-center gap-3 flex-wrap">
        <input
          placeholder="Buscar task…"
          className="input flex-1 min-w-[200px] text-[13px]"
          value={busca}
          onChange={e => setBusca(e.target.value)}
        />
        <div className="flex gap-1.5 flex-wrap">
          <button
            onClick={() => setFiltroProj(null)}
            className={[
              'text-[11px] px-3 py-1.5 rounded-full font-semibold',
              !filtroProj ? 'bg-blue text-white' : 'glass-chip text-gray hover:text-white',
            ].join(' ')}
          >
            Todos ({tasks.filter(t => t.projeto_id).length})
          </button>
          {projetos.filter(p => p.status === 'ativo').map(p => (
            <button
              key={p.id}
              onClick={() => setFiltroProj(filtroProj === p.id ? null : p.id)}
              className={[
                'text-[11px] px-3 py-1.5 rounded-full border font-semibold transition-all truncate max-w-[160px]',
                filtroProj === p.id ? 'bg-blue text-white' : 'glass-chip text-gray hover:text-white',
              ].join(' ')}
            >
              {p.nome}
            </button>
          ))}
        </div>
      </div>

      {/* Board */}
      <KanbanScroller className="pb-2">
        <div className="flex gap-4 min-w-max">
          {colunas.map(status => {
            const cfg   = statusInfo(status)
            const items = porStatus[status] ?? []
            return (
              <div key={status} className="w-[300px] shrink-0">
                <div className="card rounded-b-none border-b-0 flex items-center gap-2 px-3 py-2">
                  <div className="w-2 h-2 rounded-full" style={{ background: cfg.cor }} />
                  <span className="font-display font-bold text-[13px]" style={{ color: cfg.cor }}>{cfg.label}</span>
                  <span className="text-[11px] text-gray">({items.length})</span>
                </div>
                <div className="card rounded-t-none p-2 space-y-2 min-h-[300px]">
                  {items.length === 0 && (
                    <div className="text-center text-[11px] text-gray py-8">Sem tasks</div>
                  )}
                  {items.map(t => {
                    const proj   = projetosMap.get(t.projeto_id)
                    const resp   = profilesMap.get(t.responsavel)
                    const atras  = t.data_vencimento && t.data_vencimento < hoje && t.status !== 'concluido'
                    return (
                      <Link
                        key={t.id}
                        to={`${base}/${t.projeto_id}`}
                        className="lead-glass block rounded-lg p-2.5 transition-all"
                      >
                        {proj && (
                          <div className="text-[10px] text-gray mb-1 flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ background: STATUS_CONFIG[proj.status]?.cor }} />
                            {proj.nome}
                          </div>
                        )}
                        <div className="text-[13px] font-semibold text-white leading-snug">{t.titulo}</div>
                        <div className="flex items-center justify-between mt-2 text-[10px] text-gray">
                          <span className={atras ? 'text-red font-bold' : ''}>
                            {t.data_vencimento ? new Date(`${t.data_vencimento}T00:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) : '—'}
                            {atras && <IcWarning width={11} height={11} className="inline-block ml-1 align-text-bottom" />}
                          </span>
                          {resp && <span>{resp.split(' ')[0]}</span>}
                        </div>
                      </Link>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </KanbanScroller>
    </div>
  )
}

// ─── Página principal ────────────────────────────────────────────────────────
export default function Projetos({ categoria = 'projeto' }) {
  const cat = CATEGORIAS[categoria] ?? CATEGORIAS.projeto
  const [projetos, setProjetos]   = useState([])
  const [contagens, setContagens] = useState({})
  const [tasks, setTasks]         = useState([])
  const [profiles, setProfiles]   = useState([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState('')
  const [filtro, setFiltro]       = useFiltroLembrado(cat.chaveFiltro, 'todos')
  const [view, setView]           = useFiltroLembrado(cat.chaveView, 'cards') // 'cards' | 'kanban' | 'scrum'
  const [modalOpen, setModalOpen] = useState(false)
  const { role, isSuperAdmin } = useAuth()
  const podeCriar = ['admin', 'socio', 'diretora_comercial'].includes(role) || isSuperAdmin

  useEffect(() => { loadTudo() }, [categoria])

  async function loadTudo() {
    setLoading(true)
    setError('')
    try {
      const [projs, tasksRes, profs] = await Promise.all([
        supabase.from('projetos').select('*').eq('categoria', categoria).order('created_at', { ascending: false }),
        supabase.from('tasks').select('*'),
        supabase.from('profiles').select('id, nome, email'),
      ])
      if (projs.error) throw projs.error

      const hoje = hojeISO()
      const agg  = {}
      const idsDaAba = new Set((projs.data ?? []).map(p => p.id))
      const tarefasDaAba = (tasksRes.data ?? []).filter(t => t.projeto_id && idsDaAba.has(t.projeto_id))
      for (const t of tarefasDaAba) {
        if (!t.projeto_id) continue
        const a = (agg[t.projeto_id] ??= { total: 0, abertas: 0, atrasadas: 0 })
        a.total++
        if (t.status !== 'concluido') {
          a.abertas++
          if (t.data_vencimento && t.data_vencimento < hoje) a.atrasadas++
        }
      }

      setProjetos(projs.data ?? [])
      setContagens(agg)
      setTasks(tarefasDaAba)
      setProfiles(profs.data ?? [])
    } catch (e) {
      setError(`Falha ao carregar ${cat.titulo.toLowerCase()}.`)
    } finally {
      setLoading(false)
    }
  }

  async function moverStatusProjeto(proj, novoStatus) {
    setProjetos(prev => prev.map(p => p.id === proj.id ? { ...p, status: novoStatus } : p))
    await supabase.from('projetos').update({ status: novoStatus }).eq('id', proj.id)
  }

  const projetosFiltrados = useMemo(() => {
    if (filtro === 'arquivado') return projetos.filter(p => p.arquivado)
    const ativos = projetos.filter(p => !p.arquivado)
    return filtro === 'todos' ? ativos : ativos.filter(p => p.status === filtro)
  }, [projetos, filtro])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl">{cat.titulo}</h2>
          <p className="text-sm text-gray">{cat.descricao}</p>
          <div className="mt-2"><PageTour pageName={cat.titulo} steps={PROJ_TOUR} /></div>
        </div>
        <div className="flex items-center gap-2">
          {/* Toggle de view */}
          <div data-tour-el="proj-views" className="glass-chip flex items-center p-0.5">
            {VIEWS.map(v => (
              <button
                key={v.key}
                onClick={() => setView(v.key)}
                className={[
                  'px-3 py-1.5 rounded-pill text-[12px] font-semibold transition-all',
                  view === v.key ? 'bg-blue text-white shadow-sm' : 'text-gray hover:text-white',
                ].join(' ')}
                title={v.desc}
              >
                <span className="inline-flex items-center gap-1.5"><v.Icon width={13} height={13} /> {v.label}</span>
              </button>
            ))}
          </div>
          {podeCriar && (
            <button data-tour-el="proj-novo" className="btn-primary" onClick={() => setModalOpen(true)}>
              <IconPlus width={14} height={14} /> Novo {cat.singular}
            </button>
          )}
        </div>
      </div>

      {/* Filtro de status (só para cards e kanban) */}
      {view !== 'scrum' && (
        <div className="flex flex-wrap gap-2">
          {['todos', 'ativo', 'pausado', 'concluido', 'cancelado', 'arquivado'].map(s => (
            <button
              key={s}
              onClick={() => setFiltro(s)}
              className={[
                'badge capitalize transition-colors',
                filtro === s
                  ? 'text-white'
                  : 'glass-chip text-gray hover:text-white',
              ].join(' ')}
              style={filtro === s
                ? { background: STATUS_CONFIG[s]?.cor ?? '#72758A', borderColor: STATUS_CONFIG[s]?.cor ?? '#72758A' }
                : {}}
            >
              {s === 'todos' ? 'Todos'
                : s === 'arquivado' ? <span className="inline-flex items-center gap-1"><IcArchive width={11} height={11} /> Arquivados</span>
                : <span className="inline-flex items-center gap-1"><Dot cor={filtro === s ? '#fff' : STATUS_CONFIG[s]?.cor} size={7} /> {STATUS_CONFIG[s]?.label}</span>}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="card glass-vermelho text-sm text-red px-3 py-2">{error}</div>
      )}

      {/* Conteúdo */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[0, 1, 2].map(i => <div key={i} className="card h-40 animate-pulse" />)}
        </div>
      ) : view === 'cards' ? (
        projetosFiltrados.length === 0 ? (
          <div className="card p-10 text-center">
            <IconProjects width={28} height={28} />
            <h3 className="font-display font-bold text-lg mt-3">Nenhum {cat.singular}</h3>
            <p className="text-sm text-gray mt-1">{podeCriar ? `Crie o primeiro ${cat.singular} para começar.` : `Você ainda não foi adicionado a nenhum ${cat.singular}.`}</p>
            {podeCriar && (
              <button className="btn-primary mt-4" onClick={() => setModalOpen(true)}>
                <IconPlus width={14} height={14} /> Novo {cat.singular}
              </button>
            )}
          </div>
        ) : (
          // gap-y maior: a aba da pasta avança 15px para cima e encostaria na
          // fileira de baixo com o espaçamento uniforme de antes.
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-6">
            {projetosFiltrados.map(p => (
              <ProjetoCard key={p.id} p={p} contagens={contagens} base={cat.base} />
            ))}
          </div>
        )
      ) : view === 'kanban' ? (
        <KanbanProjetos
          projetos={projetosFiltrados}
          contagens={contagens}
          onMover={moverStatusProjeto}
          onAbrir={p => window.location.href = `${cat.base}/${p.id}`}
        />
      ) : (
        <ScrumUnificado tasks={tasks} projetos={projetos} profiles={profiles} base={cat.base} />
      )}

      <ProjetoModal
        categoria={categoria}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadTudo}
      />
    </div>
  )
}
