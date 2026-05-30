/**
 * Tarefas.jsx
 * Página unificada de tarefas — agrega tasks de projetos (Scrum),
 * follow-ups do CRM e tarefas avulsas/recorrentes em um só lugar.
 *
 * Pensado para rotinas focadas (TDAH-friendly): destaca o que importa HOJE.
 */

import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import TarefaCard from '../components/TarefaCard.jsx'
import TarefasKanban from '../components/TarefasKanban.jsx'
import TarefaModal from '../components/TarefaModal.jsx'
import {
  TIPOS_TAREFA, isHoje, isAtrasada, isEstaSemana,
} from '../lib/tarefaTipos'

const VIEWS = [
  { key: 'hoje',      label: 'Hoje',         emoji: '☀️', desc: 'O foco do dia' },
  { key: 'semana',    label: 'Esta semana',  emoji: '📅', desc: 'Próximos 7 dias' },
  { key: 'atrasadas', label: 'Atrasadas',    emoji: '⚠️', desc: 'Não pode mais esperar' },
  { key: 'todas',     label: 'Todas',        emoji: '📋', desc: 'Tudo que está em aberto' },
  { key: 'concluidas',label: 'Concluídas',   emoji: '✅', desc: 'Histórico de feitas' },
]

export default function Tarefas() {
  const { user, profile, role, isDiretora } = useAuth()
  const isPrivileged = role === 'admin' || role === 'socio' || role === 'diretora_comercial'

  const [tarefas, setTarefas]   = useState([])
  const [profiles, setProfiles] = useState([])
  const [projetos, setProjetos] = useState([])
  const [leads, setLeads]       = useState([])
  const [loading, setLoading]   = useState(true)
  const [view, setView]         = useState('hoje')
  const [filtroResp, setFiltroResp] = useState(isPrivileged ? 'minhas' : 'minhas') // 'minhas' | 'todas' | '<userId>'
  const [filtroTipo, setFiltroTipo] = useState(null)
  const [busca, setBusca]       = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [tarefaEdit, setTarefaEdit] = useState(null)
  const [visualizacao, setVisualizacao] = useState('lista') // 'lista' | 'kanban'

  async function carregar() {
    setLoading(true)
    const [t, p, pr, l] = await Promise.all([
      supabase.from('tasks').select('*').order('data_vencimento', { ascending: true, nullsFirst: false }),
      supabase.from('profiles').select('id, nome, email, avatar_url'),
      supabase.from('projetos').select('id, nome'),
      supabase.from('leads').select('id, nome, empresa'),
    ])
    setTarefas(t.data ?? [])
    setProfiles(p.data ?? [])
    setProjetos(pr.data ?? [])
    setLeads(l.data ?? [])
    setLoading(false)
  }

  useEffect(() => { carregar() }, [])

  // Maps auxiliares
  const profilesMap = useMemo(
    () => new Map(profiles.map(p => [p.id, p.nome ?? p.email])),
    [profiles]
  )
  const projetosMap = useMemo(
    () => new Map(projetos.map(p => [p.id, p.nome])),
    [projetos]
  )
  const leadsMap = useMemo(
    () => new Map(leads.map(l => [l.id, l.nome])),
    [leads]
  )

  // Filtro principal de responsável
  const tarefasDoResp = useMemo(() => {
    if (filtroResp === 'todas') return tarefas
    if (filtroResp === 'minhas') return tarefas.filter(t => t.responsavel === user?.id)
    return tarefas.filter(t => t.responsavel === filtroResp)
  }, [tarefas, filtroResp, user])

  // Filtro de tipo
  const tarefasPorTipo = useMemo(() => {
    if (!filtroTipo) return tarefasDoResp
    return tarefasDoResp.filter(t => t.tipo === filtroTipo)
  }, [tarefasDoResp, filtroTipo])

  // Filtro de busca
  const tarefasFiltradas = useMemo(() => {
    if (!busca.trim()) return tarefasPorTipo
    const q = busca.toLowerCase()
    return tarefasPorTipo.filter(t =>
      t.titulo?.toLowerCase().includes(q) ||
      t.descricao?.toLowerCase().includes(q)
    )
  }, [tarefasPorTipo, busca])

  // Filtro de view
  const tarefasVisiveis = useMemo(() => {
    switch (view) {
      case 'hoje':       return tarefasFiltradas.filter(t => isHoje(t.data_vencimento) && t.status !== 'concluido')
      case 'semana':     return tarefasFiltradas.filter(t => isEstaSemana(t.data_vencimento) && t.status !== 'concluido')
      case 'atrasadas':  return tarefasFiltradas.filter(t => isAtrasada(t.data_vencimento, t.status))
      case 'concluidas': return tarefasFiltradas.filter(t => t.status === 'concluido')
      default:           return tarefasFiltradas.filter(t => t.status !== 'concluido')
    }
  }, [tarefasFiltradas, view])

  // KPIs do topo (baseados nas tarefas do responsável atual)
  const kpis = useMemo(() => {
    const baseAbertas = tarefasDoResp.filter(t => t.status !== 'concluido')
    return {
      hoje:       baseAbertas.filter(t => isHoje(t.data_vencimento)).length,
      semana:     baseAbertas.filter(t => isEstaSemana(t.data_vencimento)).length,
      atrasadas:  baseAbertas.filter(t => isAtrasada(t.data_vencimento, t.status)).length,
      followups:  baseAbertas.filter(t => t.tipo === 'crm_followup').length,
      total:      baseAbertas.length,
    }
  }, [tarefasDoResp])

  // Counts por tipo (para os chips)
  const countsPorTipo = useMemo(() => {
    const map = new Map()
    tarefasDoResp.filter(t => t.status !== 'concluido').forEach(t => {
      map.set(t.tipo, (map.get(t.tipo) ?? 0) + 1)
    })
    return map
  }, [tarefasDoResp])

  // Agrupar tarefas visíveis por data
  const grupos = useMemo(() => {
    const map = new Map()
    tarefasVisiveis.forEach(t => {
      const chave = t.data_vencimento ?? 'sem-data'
      if (!map.has(chave)) map.set(chave, [])
      map.get(chave).push(t)
    })
    // ordenar chaves cronologicamente
    return Array.from(map.entries())
      .sort((a, b) => {
        if (a[0] === 'sem-data') return 1
        if (b[0] === 'sem-data') return -1
        return view === 'concluidas' ? b[0].localeCompare(a[0]) : a[0].localeCompare(b[0])
      })
  }, [tarefasVisiveis, view])

  // Move status (kanban DnD)
  async function moverStatus(tarefa, novoStatus) {
    setTarefas(prev => prev.map(t => t.id === tarefa.id ? { ...t, status: novoStatus } : t))
    const patch = { status: novoStatus }
    if (novoStatus === 'concluido') patch.data_conclusao = new Date().toISOString()
    else if (tarefa.status === 'concluido') patch.data_conclusao = null
    const { error } = await supabase.from('tasks').update(patch).eq('id', tarefa.id)
    if (error) carregar()
    else if (novoStatus === 'concluido' && tarefa.recorrencia && tarefa.recorrencia !== 'nenhuma') {
      setTimeout(carregar, 400)
    }
  }

  // Toggle status
  async function toggleConcluida(tarefa) {
    const novoStatus = tarefa.status === 'concluido' ? 'pendente' : 'concluido'
    const dataConclusao = novoStatus === 'concluido' ? new Date().toISOString() : null

    // Optimistic update
    setTarefas(prev => prev.map(t =>
      t.id === tarefa.id ? { ...t, status: novoStatus, data_conclusao: dataConclusao } : t
    ))

    const { error } = await supabase
      .from('tasks')
      .update({ status: novoStatus, data_conclusao: dataConclusao })
      .eq('id', tarefa.id)

    if (error) {
      // Reverte e recarrega em caso de erro
      console.error('Erro ao atualizar status', error)
      carregar()
    } else {
      // Se concluiu uma tarefa recorrente, recarrega para puxar a próxima ocorrência criada pelo trigger
      if (novoStatus === 'concluido' && tarefa.recorrencia && tarefa.recorrencia !== 'nenhuma') {
        setTimeout(carregar, 400)
      }
    }
  }

  function abrirEdit(tarefa) {
    setTarefaEdit(tarefa)
    setModalOpen(true)
  }

  function abrirNova() {
    setTarefaEdit(null)
    setModalOpen(true)
  }

  function onSaved() {
    setModalOpen(false)
    carregar()
  }

  function fmtDataGrupo(chave) {
    if (chave === 'sem-data') return 'Sem data definida'
    const d = new Date(`${chave}T00:00:00`)
    const hoje = new Date()
    hoje.setHours(0, 0, 0, 0)
    const diff = Math.round((d - hoje) / 86400000)
    if (diff === 0) return 'Hoje · ' + d.toLocaleDateString('pt-BR', { weekday: 'long' })
    if (diff === 1) return 'Amanhã · ' + d.toLocaleDateString('pt-BR', { weekday: 'long' })
    if (diff === -1) return 'Ontem'
    if (diff > 1 && diff <= 7) return d.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'short' })
    if (diff < -1) return `${Math.abs(diff)} dias atrás`
    return d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short' })
  }

  return (
    <div className="space-y-5">

      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display font-bold text-2xl text-white">Tarefas</h1>
          <p className="text-sm text-gray mt-0.5">
            Olá, {profile?.nome?.split(' ')[0] ?? 'você'}. Aqui está o que precisa da sua atenção.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Toggle Lista / Kanban */}
          <div className="flex items-center bg-surface-2 rounded-lg border border-border p-0.5">
            <button
              onClick={() => setVisualizacao('lista')}
              className={[
                'px-3 py-2 rounded-md text-[12px] font-semibold transition-all flex items-center gap-1.5',
                visualizacao === 'lista' ? 'bg-surface text-white shadow-sm' : 'text-gray hover:text-white',
              ].join(' ')}
            >
              ☰ Lista
            </button>
            <button
              onClick={() => setVisualizacao('kanban')}
              className={[
                'px-3 py-2 rounded-md text-[12px] font-semibold transition-all flex items-center gap-1.5',
                visualizacao === 'kanban' ? 'bg-surface text-white shadow-sm' : 'text-gray hover:text-white',
              ].join(' ')}
            >
              ⬛ Kanban
            </button>
          </div>
          <button onClick={abrirNova} className="btn-primary">
            + Nova tarefa
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KpiBig label="Hoje"       valor={kpis.hoje}      cor="#3B82F6" emoji="☀️" />
        <KpiBig label="Semana"     valor={kpis.semana}    cor="#8B5CF6" emoji="📅" />
        <KpiBig label="Atrasadas"  valor={kpis.atrasadas} cor="#EF4444" emoji="⚠️" alerta={kpis.atrasadas > 0} />
        <KpiBig label="Follow-ups" valor={kpis.followups} cor="#10B981" emoji="📞" />
        <KpiBig label="Total"      valor={kpis.total}     cor="#94A3B8" emoji="📋" />
      </div>

      {/* Filtros */}
      <div className="card p-3 space-y-3">
        {/* Linha 1: busca + filtro responsável (admin/sócio) */}
        <div className="flex items-center gap-2 flex-wrap">
          <input
            placeholder="Buscar tarefa…"
            className="input flex-1 min-w-[200px] text-[13px]"
            value={busca}
            onChange={e => setBusca(e.target.value)}
          />
          {isPrivileged && (
            <select
              className="input text-[13px] w-full sm:w-auto"
              value={filtroResp}
              onChange={e => setFiltroResp(e.target.value)}
            >
              <option value="minhas">👤 Minhas tarefas</option>
              <option value="todas">👥 Toda a equipe</option>
              <optgroup label="Por pessoa">
                {profiles.map(p => (
                  <option key={p.id} value={p.id}>{p.nome ?? p.email}</option>
                ))}
              </optgroup>
            </select>
          )}
        </div>

        {/* Linha 2: chips de tipo */}
        <div className="flex gap-1.5 flex-wrap">
          <button
            onClick={() => setFiltroTipo(null)}
            className={[
              'text-[11px] px-3 py-1.5 rounded-full border font-semibold transition-all',
              !filtroTipo ? 'bg-blue text-surface border-blue' : 'bg-surface-2 text-gray border-border hover:text-white',
            ].join(' ')}
          >
            Todos os tipos ({tarefasDoResp.filter(t => t.status !== 'concluido').length})
          </button>
          {Object.entries(TIPOS_TAREFA).map(([key, info]) => {
            const count = countsPorTipo.get(key) ?? 0
            const active = filtroTipo === key
            return (
              <button
                key={key}
                onClick={() => setFiltroTipo(active ? null : key)}
                disabled={count === 0}
                className={[
                  'text-[11px] px-3 py-1.5 rounded-full border font-semibold transition-all',
                  active ? 'border-transparent' : 'bg-surface-2 text-gray border-border hover:text-white',
                  count === 0 ? 'opacity-40 cursor-not-allowed' : '',
                ].join(' ')}
                style={active ? { background: `${info.cor}15`, color: info.cor, borderColor: `${info.cor}40` } : {}}
              >
                {info.emoji} {info.label} ({count})
              </button>
            )
          })}
        </div>
      </div>

      {/* Tabs de view */}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {VIEWS.map(v => {
          const active = view === v.key
          return (
            <button
              key={v.key}
              onClick={() => setView(v.key)}
              className={[
                'shrink-0 px-4 py-2 rounded-lg text-[13px] font-semibold transition-all flex items-center gap-2',
                active
                  ? 'bg-surface shadow-sm text-white border border-border'
                  : 'text-gray hover:text-white',
              ].join(' ')}
            >
              <span>{v.emoji}</span>
              <span>{v.label}</span>
            </button>
          )
        })}
      </div>

      {/* View Kanban — ignora filtros de view (mostra todas abertas) */}
      {visualizacao === 'kanban' && !loading && (
        <TarefasKanban
          tarefas={tarefasFiltradas.filter(t => true)} // todas (filtradas por resp/tipo/busca)
          profilesMap={profilesMap}
          projetosMap={projetosMap}
          leadsMap={leadsMap}
          onMoveStatus={moverStatus}
          onToggle={toggleConcluida}
          onClick={abrirEdit}
          onNova={(status) => { setTarefaEdit({ status }); setModalOpen(true) }}
        />
      )}

      {/* View Lista */}
      {visualizacao === 'lista' && loading ? (
        <div className="card p-12 text-center text-gray">Carregando…</div>
      ) : visualizacao === 'lista' && tarefasVisiveis.length === 0 ? (
        <div className="card p-12 text-center">
          <div className="text-4xl mb-3">{VIEWS.find(v => v.key === view)?.emoji}</div>
          <h3 className="font-display font-bold text-lg text-white">
            {view === 'hoje' ? 'Nada para hoje 🎉' :
             view === 'atrasadas' ? 'Nenhuma tarefa atrasada' :
             view === 'concluidas' ? 'Nenhuma tarefa concluída ainda' :
             'Nenhuma tarefa nesta visão'}
          </h3>
          <p className="text-sm text-gray mt-1">
            {view === 'hoje' && 'Você está em dia. Aproveite ou adiante algo da semana.'}
            {view === 'atrasadas' && 'Boa! Está tudo em ordem.'}
            {view !== 'hoje' && view !== 'atrasadas' && 'Crie uma nova ou ajuste os filtros.'}
          </p>
          <button onClick={abrirNova} className="btn-primary mt-4">+ Nova tarefa</button>
        </div>
      ) : visualizacao === 'lista' && (
        <div className="space-y-5">
          {grupos.map(([chave, items]) => (
            <div key={chave}>
              <div className="flex items-center gap-3 mb-2">
                <div className="font-display font-bold text-[13px] text-white uppercase tracking-wider">
                  {fmtDataGrupo(chave)}
                </div>
                <div className="flex-1 h-px bg-border" />
                <div className="text-[10px] text-gray font-medium">{items.length}</div>
              </div>
              <div className="space-y-2">
                {items.map(t => (
                  <TarefaCard
                    key={t.id}
                    tarefa={t}
                    responsavelNome={profilesMap.get(t.responsavel)}
                    projetoNome={projetosMap.get(t.projeto_id)}
                    leadNome={leadsMap.get(t.lead_id)}
                    onToggle={toggleConcluida}
                    onClick={abrirEdit}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      <TarefaModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={onSaved}
        tarefa={tarefaEdit}
        profiles={profiles}
      />
    </div>
  )
}

function KpiBig({ label, valor, cor, emoji, alerta }) {
  return (
    <div className={[
      'card p-3 transition-all',
      alerta ? 'ring-2 ring-red/40' : '',
    ].join(' ')}>
      <div className="flex items-center gap-2 mb-1">
        <span className="text-lg">{emoji}</span>
        <span className="text-[10px] uppercase tracking-wider text-gray font-semibold">{label}</span>
      </div>
      <div className="font-display font-bold text-2xl" style={{ color: cor }}>
        {valor}
      </div>
    </div>
  )
}
