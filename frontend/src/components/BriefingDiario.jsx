/**
 * BriefingDiario.jsx — Resumo inteligente do dia (equivalente ao "Today" do Slack AI).
 * Carrega dados reais e apresenta seções: Urgente, Hoje, Pipeline, Financeiro.
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { IcSun, IcWarning, IcCalendar, IcFlame, IcWallet } from './ui/UiIcons.jsx'
import { IconMarketing } from './Icons.jsx'
import { hojeISO } from '../lib/datas'

function fmtData(iso) {
  if (!iso) return ''
  return new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}

function hora() {
  const h = new Date().getHours()
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

const DIAS_SEM_CONTATO = 5

export default function BriefingDiario() {
  const { profile, user } = useAuth()
  const navigate = useNavigate()

  const [dados, setDados] = useState(null)
  const [loading, setLoading] = useState(true)
  const [aberto, setAberto] = useState(true)

  const hoje = hojeISO()

  useEffect(() => {
    if (user?.id) load()
  }, [user?.id])

  async function load() {
    setLoading(true)
    const ontem = new Date(Date.now() - DIAS_SEM_CONTATO * 86_400_000).toISOString()
    const fimSemana = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)
    const PESO = { urgente: 3, alta: 2, media: 1, baixa: 0 }

    // Tudo em paralelo (inclusive leadsAtivos, antes era uma chamada serial extra).
    const [tasksQ, leadsQuentesQ, ultimasAtivQ, parcelasQ, conteudosAprovacaoQ, leadsAtivosQ] = await Promise.all([
      supabase.from('tasks').select('id, titulo, status, prioridade, tipo, data_vencimento, responsavel').neq('status', 'concluido'),
      supabase.from('leads').select('id, nome, empresa, temperatura, status')
        .eq('temperatura', 'quente').not('status', 'in', '(proposta,negociacao,fechado,perdido)').limit(5),
      supabase.from('lead_atividades').select('lead_id').gt('created_at', ontem).limit(300),
      supabase.from('parcelas').select('id, valor, data_vencimento, contratos(cliente)')
        .neq('status', 'pago').gte('data_vencimento', hoje).lte('data_vencimento', fimSemana).order('data_vencimento').limit(5),
      supabase.from('conteudos').select('id, titulo, tipo, canal')
        .eq('status', 'revisao').order('updated_at', { ascending: true }).limit(6),
      supabase.from('leads').select('id, nome, empresa, status').not('status', 'in', '(fechado,perdido)').limit(100),
    ])

    // Tarefas derivadas de uma só consulta
    const tasks = tasksQ.data ?? []
    const atrasada = t => t.data_vencimento && t.data_vencimento < hoje
    const tasksAtrasadas = tasks.filter(t => t.responsavel === user.id && atrasada(t)).sort((a, b) => (a.data_vencimento < b.data_vencimento ? -1 : 1)).slice(0, 5)
    const tasksHoje = tasks.filter(t => t.data_vencimento === hoje).sort((a, b) => (PESO[b.prioridade] ?? 1) - (PESO[a.prioridade] ?? 1)).slice(0, 8)
    const followupsAtrasados = tasks.filter(t => t.tipo === 'crm_followup' && atrasada(t)).slice(0, 5)

    const leadsComAtividade = new Set((ultimasAtivQ.data ?? []).map(a => a.lead_id))
    const leadsSemContato = (leadsAtivosQ.data ?? []).filter(l => !leadsComAtividade.has(l.id)).slice(0, 5)

    setDados({
      tasksAtrasadas,
      tasksHoje,
      leadsQuentes: leadsQuentesQ.data ?? [],
      leadsSemContato,
      parcelas: parcelasQ.data ?? [],
      followupsAtrasados,
      conteudosAprovacao: conteudosAprovacaoQ.data ?? [],
    })
    setLoading(false)
  }

  const nome = profile?.nome?.split(' ')[0] ?? 'Pedro'

  // Total de itens urgentes
  const urgentes = dados
    ? dados.tasksAtrasadas.length + dados.followupsAtrasados.length
    : 0

  if (!aberto) {
    return (
      <button
        onClick={() => setAberto(true)}
        className="flex items-center gap-2 text-[12px] text-blue font-semibold hover:underline"
      >
        <IcSun width={14} height={14} /> Ver briefing do dia
      </button>
    )
  }

  return (
    <div className="card p-4 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-[15px] flex items-center gap-1.5">
            <span className="text-yellow"><IcSun width={16} height={16} /></span> {hora()}, {nome}!
          </h3>
          <p className="text-[12px] text-gray mt-0.5">
            {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
            {urgentes > 0 && (
              <span className="ml-2 text-red font-semibold">· {urgentes} ite{urgentes > 1 ? 'ns urgentes' : 'm urgente'}</span>
            )}
          </p>
        </div>
        <button onClick={() => setAberto(false)} className="text-gray hover:text-[#0F1B2D] text-[18px] leading-none mt-0.5">×</button>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          {[0,1,2,3].map(i => <div key={i} className="h-20 rounded-card bg-surface-2 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">

          {/* Urgente */}
          <BriefingCard
            Icon={IcWarning}
            title="Urgente"
            count={dados.tasksAtrasadas.length + dados.followupsAtrasados.length}
            color="#E9385C"
            empty="Tudo em dia!"
            items={[
              ...dados.tasksAtrasadas.map(t => ({
                label: t.titulo,
                sub: `Atrasada desde ${fmtData(t.data_vencimento)}`,
                onClick: () => navigate('/tarefas'),
              })),
              ...dados.followupsAtrasados.map(f => ({
                label: f.titulo,
                sub: `Follow-up atrasado desde ${fmtData(f.data_vencimento)}`,
                onClick: () => navigate('/tarefas'),
              })),
            ]}
          />

          {/* Hoje */}
          <BriefingCard
            Icon={IcCalendar}
            title="Para hoje"
            count={dados.tasksHoje.length}
            color="#2222FF"
            empty="Nenhuma tarefa para hoje!"
            items={dados.tasksHoje.map(t => ({
              label: t.titulo,
              sub: PRIORIDADE_LABEL[t.prioridade] ?? t.prioridade,
              onClick: () => navigate('/tarefas'),
            }))}
          />

          {/* Pipeline quente */}
          <BriefingCard
            Icon={IcFlame}
            title="Leads quentes sem proposta"
            count={dados.leadsQuentes.length + dados.leadsSemContato.length}
            color="#E08600"
            empty="Pipeline em dia!"
            items={[
              ...dados.leadsQuentes.map(l => ({
                label: l.nome,
                sub: l.empresa ? `${l.empresa} · quente sem proposta` : 'Quente sem proposta',
                onClick: () => navigate('/crm'),
              })),
              ...dados.leadsSemContato.map(l => ({
                label: l.nome,
                sub: `${l.empresa ? l.empresa + ' · ' : ''}Sem contato há ${DIAS_SEM_CONTATO}+ dias`,
                onClick: () => navigate('/crm'),
              })),
            ]}
          />

          {/* Financeiro */}
          <BriefingCard
            Icon={IcWallet}
            title="Financeiro — esta semana"
            count={dados.parcelas.length}
            color="#0FA968"
            empty="Sem vencimentos esta semana!"
            items={dados.parcelas.map(p => ({
              label: p.contratos?.cliente ?? 'Cliente',
              sub: `R$ ${Number(p.valor).toLocaleString('pt-BR')} · vence ${fmtData(p.data_vencimento)}`,
              onClick: () => navigate('/financeiro'),
            }))}
          />

          {/* Aprovações de conteúdo (Celeridade Marketing) */}
          <BriefingCard
            Icon={IconMarketing}
            title="Conteúdo aguardando aprovação"
            count={(dados.conteudosAprovacao ?? []).length}
            color="#7C3CFF"
            empty="Nenhum conteúdo pendente!"
            items={(dados.conteudosAprovacao ?? []).map(c => ({
              label: c.titulo,
              sub: `${c.tipo ?? 'conteúdo'}${c.canal ? ' · ' + c.canal : ''} · revisar`,
              onClick: () => window.open('/celeridade-marketing', '_blank'),
            }))}
          />
        </div>
      )}
    </div>
  )
}

const PRIORIDADE_LABEL = { baixa: 'Prioridade baixa', media: 'Prioridade média', alta: 'Prioridade alta', urgente: '🚨 Urgente' }

function BriefingCard({ Icon, title, count, color, items, empty }) {
  return (
    <div className="rounded-card p-4"
         style={{ background: '#F4F6FA', border: '1px solid #E3E9F3' }}>
      {/* A cor vem SÓLIDA no ícone — o painel fica neutro */}
      <div className="flex items-center gap-2.5 mb-3">
        <span className="icon-solido w-7 h-7" style={{ background: color }}>
          {Icon ? <Icon width={14} height={14} /> : null}
        </span>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-gray flex-1">{title}</span>
        {count > 0 && (
          <span className="text-[11px] font-bold tabular-nums" style={{ color }}>{count}</span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="text-[12px] text-gray">{empty}</div>
      ) : (
        <div className="space-y-2.5">
          {items.slice(0, 2).map((item, i) => (
            <button
              key={i}
              onClick={item.onClick}
              className="w-full text-left block hover:opacity-70 transition-opacity"
            >
              <div className="text-[13px] font-medium text-[#0F1B2D] truncate">{item.label}</div>
              {item.sub && <div className="text-[11px] text-gray truncate mt-0.5">{item.sub}</div>}
            </button>
          ))}
          {items.length > 2 && (
            <div className="text-[11px] text-gray pt-0.5">+ {items.length - 2} mais</div>
          )}
        </div>
      )}
    </div>
  )
}
