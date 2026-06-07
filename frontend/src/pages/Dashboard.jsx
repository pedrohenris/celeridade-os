import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import MetricCard from '../components/MetricCard.jsx'
import BriefingDiario from '../components/BriefingDiario.jsx'
import TarefaModal from '../components/TarefaModal.jsx'
import { IconCheck, IconClock, IconPlus } from '../components/Icons.jsx'
import { fmtBRL, fmtDataCurta, monthRange } from '../lib/formatters'
import { receitaRecebida, saidasProgramadas } from '../lib/financeiro.js'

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
  const [saidasProg, setSaidasProg] = useState([])
  const [profiles, setProfiles] = useState([])
  const [tarefaModal, setTarefaModal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const hoje = useMemo(() => new Date().toISOString().slice(0, 10), [])

  useEffect(() => {
    loadDashboard()
  }, [hoje])

  async function loadDashboard() {
    setLoading(true)
    setError('')
    try {
      const { start, end } = monthRange()

      // Rodamos em paralelo — consultas independentes
      const [
        leadsQ,
        parcelasQ,
        movimentacoesQ,
        tasksAbertasQ,
        tasksAtrasadasQ,
        onboardingsQ,
        tasksHojeQ,
        followupsQ,
        profilesQ,
      ] = await Promise.all([
        supabase
          .from('leads')
          .select('id', { count: 'exact', head: true })
          .not('status', 'in', '(fechado,perdido)'),
        // Receita: mesma base do Financeiro (parcelas + entradas recebidas) → ITEM-11
        supabase.from('parcelas').select('valor, data_pagamento, data_vencimento, status'),
        supabase.from('movimentacoes').select('tipo, valor, data, status, pago_por, forma_pagamento, reembolsado, data_reembolso'),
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
        // Follow-ups pendentes: mesma fonte da aba Tarefas (tasks tipo crm_followup) → ITEM-09
        supabase
          .from('tasks')
          .select('id, titulo, prioridade, data_vencimento, lead_id')
          .eq('tipo', 'crm_followup')
          .neq('status', 'concluido')
          .order('data_vencimento', { ascending: true })
          .limit(8),
        supabase.from('profiles').select('id, nome').eq('ativo', true).order('nome'),
      ])

      const parcelas = parcelasQ.data ?? []
      const movimentacoes = movimentacoesQ.data ?? []
      const receita = receitaRecebida(parcelas, movimentacoes, start, end)

      setKpis({
        leadsAtivos: leadsQ.count ?? 0,
        receitaMes: receita,
        tasksAbertas: tasksAbertasQ.count ?? 0,
        onboardingsAtivos: onboardingsQ.count ?? 0,
        tasksAtrasadas: tasksAtrasadasQ.count ?? 0,
      })
      setTasksHoje(tasksHojeQ.data ?? [])
      setFollowups(followupsQ.data ?? [])
      setSaidasProg(saidasProgramadas(movimentacoes).slice(0, 6))
      setProfiles(profilesQ.data ?? [])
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

  // Marca follow-up (task crm_followup) como concluído
  async function marcarFollowup(id) {
    setFollowups((prev) => prev.filter((f) => f.id !== id))
    const { error } = await supabase.from('tasks').update({ status: 'concluido' }).eq('id', id)
    if (error) {
      console.error(error)
      loadDashboard()
    }
  }

  return (
    <div className="space-y-6">
      {/* Briefing Diário */}
      <BriefingDiario />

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
            hint="Igual ao Financeiro (parcelas + entradas)"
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
            <button className="btn-secondary text-xs" onClick={() => setTarefaModal(true)}>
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
                    <div className="text-sm font-medium truncate">{f.titulo ?? 'Follow-up'}</div>
                    <div className="text-[11px] text-gray truncate">
                      {f.data_vencimento ? `Vence ${fmtDataCurta(f.data_vencimento)}` : 'Sem data'}
                      {f.data_vencimento && f.data_vencimento < hoje && <span className="text-red font-semibold"> · atrasado</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => marcarFollowup(f.id)}
                    className="badge bg-green/15 text-green hover:bg-green/25 transition-colors"
                  >
                    Concluir
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Saídas programadas (ITEM-08) */}
      <section className="card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-display font-bold text-base">Saídas programadas</h3>
            <p className="text-xs text-gray">Despesas com vencimento futuro.</p>
          </div>
          <span className="badge bg-red/15 text-red">{saidasProg.length}</span>
        </div>
        {loading ? (
          <SkeletonList />
        ) : saidasProg.length === 0 ? (
          <EmptyState text="Nenhuma saída programada." />
        ) : (
          <ul className="space-y-2">
            {saidasProg.map((m) => (
              <li
                key={m.id ?? `${m.descricao}-${m.data}`}
                className="flex items-center gap-3 p-3 rounded-input bg-surface-2 border border-border"
              >
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{m.descricao || 'Saída'}</div>
                  <div className="text-[11px] text-gray">
                    {m.categoria ? `${m.categoria} · ` : ''}vence {fmtDataCurta(m.data)}
                  </div>
                </div>
                <div className="text-sm font-display font-bold text-red shrink-0">{fmtBRL(m.valor)}</div>
              </li>
            ))}
          </ul>
        )}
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

      {/* Modal de nova tarefa (ITEM-12) */}
      <TarefaModal
        open={tarefaModal}
        profiles={profiles}
        onClose={() => setTarefaModal(false)}
        onSaved={() => { setTarefaModal(false); loadDashboard() }}
      />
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
