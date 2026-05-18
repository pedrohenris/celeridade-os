import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import MetricCard from '../components/MetricCard.jsx'
import { IconCheck, IconClock, IconPlus } from '../components/Icons.jsx'

// Formata moeda BRL
const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0))

// Data ISO (yyyy-mm-dd) do início/fim do mês atual
function monthRange() {
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), 1)
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  return { start: start.toISOString().slice(0, 10), end: end.toISOString().slice(0, 10) }
}

export default function Dashboard() {
  const [kpis, setKpis] = useState({
    leadsAtivos: 0,
    receitaMes: 0,
    tasksAbertas: 0,
    onboardingsAtivos: 0,
    tasksAtrasadas: 0,
  })
  const [tasksHoje, setTasksHoje] = useState([])
  const [followups, setFollowups] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const hoje = useMemo(() => new Date().toISOString().slice(0, 10), [])

  useEffect(() => {
    loadDashboard()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function loadDashboard() {
    setLoading(true)
    setError('')
    try {
      const { start, end } = monthRange()

      // Rodamos em paralelo — consultas independentes
      const [
        leadsQ,
        parcelasQ,
        tasksAbertasQ,
        tasksAtrasadasQ,
        onboardingsQ,
        tasksHojeQ,
        followupsQ,
      ] = await Promise.all([
        supabase
          .from('leads')
          .select('id', { count: 'exact', head: true })
          .not('status', 'in', '(fechado,perdido)'),
        supabase
          .from('parcelas')
          .select('valor, data_pagamento, status')
          .eq('status', 'pago')
          .gte('data_pagamento', start)
          .lt('data_pagamento', end),
        supabase
          .from('tasks')
          .select('id', { count: 'exact', head: true })
          .neq('status', 'concluido'),
        supabase
          .from('tasks')
          .select('id', { count: 'exact', head: true })
          .neq('status', 'concluido')
          .lt('data_vencimento', hoje),
        supabase
          .from('onboardings')
          .select('id', { count: 'exact', head: true })
          .neq('status', 'concluido'),
        supabase
          .from('tasks')
          .select('id, titulo, status, prioridade, data_vencimento')
          .eq('data_vencimento', hoje)
          .neq('status', 'concluido')
          .order('prioridade', { ascending: false })
          .limit(8),
        supabase
          .from('followups')
          .select('id, tipo, data_agendada, anotacoes, realizado, lead_id, prospect_id')
          .eq('realizado', false)
          .lte('data_agendada', `${hoje}T23:59:59`)
          .order('data_agendada', { ascending: true })
          .limit(8),
      ])

      const receita = (parcelasQ.data ?? []).reduce((s, p) => s + Number(p.valor || 0), 0)

      setKpis({
        leadsAtivos: leadsQ.count ?? 0,
        receitaMes: receita,
        tasksAbertas: tasksAbertasQ.count ?? 0,
        onboardingsAtivos: onboardingsQ.count ?? 0,
        tasksAtrasadas: tasksAtrasadasQ.count ?? 0,
      })
      setTasksHoje(tasksHojeQ.data ?? [])
      setFollowups(followupsQ.data ?? [])
    } catch (e) {
      console.error(e)
      setError('Falha ao carregar dados. Verifique as credenciais do Supabase e o schema.')
    } finally {
      setLoading(false)
    }
  }

  // Marca task como concluída (otimista)
  async function concluirTask(id) {
    setTasksHoje((prev) => prev.filter((t) => t.id !== id))
    const { error } = await supabase.from('tasks').update({ status: 'concluido' }).eq('id', id)
    if (error) {
      console.error(error)
      loadDashboard()
    }
  }

  // Marca follow-up como realizado
  async function marcarFollowup(id) {
    setFollowups((prev) => prev.filter((f) => f.id !== id))
    const { error } = await supabase.from('followups').update({ realizado: true }).eq('id', id)
    if (error) {
      console.error(error)
      loadDashboard()
    }
  }

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display font-bold text-xl">Visão geral</h2>
            <p className="text-sm text-gray">
              Indicadores em tempo real — atualizado no carregamento.
            </p>
          </div>
          <button onClick={loadDashboard} className="btn-secondary text-xs">
            {loading ? 'Atualizando…' : 'Atualizar'}
          </button>
        </div>

        {error && (
          <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2 mb-4">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Leads ativos"
            value={kpis.leadsAtivos}
            accent="blue"
            hint="Em aberto no pipeline"
          />
          <MetricCard
            label="Receita do mês"
            value={fmtBRL(kpis.receitaMes)}
            accent="yellow"
            hint="Parcelas pagas neste mês"
          />
          <MetricCard
            label="Tarefas em aberto"
            value={kpis.tasksAbertas}
            accent={kpis.tasksAtrasadas > 0 ? 'red' : 'green'}
            delta={kpis.tasksAtrasadas > 0 ? `${kpis.tasksAtrasadas} atrasadas` : 'tudo em dia'}
            positive={kpis.tasksAtrasadas === 0}
            hint="Backlog + fazendo + revisão"
          />
          <MetricCard
            label="Onboardings ativos"
            value={kpis.onboardingsAtivos}
            accent="green"
            hint="Clientes em implantação"
          />
        </div>
      </section>

      {/* Duas colunas: tasks do dia + follow-ups */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Tasks de hoje */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-base">Tarefas do dia</h3>
              <p className="text-xs text-gray">Vencem hoje — marque ao concluir.</p>
            </div>
            <button className="btn-secondary text-xs" title="Em breve">
              <IconPlus width={14} height={14} /> Nova
            </button>
          </div>

          {loading ? (
            <SkeletonList />
          ) : tasksHoje.length === 0 ? (
            <EmptyState text="Nenhuma tarefa para hoje." />
          ) : (
            <ul className="space-y-2">
              {tasksHoje.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-3 p-3 rounded-input bg-surface-2 border border-border hover:border-blue/40 transition-colors"
                >
                  <button
                    onClick={() => concluirTask(t.id)}
                    className="h-5 w-5 rounded border border-border hover:border-green hover:bg-green/10 flex items-center justify-center text-green transition-colors"
                    aria-label="Concluir"
                  >
                    <IconCheck width={12} height={12} />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{t.titulo}</div>
                    <div className="text-[11px] text-gray capitalize">
                      {t.status} · prioridade {t.prioridade}
                    </div>
                  </div>
                  <PrioridadeBadge p={t.prioridade} />
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Follow-ups */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-display font-bold text-base">Follow-ups pendentes</h3>
              <p className="text-xs text-gray">Agendados até hoje.</p>
            </div>
            <IconClock />
          </div>

          {loading ? (
            <SkeletonList />
          ) : followups.length === 0 ? (
            <EmptyState text="Nenhum follow-up pendente." />
          ) : (
            <ul className="space-y-2">
              {followups.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center gap-3 p-3 rounded-input bg-surface-2 border border-border hover:border-yellow/40 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate capitalize">
                      {f.tipo ?? 'contato'} · {new Date(f.data_agendada).toLocaleString('pt-BR')}
                    </div>
                    <div className="text-[11px] text-gray truncate">
                      {f.anotacoes || 'Sem anotações'}
                    </div>
                  </div>
                  <button
                    onClick={() => marcarFollowup(f.id)}
                    className="badge bg-green/15 text-green hover:bg-green/25 transition-colors"
                  >
                    Realizado
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Metas do mês — placeholder visual (depois liga com tabela de metas) */}
      <section className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display font-bold text-base">Metas do mês</h3>
            <p className="text-xs text-gray">Progresso sobre metas configuradas.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <ProgressBar label="Receita" current={kpis.receitaMes} target={100000} color="yellow" format={fmtBRL} />
          <ProgressBar label="Leads novos" current={kpis.leadsAtivos} target={50} color="blue" />
          <ProgressBar
            label="Contratos fechados"
            current={0}
            target={8}
            color="green"
            hint="Conecta com tabela `deals` (status=ganho)"
          />
        </div>
      </section>
    </div>
  )
}

function PrioridadeBadge({ p }) {
  const map = {
    urgente: 'bg-red/15 text-red',
    alta: 'bg-yellow/15 text-yellow',
    media: 'bg-blue/15 text-blue-light',
    baixa: 'bg-white/10 text-gray',
  }
  return <span className={`badge ${map[p] ?? map.media}`}>{p}</span>
}

function ProgressBar({ label, current, target, color = 'blue', format = (v) => v, hint }) {
  const pct = Math.min(100, target ? (Number(current) / Number(target)) * 100 : 0)
  const bg = { blue: 'bg-blue', yellow: 'bg-yellow', green: 'bg-green' }[color]
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <span className="label-uppercase">{label}</span>
        <span className="text-[11px] text-gray">
          {format(current)} / {format(target)}
        </span>
      </div>
      <div className="h-2 rounded-pill bg-surface-2 overflow-hidden">
        <div className={`h-full ${bg} transition-all`} style={{ width: `${pct}%` }} />
      </div>
      {hint && <div className="mt-2 text-[10px] text-gray">{hint}</div>}
    </div>
  )
}

function SkeletonList() {
  return (
    <div className="space-y-2">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-14 rounded-input bg-surface-2 animate-pulse" />
      ))}
    </div>
  )
}

function EmptyState({ text }) {
  return (
    <div className="py-8 text-center text-sm text-gray">
      {text}
    </div>
  )
}
