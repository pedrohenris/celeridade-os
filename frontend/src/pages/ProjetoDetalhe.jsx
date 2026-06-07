import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { fmtDataCurta as fmtData } from '../lib/formatters'
import KanbanBoard from '../components/KanbanBoard.jsx'
import TaskDrawer from '../components/TaskDrawer.jsx'
import SprintModal from '../components/SprintModal.jsx'
import ProjetoModal from '../components/ProjetoModal.jsx'
import EquipeProjeto from '../components/EquipeProjeto.jsx'
import { IconPlus } from '../components/Icons.jsx'

// Lazy load das abas pesadas (Financeiro / Miro Board)
const OrcamentoView         = lazy(() => import('../components/financeiroProjeto/OrcamentoView.jsx'))
const CotacoesComparador    = lazy(() => import('../components/financeiroProjeto/CotacoesComparador.jsx'))
const CronogramaPagamentos  = lazy(() => import('../components/financeiroProjeto/CronogramaPagamentos.jsx'))
const MiroBoardCanvas       = lazy(() => import('../components/miroBoard/MiroBoardCanvas.jsx'))
const RoadmapTimeline       = lazy(() => import('../components/roadmap/RoadmapTimeline.jsx'))

const statusBadge = {
  ativo: 'bg-green/15 text-green',
  pausado: 'bg-yellow/15 text-yellow',
  concluido: 'bg-blue/15 text-blue-light',
  cancelado: 'bg-red/15 text-red',
}

const sprintStatusLabel = {
  planejada: 'Planejada',
  em_andamento: 'Em andamento',
  concluida: 'Concluída',
}

const sprintStatusBadge = {
  planejada: 'bg-white/10 text-gray',
  em_andamento: 'bg-blue/15 text-blue-light',
  concluida: 'bg-green/15 text-green',
}

const ABAS = [
  { key: 'visao',      label: 'Visão geral', emoji: '📋' },
  { key: 'tasks',      label: 'Tarefas',     emoji: '✅' },
  { key: 'financeiro', label: 'Financeiro',  emoji: '💰' },
  { key: 'cotacoes',   label: 'Cotações',    emoji: '📊' },
  { key: 'pagamentos', label: 'Pagamentos',  emoji: '📅' },
  { key: 'roadmap',    label: 'Roadmap',     emoji: '🗺️' },
  { key: 'equipe',     label: 'Equipe',      emoji: '👥' },
  { key: 'miro',       label: 'Celeridade Board',  emoji: '🎨' },
]

function TabLoader() {
  return <div className="card p-10 text-center text-gray text-sm">Carregando…</div>
}

export default function ProjetoDetalhe() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isAdmin } = useAuth()

  const [projeto, setProjeto] = useState(null)
  const [sprints, setSprints] = useState([])
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [aba, setAba] = useState('visao')

  const [sprintAtiva, setSprintAtiva] = useState('todas')

  // Modais
  const [taskModal, setTaskModal] = useState({ open: false, task: null, initialStatus: null })
  const [sprintModal, setSprintModal] = useState({ open: false, sprint: null })
  const [projetoModal, setProjetoModal] = useState(false)

  useEffect(() => {
    loadTudo()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function loadTudo() {
    setLoading(true)
    setError('')
    try {
      const [projQ, sprintsQ, tasksQ] = await Promise.all([
        supabase.from('projetos').select('*').eq('id', id).single(),
        supabase.from('sprints').select('*').eq('projeto_id', id).order('data_inicio', { ascending: true }),
        supabase.from('tasks').select('*').eq('projeto_id', id).order('created_at', { ascending: false }),
      ])
      if (projQ.error) throw projQ.error
      if (sprintsQ.error) throw sprintsQ.error
      if (tasksQ.error) throw tasksQ.error

      setProjeto(projQ.data)
      setSprints(sprintsQ.data ?? [])
      setTasks(tasksQ.data ?? [])
    } catch (e) {
      console.error(e)
      setError(e.message || 'Erro ao carregar projeto.')
    } finally {
      setLoading(false)
    }
  }

  const tasksFiltradas = useMemo(() => {
    if (sprintAtiva === 'todas') return tasks
    if (sprintAtiva === 'sem_sprint') return tasks.filter((t) => !t.sprint_id)
    return tasks.filter((t) => t.sprint_id === sprintAtiva)
  }, [tasks, sprintAtiva])

  async function handleMoveTask(task, novoStatus) {
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: novoStatus } : t)))
    const { error } = await supabase.from('tasks').update({ status: novoStatus }).eq('id', task.id)
    if (error) { console.error(error); loadTudo() }
  }

  function handleTaskSaved(task) {
    if (task._deleted) {
      setTasks((prev) => prev.filter((t) => t.id !== task.id))
      return
    }
    setTasks((prev) => {
      const exists = prev.find((t) => t.id === task.id)
      return exists ? prev.map((t) => (t.id === task.id ? task : t)) : [task, ...prev]
    })
  }

  function handleSprintSaved(sprint) {
    setSprints((prev) => {
      const exists = prev.find((s) => s.id === sprint.id)
      return exists ? prev.map((s) => (s.id === sprint.id ? sprint : s)) : [...prev, sprint]
    })
  }

  // Arquivar / desarquivar projeto (ITEM-15) — admin
  async function toggleArquivar() {
    const novo = !projeto.arquivado
    const { error } = await supabase.from('projetos').update({ arquivado: novo }).eq('id', id)
    if (error) { alert(`Falha: ${error.message}`); return }
    setProjeto((p) => ({ ...p, arquivado: novo }))
  }

  // Excluir projeto (ITEM-14) — admin
  async function excluirProjeto() {
    if (!confirm(`Excluir o projeto "${projeto.nome}"? Tarefas e sprints também serão removidos. Esta ação é irreversível.`)) return
    await supabase.from('tasks').delete().eq('projeto_id', id)
    await supabase.from('sprints').delete().eq('projeto_id', id)
    const { error } = await supabase.from('projetos').delete().eq('id', id)
    if (error) { alert(`Falha ao excluir: ${error.message}`); return }
    navigate('/projetos')
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 rounded bg-surface-2 animate-pulse" />
        <div className="h-40 card animate-pulse" />
      </div>
    )
  }

  if (error || !projeto) {
    return (
      <div className="card p-10 text-center">
        <h3 className="font-display font-bold text-lg">Projeto não encontrado</h3>
        <p className="text-sm text-gray mt-1">{error}</p>
        <Link to="/projetos" className="btn-secondary mt-4 inline-flex">Voltar para lista</Link>
      </div>
    )
  }

  const totalTasks = tasks.length
  const concluidas = tasks.filter((t) => t.status === 'concluido').length
  const progressoPct = totalTasks ? Math.round((concluidas / totalTasks) * 100) : 0

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link to="/projetos" className="text-[11px] text-gray hover:text-white uppercase tracking-widest">
          ← Projetos
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3 mt-2">
          <div className="min-w-0">
            <div className="label-uppercase">{projeto.cliente || 'Sem cliente'}</div>
            <h2 className="font-display font-bold text-2xl mt-1">{projeto.nome}</h2>
            <div className="flex items-center gap-4 mt-2 text-[12px] text-gray flex-wrap">
              <span className={`badge ${statusBadge[projeto.status] ?? 'bg-white/10'}`}>{projeto.status}</span>
              <span><span className="label-uppercase mr-1">Início</span>{fmtData(projeto.data_inicio)}</span>
              <span><span className="label-uppercase mr-1">Fim</span>{fmtData(projeto.data_fim)}</span>
              <span><span className="label-uppercase mr-1">Progresso</span><span className="text-white font-bold">{progressoPct}%</span></span>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            {projeto.arquivado && <span className="badge bg-gray/15 text-gray self-center">🗄️ Arquivado</span>}
            <button className="btn-secondary" onClick={() => setProjetoModal(true)}>Editar projeto</button>
            {isAdmin && (
              <>
                <button className="btn-secondary" onClick={toggleArquivar}>
                  {projeto.arquivado ? 'Desarquivar' : '🗄️ Arquivar'}
                </button>
                <button className="btn-secondary text-red border-red/40 hover:bg-red/10" onClick={excluirProjeto}>
                  Excluir
                </button>
              </>
            )}
            <button
              className="btn-primary"
              onClick={() => setTaskModal({ open: true, task: null, initialStatus: 'backlog' })}
            >
              <IconPlus width={14} height={14} /> Nova task
            </button>
          </div>
        </div>
      </div>

      {/* Tab nav */}
      <div className="flex gap-1.5 p-1.5 rounded-card bg-surface-2 border border-border overflow-x-auto">
        {ABAS.map((a) => (
          <button
            key={a.key}
            onClick={() => setAba(a.key)}
            className={[
              'px-4 py-2 rounded-input text-[13px] font-semibold transition-all whitespace-nowrap',
              aba === a.key
                ? 'bg-surface text-blue shadow-card'
                : 'text-gray hover:text-white',
            ].join(' ')}
          >
            <span className="mr-1.5">{a.emoji}</span>
            {a.label}
          </button>
        ))}
      </div>

      {/* Conteúdo por aba */}
      {aba === 'visao' && (
        <VisaoGeral
          projeto={projeto}
          tasks={tasks}
          sprints={sprints}
          progressoPct={progressoPct}
          concluidas={concluidas}
        />
      )}

      {aba === 'tasks' && (
        <TasksTab
          tasks={tasks}
          tasksFiltradas={tasksFiltradas}
          sprints={sprints}
          sprintAtiva={sprintAtiva}
          setSprintAtiva={setSprintAtiva}
          setTaskModal={setTaskModal}
          setSprintModal={setSprintModal}
          handleMoveTask={handleMoveTask}
        />
      )}

      {aba === 'financeiro' && (
        <Suspense fallback={<TabLoader />}>
          <OrcamentoView projetoId={id} />
        </Suspense>
      )}

      {aba === 'cotacoes' && (
        <Suspense fallback={<TabLoader />}>
          <CotacoesComparador projetoId={id} />
        </Suspense>
      )}

      {aba === 'pagamentos' && (
        <Suspense fallback={<TabLoader />}>
          <CronogramaPagamentos projetoId={id} />
        </Suspense>
      )}

      {aba === 'roadmap' && (
        <Suspense fallback={<TabLoader />}>
          <RoadmapTimeline projetoId={id} projetoNome={projeto.nome} projetoCliente={projeto.cliente} />
        </Suspense>
      )}

      {aba === 'equipe' && (
        <EquipeProjeto projetoId={id} />
      )}

      {aba === 'miro' && (
        <Suspense fallback={<TabLoader />}>
          <MiroBoardCanvas projetoId={id} />
        </Suspense>
      )}

      {/* Modais */}
      <TaskDrawer
        open={taskModal.open}
        task={taskModal.task}
        initialStatus={taskModal.initialStatus}
        onClose={() => setTaskModal({ open: false, task: null, initialStatus: null })}
        onSaved={handleTaskSaved}
        projetoId={id}
        sprints={sprints}
      />
      <SprintModal
        open={sprintModal.open}
        sprint={sprintModal.sprint}
        projetoId={id}
        onClose={() => setSprintModal({ open: false, sprint: null })}
        onSaved={handleSprintSaved}
      />
      <ProjetoModal
        open={projetoModal}
        projeto={projeto}
        onClose={() => setProjetoModal(false)}
        onSaved={(p) => setProjeto(p)}
      />
    </div>
  )
}

function VisaoGeral({ projeto, tasks, sprints, progressoPct, concluidas }) {
  return (
    <div className="space-y-6">
      <div className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="label-uppercase">Progresso geral</div>
          <div className="text-[12px] text-gray">
            {concluidas} de {tasks.length} tasks · <span className="text-white">{progressoPct}%</span>
          </div>
        </div>
        <div className="h-2 rounded-pill bg-surface-2 overflow-hidden">
          <div className="h-full bg-blue transition-all" style={{ width: `${progressoPct}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Mini label="Tasks totais"  valor={tasks.length}                              cor="text-blue" />
        <Mini label="Concluídas"    valor={concluidas}                                cor="text-green" />
        <Mini label="Em andamento"  valor={tasks.filter((t) => t.status === 'em_andamento').length} cor="text-yellow" />
        <Mini label="Sprints"       valor={sprints.length}                            cor="text-purple" />
      </div>

      {projeto.descricao && (
        <div className="card p-5">
          <div className="label-uppercase mb-2">Descrição</div>
          <p className="text-sm text-white whitespace-pre-wrap">{projeto.descricao}</p>
        </div>
      )}
    </div>
  )
}

function Mini({ label, valor, cor }) {
  return (
    <div className="card p-3">
      <div className="label-uppercase">{label}</div>
      <div className={`font-display font-bold text-2xl mt-1 ${cor}`}>{valor}</div>
    </div>
  )
}

function TasksTab({ tasks, tasksFiltradas, sprints, sprintAtiva, setSprintAtiva, setTaskModal, setSprintModal, handleMoveTask }) {
  return (
    <div className="space-y-6">
      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display font-bold text-base">Sprints</h3>
          <button
            className="btn-secondary text-xs"
            onClick={() => setSprintModal({ open: true, sprint: null })}
          >
            <IconPlus width={14} height={14} /> Nova sprint
          </button>
        </div>

        {sprints.length === 0 ? (
          <div className="card p-6 text-center text-sm text-gray">
            Nenhuma sprint. Crie uma para organizar as tasks.
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            <SprintPill label="Todas" count={tasks.length} active={sprintAtiva === 'todas'} onClick={() => setSprintAtiva('todas')} />
            {sprints.map((s) => {
              const count = tasks.filter((t) => t.sprint_id === s.id).length
              return (
                <button
                  key={s.id}
                  onClick={() => setSprintAtiva(s.id)}
                  className={['card p-3 text-left transition-colors',
                    sprintAtiva === s.id ? 'border-blue/60' : 'hover:border-blue/40'].join(' ')}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display font-bold text-[13px] truncate">{s.nome}</div>
                    <span className={`badge ${sprintStatusBadge[s.status]}`}>{sprintStatusLabel[s.status]}</span>
                  </div>
                  <div className="text-[11px] text-gray mt-2">{fmtData(s.data_inicio)} → {fmtData(s.data_fim)}</div>
                  <div className="text-[11px] text-gray mt-2 flex items-center justify-between">
                    <span>{count} tasks</span>
                    <span
                      className="hover:text-white"
                      onClick={(e) => { e.stopPropagation(); e.preventDefault(); setSprintModal({ open: true, sprint: s }) }}
                    >editar</span>
                  </div>
                </button>
              )
            })}
            <SprintPill
              label="Sem sprint"
              count={tasks.filter((t) => !t.sprint_id).length}
              active={sprintAtiva === 'sem_sprint'}
              onClick={() => setSprintAtiva('sem_sprint')}
              muted
            />
          </div>
        )}
      </section>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display font-bold text-base">Quadro de tasks</h3>
          <div className="text-[11px] text-gray">Arraste os cards para mudar o status</div>
        </div>
        <KanbanBoard
          tasks={tasksFiltradas}
          onTaskClick={(t) => setTaskModal({ open: true, task: t, initialStatus: null })}
          onTaskMove={handleMoveTask}
          onAddTask={(status) => setTaskModal({ open: true, task: null, initialStatus: status })}
        />
      </section>
    </div>
  )
}

function SprintPill({ label, count, active, onClick, muted }) {
  return (
    <button
      onClick={onClick}
      className={['card p-3 text-left transition-colors',
        active ? 'border-blue/60' : 'hover:border-blue/40',
        muted ? 'opacity-80' : ''].join(' ')}
    >
      <div className="font-display font-bold text-[13px]">{label}</div>
      <div className="text-[11px] text-gray mt-2">{count} tasks</div>
    </button>
  )
}
