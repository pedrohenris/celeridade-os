/**
 * Projetos.jsx
 * Página de projetos com 3 views:
 *  - Cards (grid atual)
 *  - Kanban (projetos em colunas por status, drag-and-drop)
 *  - Scrum Unificado (todas as tasks de todos os projetos num board Kanban)
 */

import { useEffect, useState, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd'
import { supabase } from '../lib/supabase'
import { fmtDataCurta as fmtData } from '../lib/formatters'
import { IconPlus, IconProjects } from '../components/Icons.jsx'
import ProjetoModal from '../components/ProjetoModal.jsx'

const STATUS_CONFIG = {
  ativo:     { label: 'Ativo',     cor: '#10B981', emoji: '🟢' },
  pausado:   { label: 'Pausado',   cor: '#E6B800', emoji: '🟡' },
  concluido: { label: 'Concluído', cor: '#2222FF', emoji: '🔵' },
  cancelado: { label: 'Cancelado', cor: '#EF4444', emoji: '🔴' },
}

const STATUS_TASK = {
  pendente:     { label: 'Pendente',     cor: '#94A3B8' },
  em_andamento: { label: 'Em andamento', cor: '#2222FF' },
  bloqueado:    { label: 'Bloqueado',    cor: '#EF4444' },
  concluido:    { label: 'Concluído',    cor: '#10B981' },
}

const VIEWS = [
  { key: 'cards',  label: '⊞ Cards',          desc: 'Grade de projetos' },
  { key: 'kanban', label: '⬛ Kanban',          desc: 'Por status' },
  { key: 'scrum',  label: '📋 Scrum Unificado', desc: 'Todas as tasks' },
]

// ─── View Cards ────────────────────────────────────────────────────────────────
function ProjetoCard({ p, contagens }) {
  const c   = contagens[p.id] ?? { total: 0, abertas: 0, atrasadas: 0 }
  const cfg = STATUS_CONFIG[p.status] ?? STATUS_CONFIG.ativo
  const pct = c.total ? Math.round(((c.total - c.abertas) / c.total) * 100) : 0

  return (
    <Link
      to={`/projetos/${p.id}`}
      className="card p-5 block hover:-translate-y-0.5 hover:border-blue/40 transition-all"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="label-uppercase">{p.cliente || 'Sem cliente'}</div>
          <h3 className="font-display font-bold text-[15px] mt-1 truncate">{p.nome}</h3>
        </div>
        <span
          className="badge text-[10px]"
          style={{ background: `${cfg.cor}20`, color: cfg.cor }}
        >
          {cfg.emoji} {cfg.label}
        </span>
      </div>

      {/* Progress bar */}
      {c.total > 0 && (
        <div className="mt-3">
          <div className="flex items-center justify-between text-[10px] text-gray mb-1">
            <span>{pct}% concluído</span>
            <span>{c.total - c.abertas}/{c.total} tasks</span>
          </div>
          <div className="h-1.5 bg-border rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, background: cfg.cor }}
            />
          </div>
        </div>
      )}

      <div className="flex gap-4 text-[11px] text-gray mt-3">
        <div><div className="label-uppercase">Início</div><div className="text-white mt-0.5">{fmtData(p.data_inicio)}</div></div>
        <div><div className="label-uppercase">Fim</div><div className="text-white mt-0.5">{fmtData(p.data_fim)}</div></div>
      </div>

      <div className="mt-3 pt-3 border-t border-border flex items-center gap-4 text-[11px]">
        <div><div className="label-uppercase">Tasks</div><div className="font-display font-bold text-white">{c.total}</div></div>
        <div><div className="label-uppercase">Abertas</div><div className="font-display font-bold text-blue-light">{c.abertas}</div></div>
        <div>
          <div className="label-uppercase">Atrasadas</div>
          <div className={`font-display font-bold ${c.atrasadas > 0 ? 'text-red' : 'text-gray'}`}>{c.atrasadas}</div>
        </div>
      </div>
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
      <div className="overflow-x-auto pb-2">
        <div className="flex gap-4 min-w-max">
          {colunas.map(status => {
            const cfg   = STATUS_CONFIG[status]
            const items = projetos.filter(p => p.status === status)
            return (
              <div key={status} className="w-[280px] shrink-0 flex flex-col">
                <div className="flex items-center justify-between px-3 py-2 rounded-t-lg border border-border bg-surface">
                  <div className="flex items-center gap-2">
                    <span>{cfg.emoji}</span>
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
                        'flex-1 border border-t-0 border-border rounded-b-lg p-2 space-y-2 min-h-[300px] transition-colors',
                        snapshot.isDraggingOver ? 'bg-blue/5 border-blue/40' : 'bg-surface/50',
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
                                  'bg-surface border rounded-lg p-3 cursor-pointer select-none',
                                  snap.isDragging ? 'shadow-xl border-blue/60' : 'border-border hover:border-blue/40',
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
                                    <div className="h-1 bg-border rounded-full">
                                      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: cfg.cor }} />
                                    </div>
                                  </div>
                                )}
                                {/* Mover (funciona no mobile, onde o drag não pega) — ITEM-07 */}
                                <select
                                  value={status}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) => { e.stopPropagation(); if (e.target.value !== status) onMover?.(p, e.target.value) }}
                                  className="mt-2 w-full text-[11px] rounded-md border border-border bg-surface-2 px-2 py-1.5 text-gray cursor-pointer"
                                  title="Mover para outra coluna"
                                >
                                  {colunas.map(s => (
                                    <option key={s} value={s}>{STATUS_CONFIG[s].emoji} {STATUS_CONFIG[s].label}</option>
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
      </div>
    </DragDropContext>
  )
}

// ─── View Scrum Unificado ────────────────────────────────────────────────────
function ScrumUnificado({ tasks, projetos, profiles }) {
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

  const colunas = ['pendente', 'em_andamento', 'bloqueado', 'concluido']
  const hoje    = new Date().toISOString().slice(0, 10)

  const porStatus = useMemo(() => {
    const map = {}
    colunas.forEach(s => { map[s] = tasksFiltradas.filter(t => t.status === s) })
    return map
  }, [tasksFiltradas])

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
              'text-[11px] px-3 py-1.5 rounded-full border font-semibold',
              !filtroProj ? 'bg-blue text-surface border-blue' : 'bg-surface-2 text-gray border-border hover:text-white',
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
                filtroProj === p.id ? 'bg-blue text-surface border-blue' : 'bg-surface-2 text-gray border-border hover:text-white',
              ].join(' ')}
            >
              {p.nome}
            </button>
          ))}
        </div>
      </div>

      {/* Board */}
      <div className="overflow-x-auto pb-2">
        <div className="flex gap-4 min-w-max">
          {colunas.map(status => {
            const cfg   = STATUS_TASK[status]
            const items = porStatus[status] ?? []
            return (
              <div key={status} className="w-[300px] shrink-0">
                <div className="flex items-center gap-2 px-3 py-2 rounded-t-lg border border-border bg-surface">
                  <div className="w-2 h-2 rounded-full" style={{ background: cfg.cor }} />
                  <span className="font-display font-bold text-[13px]" style={{ color: cfg.cor }}>{cfg.label}</span>
                  <span className="text-[11px] text-gray">({items.length})</span>
                </div>
                <div className="border border-t-0 border-border rounded-b-lg p-2 space-y-2 min-h-[300px] bg-surface/50">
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
                        to={`/projetos/${t.projeto_id}`}
                        className="block bg-surface border border-border rounded-lg p-2.5 hover:border-blue/40 transition-all"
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
                            {atras && ' ⚠️'}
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
      </div>
    </div>
  )
}

// ─── Página principal ────────────────────────────────────────────────────────
export default function Projetos() {
  const [projetos, setProjetos]   = useState([])
  const [contagens, setContagens] = useState({})
  const [tasks, setTasks]         = useState([])
  const [profiles, setProfiles]   = useState([])
  const [loading, setLoading]     = useState(true)
  const [error, setError]         = useState('')
  const [filtro, setFiltro]       = useState('todos')
  const [view, setView]           = useState('cards') // 'cards' | 'kanban' | 'scrum'
  const [modalOpen, setModalOpen] = useState(false)

  useEffect(() => { loadTudo() }, [])

  async function loadTudo() {
    setLoading(true)
    setError('')
    try {
      const [projs, tasksRes, profs] = await Promise.all([
        supabase.from('projetos').select('*').order('created_at', { ascending: false }),
        supabase.from('tasks').select('*'),
        supabase.from('profiles').select('id, nome, email'),
      ])
      if (projs.error) throw projs.error

      const hoje = new Date().toISOString().slice(0, 10)
      const agg  = {}
      for (const t of tasksRes.data ?? []) {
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
      setTasks(tasksRes.data ?? [])
      setProfiles(profs.data ?? [])
    } catch (e) {
      setError('Falha ao carregar projetos.')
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
          <h2 className="font-display font-bold text-xl">Projetos</h2>
          <p className="text-sm text-gray">Implantações ativas — acompanhe progresso e tasks.</p>
        </div>
        <div className="flex items-center gap-2">
          {/* Toggle de view */}
          <div className="flex items-center bg-surface-2 rounded-lg border border-border p-0.5">
            {VIEWS.map(v => (
              <button
                key={v.key}
                onClick={() => setView(v.key)}
                className={[
                  'px-3 py-1.5 rounded-md text-[12px] font-semibold transition-all',
                  view === v.key ? 'bg-surface text-white shadow-sm' : 'text-gray hover:text-white',
                ].join(' ')}
                title={v.desc}
              >
                {v.label}
              </button>
            ))}
          </div>
          <button className="btn-primary" onClick={() => setModalOpen(true)}>
            <IconPlus width={14} height={14} /> Novo projeto
          </button>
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
                'badge capitalize transition-colors border',
                filtro === s
                  ? 'border-transparent text-white'
                  : 'bg-surface-2 text-gray border-border hover:text-white',
              ].join(' ')}
              style={filtro === s
                ? { background: STATUS_CONFIG[s]?.cor ?? '#72758A', borderColor: STATUS_CONFIG[s]?.cor ?? '#72758A' }
                : {}}
            >
              {s === 'todos' ? 'Todos' : s === 'arquivado' ? '🗄️ Arquivados' : `${STATUS_CONFIG[s]?.emoji} ${STATUS_CONFIG[s]?.label}`}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">{error}</div>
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
            <h3 className="font-display font-bold text-lg mt-3">Nenhum projeto</h3>
            <p className="text-sm text-gray mt-1">Crie o primeiro projeto para começar.</p>
            <button className="btn-primary mt-4" onClick={() => setModalOpen(true)}>
              <IconPlus width={14} height={14} /> Novo projeto
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {projetosFiltrados.map(p => (
              <ProjetoCard key={p.id} p={p} contagens={contagens} />
            ))}
          </div>
        )
      ) : view === 'kanban' ? (
        <KanbanProjetos
          projetos={projetosFiltrados}
          contagens={contagens}
          onMover={moverStatusProjeto}
          onAbrir={p => window.location.href = `/projetos/${p.id}`}
        />
      ) : (
        <ScrumUnificado tasks={tasks} projetos={projetos} profiles={profiles} />
      )}

      <ProjetoModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadTudo}
      />
    </div>
  )
}
