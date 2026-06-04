/**
 * BriefingDiario.jsx — Resumo inteligente do dia (equivalente ao "Today" do Slack AI).
 * Carrega dados reais e apresenta seções: Urgente, Hoje, Pipeline, Financeiro.
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'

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

  const hoje = new Date().toISOString().slice(0, 10)

  useEffect(() => {
    if (user?.id) load()
  }, [user?.id])

  async function load() {
    setLoading(true)
    const ontem = new Date(Date.now() - DIAS_SEM_CONTATO * 86_400_000).toISOString()
    const fimSemana = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)

    const [
      tasksAtrasadasQ,
      tasksHojeQ,
      leadsQuentesQ,
      ultimasAtivQ,
      parcelasQ,
      followupsQ,
      conteudosAprovacaoQ,
    ] = await Promise.all([
      // Tasks atrasadas minhas
      supabase.from('tasks').select('id, titulo, data_vencimento, prioridade')
        .neq('status', 'concluido').lt('data_vencimento', hoje)
        .eq('responsavel_id', user.id).order('data_vencimento').limit(5),
      // Tasks vencendo hoje
      supabase.from('tasks').select('id, titulo, prioridade')
        .neq('status', 'concluido').eq('data_vencimento', hoje)
        .order('prioridade').limit(8),
      // Leads quentes sem proposta
      supabase.from('leads').select('id, nome, empresa, temperatura, status')
        .eq('temperatura', 'quente').not('status', 'in', '(proposta,negociacao,fechado,perdido)')
        .limit(5),
      // Leads sem atividade recente
      supabase.from('lead_atividades').select('lead_id, created_at')
        .gt('created_at', ontem)
        .limit(200),
      // Parcelas vencendo esta semana
      supabase.from('parcelas').select('id, valor, data_vencimento, contratos(cliente)')
        .neq('status', 'pago').gte('data_vencimento', hoje)
        .lte('data_vencimento', fimSemana).order('data_vencimento').limit(5),
      // Follow-ups atrasados
      supabase.from('tasks').select('id, titulo, data_vencimento')
        .eq('tipo', 'crm_followup').neq('status', 'concluido')
        .lt('data_vencimento', hoje).limit(5),
      // Conteúdos aguardando aprovação (Celeridade Marketing)
      supabase.from('conteudos').select('id, titulo, tipo, canal')
        .eq('status', 'revisao').order('updated_at', { ascending: true }).limit(6),
    ])

    // Leads sem contato (não tiveram atividade nos últimos N dias)
    const leadsComAtividade = new Set((ultimasAtivQ.data ?? []).map(a => a.lead_id))
    const { data: leadsAtivos } = await supabase.from('leads').select('id, nome, empresa')
      .not('status', 'in', '(fechado,perdido)').limit(100)
    const leadsSemContato = (leadsAtivos ?? []).filter(l => !leadsComAtividade.has(l.id)).slice(0, 5)

    setDados({
      tasksAtrasadas: tasksAtrasadasQ.data ?? [],
      tasksHoje: tasksHojeQ.data ?? [],
      leadsQuentes: leadsQuentesQ.data ?? [],
      leadsSemContato,
      parcelas: parcelasQ.data ?? [],
      followupsAtrasados: followupsQ.data ?? [],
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
        ☀️ Ver briefing do dia
      </button>
    )
  }

  return (
    <div className="card border-l-4 border-blue p-4 space-y-4">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-[15px]">
            ☀️ {hora()}, {nome}!
          </h3>
          <p className="text-[12px] text-gray mt-0.5">
            {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })}
            {urgentes > 0 && (
              <span className="ml-2 text-red font-semibold">· {urgentes} ite{urgentes > 1 ? 'ns urgentes' : 'm urgente'}</span>
            )}
          </p>
        </div>
        <button onClick={() => setAberto(false)} className="text-gray hover:text-[#11121A] text-[18px] leading-none mt-0.5">×</button>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3">
          {[0,1,2,3].map(i => <div key={i} className="h-20 rounded-card bg-surface-2 animate-pulse" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">

          {/* Urgente */}
          <BriefingCard
            icon="🔴"
            title="Urgente"
            count={dados.tasksAtrasadas.length + dados.followupsAtrasados.length}
            color="#FF4D6D"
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
            icon="📅"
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
            icon="🔥"
            title="Leads quentes sem proposta"
            count={dados.leadsQuentes.length + dados.leadsSemContato.length}
            color="#FFD000"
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
            icon="💰"
            title="Financeiro — esta semana"
            count={dados.parcelas.length}
            color="#19C37D"
            empty="Sem vencimentos esta semana!"
            items={dados.parcelas.map(p => ({
              label: p.contratos?.cliente ?? 'Cliente',
              sub: `R$ ${Number(p.valor).toLocaleString('pt-BR')} · vence ${fmtData(p.data_vencimento)}`,
              onClick: () => navigate('/financeiro'),
            }))}
          />

          {/* Aprovações de conteúdo (Celeridade Marketing) */}
          <BriefingCard
            icon="📣"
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

function BriefingCard({ icon, title, count, color, items, empty }) {
  return (
    <div
      className="rounded-card border p-3 space-y-2"
      style={{ borderColor: `${color}33`, background: `${color}08` }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-[14px]">{icon}</span>
          <span className="text-[11px] font-bold uppercase tracking-wider" style={{ color }}>{title}</span>
        </div>
        {count > 0 && (
          <span
            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
            style={{ background: `${color}22`, color }}
          >{count}</span>
        )}
      </div>

      {items.length === 0 ? (
        <div className="text-[11px] text-gray py-1">{empty}</div>
      ) : (
        <div className="space-y-1">
          {items.slice(0, 3).map((item, i) => (
            <button
              key={i}
              onClick={item.onClick}
              className="w-full text-left rounded-input px-2 py-1 hover:bg-white/60 transition-colors"
            >
              <div className="text-[12px] font-medium text-[#11121A] truncate">{item.label}</div>
              {item.sub && <div className="text-[10px] text-gray truncate">{item.sub}</div>}
            </button>
          ))}
          {items.length > 3 && (
            <div className="text-[10px] text-gray pl-2">+ {items.length - 3} mais</div>
          )}
        </div>
      )}
    </div>
  )
}
