/**
 * Calendario.jsx — calendário unificado da empresa: tarefas (vencimento) +
 * conteúdos agendados (publicação) + eventos da Google Agenda. Layout de duas
 * colunas (grade + painel "Próximos eventos"), detalhes do evento in-app.
 */
import { useEffect, useMemo, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Calendar, momentLocalizer, Views } from 'react-big-calendar'
import withDragAndDrop from 'react-big-calendar/lib/addons/dragAndDrop'
import moment from 'moment'
import 'moment/locale/pt-br'
import 'react-big-calendar/lib/css/react-big-calendar.css'
import 'react-big-calendar/lib/addons/dragAndDrop/styles.css'
import { supabase } from '../lib/supabase'
import { getProfiles } from '../lib/profilesCache'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import { statusGoogle } from '../lib/googleVault.js'
import { listarEventosGoogle } from '../lib/googleEvents.js'
import EventoModal from '../components/EventoModal.jsx'
import EventoDetalheModal from '../components/EventoDetalheModal.jsx'
import { AvatarStack } from '../components/ui/Avatar.jsx'
import { fetchParticipantesPorTarefas } from '../lib/participantes.js'
import { isHoje } from '../lib/tarefaTipos'

moment.locale('pt-br')
const localizer = momentLocalizer(moment)
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)
const DnDCalendar = withDragAndDrop(Calendar)

// O locale 'pt-br' do moment não fica confiável nesse bundle (Vite/Rollup —
// o import de moment/locale/pt-br não gruda na mesma instância que os
// formats usam; nem moment.locale('pt-br') global nem .locale('pt-br') por
// chamada resolveram, o mês continuava saindo em inglês). Em vez de depender
// do sistema de locale do moment pra nomes de mês/dia, escrevemos os nomes
// à mão — moment(d).month()/.day() são numéricos e não dependem de locale,
// então isso funciona sempre, independente do que o bundler faz.
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro']
const MESES_ABREV = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado']
const DIAS_ABREV = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const mesNome = (d, abrev) => (abrev ? MESES_ABREV : MESES)[moment(d).month()]
const diaNome = (d, abrev) => (abrev ? DIAS_ABREV : DIAS)[moment(d).day()]

// Formatação 24h, em pt-BR, para cabeçalhos e o título do mês/semana/dia.
const calFormats = {
  timeGutterFormat: (d) => moment(d).format('HH:mm'),
  dayFormat: (d) => `${cap(diaNome(d, true))} ${moment(d).format('DD/MM')}`,
  weekdayFormat: (d) => cap(diaNome(d, true)),
  eventTimeRangeFormat: () => '', // escondemos o rótulo padrão (renderizamos o nosso)
  monthHeaderFormat: (d) => `${cap(mesNome(d))} de ${moment(d).format('YYYY')}`,
  dayHeaderFormat: (d) => `${cap(diaNome(d))}, ${moment(d).format('D')} de ${mesNome(d)}`,
  dayRangeHeaderFormat: ({ start, end }) => `${moment(start).format('D')} de ${mesNome(start, true)} – ${moment(end).format('D')} de ${mesNome(end, true)} de ${moment(end).format('YYYY')}`,
  agendaHeaderFormat: ({ start, end }) => `${moment(start).format('D')} de ${mesNome(start, true)} – ${moment(end).format('D')} de ${mesNome(end, true)} de ${moment(end).format('YYYY')}`,
  agendaDateFormat: (d) => `${cap(diaNome(d, true))} ${moment(d).format('DD/MM')}`,
}

// Etiquetas (cores) por tipo/estado
const ET = {
  tarefa:    { label: 'Tarefa',             cor: '#2222FF' },
  marketing: { label: 'Marketing',          cor: '#DB2777' },
  atrasada:  { label: 'Tarefa atrasada',    cor: '#EF4444' },
  concluida: { label: 'Tarefa concluída',   cor: '#94A3B8' },
  agendado:  { label: 'Conteúdo agendado',  cor: '#7C3AED' },
  publicado: { label: 'Conteúdo publicado', cor: '#00C875' },
  google:    { label: 'Evento Google',      cor: '#14B8A6' },
}

function etiquetaDe(item) {
  if (item._tipo === 'google') return 'google'
  if (item._tipo === 'tarefa') {
    if (item.status === 'concluido') return 'concluida'
    if (item.tipo === 'marketing') return 'marketing'
    const venc = item.hora_vencimento ? new Date(`${item.data_vencimento}T${item.hora_vencimento}`) : new Date(`${item.data_vencimento}T23:59:59`)
    if (venc < new Date()) return 'atrasada'
    return 'tarefa'
  }
  return item.status === 'postado' ? 'publicado' : 'agendado'
}

// Toolbar customizada (mês + Hoje + troca de visão + setas)
function CalendarToolbar({ label, onNavigate, onView, view, views }) {
  const nomes = { month: 'Mês', week: 'Semana', day: 'Dia', agenda: 'Agenda' }
  return (
    <div className="flex items-center justify-between gap-3 flex-wrap mb-5">
      <div className="flex items-center gap-3">
        <h3 className="font-display font-bold text-2xl" style={{ color: '#11121A' }}>{label}</h3>
        <button onClick={() => onNavigate('TODAY')}
          className="text-[11.5px] font-bold px-3 py-1.5 rounded-full bg-blue/10 text-blue hover:bg-blue hover:text-white transition-colors">
          Hoje
        </button>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex items-center rounded-full border border-border overflow-hidden text-[11.5px] bg-surface-2/60">
          {views.map(v => (
            <button key={v} onClick={() => onView(v)}
              className={`px-3.5 py-1.5 font-bold transition-colors ${view === v ? 'bg-blue text-white shadow-sm' : 'text-gray hover:text-text-primary'}`}>
              {nomes[v]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => onNavigate('PREV')} aria-label="Anterior"
            className="w-8 h-8 rounded-full border border-border flex items-center justify-center text-gray hover:text-blue hover:border-blue/40 transition-colors text-lg leading-none">‹</button>
          <button onClick={() => onNavigate('NEXT')} aria-label="Próximo"
            className="w-8 h-8 rounded-full border border-border flex items-center justify-center text-gray hover:text-blue hover:border-blue/40 transition-colors text-lg leading-none">›</button>
        </div>
      </div>
    </div>
  )
}

// Cartão de evento nas visões Semana/Dia (mais rico que o chip do mês)
// `pessoas` é injetado via closure por quem monta `components` (veja WeekEvent abaixo)
function WeekEventBase({ event, pessoas = [] }) {
  const r = event.resource || {}
  const m = moment(event.start)
  const temFim = event.end && +event.end !== +event.start
  return (
    <div className="h-full overflow-hidden leading-tight">
      {!event.allDay && (
        <div className="text-[10px] font-semibold" style={{ opacity: 0.85 }}>
          {m.format('HH:mm')}{temFim ? ` – ${moment(event.end).format('HH:mm')}` : ''}
        </div>
      )}
      <div className="text-[12px] font-bold clamp2">{event.title}</div>
      {r._tipo === 'google' && r.local && (
        <div className="text-[10px] mt-0.5 truncate" style={{ color: '#6B7180' }}>{r.local}</div>
      )}
      {r._tipo === 'google' && r.meet && (
        <div className="text-[10px] mt-0.5 font-semibold inline-flex items-center gap-1" style={{ opacity: 0.9 }}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg> Meet
        </div>
      )}
      {pessoas.length > 0 && <AvatarStack pessoas={pessoas} size="xs" max={3} className="mt-1" />}
    </div>
  )
}

export default function Calendario() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [tarefas, setTarefas]     = useState([])
  const [conteudos, setConteudos] = useState([])
  const [loading, setLoading]     = useState(true)
  const [date, setDate]           = useState(new Date())
  const [view, setView]           = useState(Views.MONTH)
  const [mostrar, setMostrar]     = useState({ tarefa: true, marketing: true, conteudo: true, google: true })
  const [escopo, setEscopo]       = useState('minhas') // 'minhas' | 'todas'
  const [googleConn, setGoogleConn] = useState(null)
  const [sincronizando, setSincronizando] = useState(false)
  const [googleEvents, setGoogleEvents] = useState([])
  const [loadingGoogle, setLoadingGoogle] = useState(false)
  const [modalEvento, setModalEvento] = useState(null) // null | { data }
  const [detalhe, setDetalhe]     = useState(null)      // null | rbc event
  const [participantesMap, setParticipantesMap] = useState(new Map())
  const [profiles, setProfiles] = useState([])
  const [asideAberta, setAsideAberta] = useState(true)

  useEffect(() => { load() }, [user?.id, date])
  useEffect(() => { getProfiles().then(setProfiles).catch(() => setProfiles([])) }, [])
  const profileById = useMemo(() => new Map(profiles.map(p => [p.id, p])), [profiles])

  // Participantes das tarefas visíveis (avatares nos eventos + painel lateral)
  useEffect(() => {
    if (tarefas.length === 0) { setParticipantesMap(new Map()); return }
    let cancel = false
    fetchParticipantesPorTarefas(tarefas.map(t => t.id)).then(map => { if (!cancel) setParticipantesMap(map) })
    return () => { cancel = true }
  }, [tarefas])

  // Participantes com fallback pro responsável (mesma lógica de Tarefas.jsx —
  // cobre tarefas recorrentes criadas por trigger, que não passam pelo TarefaModal)
  function pessoasDe(resource) {
    if (resource?._tipo !== 'tarefa') return []
    const salvos = participantesMap.get(resource.id)
    if (salvos && salvos.length > 0) return salvos
    const resp = resource.responsavel && profileById.get(resource.responsavel)
    return resp ? [resp] : []
  }
  useEffect(() => { if (user) statusGoogle(user.id).then(setGoogleConn) }, [user?.id])

  // Eventos da Google Agenda na janela visível (recarrega ao navegar)
  const carregarGoogle = useCallback(async () => {
    if (!googleConn) { setGoogleEvents([]); return }
    setLoadingGoogle(true)
    try {
      const timeMin = moment(date).startOf('month').subtract(7, 'days').toISOString()
      const timeMax = moment(date).endOf('month').add(7, 'days').toISOString()
      setGoogleEvents(await listarEventosGoogle(timeMin, timeMax))
    } catch (e) {
      toast.error('Não consegui carregar a Google Agenda: ' + (e.message || ''))
    } finally { setLoadingGoogle(false) }
  }, [googleConn, date])

  useEffect(() => { carregarGoogle() }, [carregarGoogle])

  async function load() {
    setLoading(true)
    // Janela do mês visível (± margem) — evita corte por limite fixo e traz tudo o que aparece.
    const ini = moment(date).startOf('month').subtract(10, 'days')
    const fim = moment(date).endOf('month').add(10, 'days')
    const iniData = ini.format('YYYY-MM-DD')
    const fimData = fim.format('YYYY-MM-DD')
    const [t, c] = await Promise.all([
      supabase.from('tasks').select('id, titulo, status, prioridade, tipo, data_vencimento, hora_vencimento, projeto_id, responsavel')
        .not('data_vencimento', 'is', null).gte('data_vencimento', iniData).lte('data_vencimento', fimData).limit(3000),
      supabase.from('conteudos').select('id, titulo, status, canal, data_publicacao')
        .not('data_publicacao', 'is', null).gte('data_publicacao', ini.toISOString()).lte('data_publicacao', fim.endOf('day').toISOString()).limit(3000),
    ])
    setTarefas((t.data ?? []).map(x => ({ ...x, _tipo: 'tarefa' })))
    setConteudos((c.data ?? []).map(x => ({ ...x, _tipo: 'conteudo' })))
    setLoading(false)
  }

  const events = useMemo(() => {
    const evs = []
    for (const t of tarefas) {
      const isMkt = t.tipo === 'marketing'
      if (isMkt ? !mostrar.marketing : !mostrar.tarefa) continue
      if (escopo === 'minhas' && t.responsavel !== user?.id) continue
      const start = t.hora_vencimento ? new Date(`${t.data_vencimento}T${t.hora_vencimento}`) : new Date(`${t.data_vencimento}T00:00:00`)
      evs.push({ id: `t-${t.id}`, title: t.titulo, start, end: t.hora_vencimento ? new Date(start.getTime() + 3600000) : start, allDay: !t.hora_vencimento, resource: t })
    }
    if (mostrar.conteudo) for (const c of conteudos) {
      const start = new Date(c.data_publicacao)
      evs.push({ id: `c-${c.id}`, title: c.titulo, start, end: start, resource: c })
    }
    if (mostrar.google) for (const g of googleEvents) {
      if (!g.inicio) continue
      const start = g.allDay ? new Date(`${g.inicio}T00:00:00`) : new Date(g.inicio)
      const end = g.allDay ? start : (g.fim ? new Date(g.fim) : start)
      evs.push({ id: `g-${g.id}`, title: g.titulo, start, end, allDay: g.allDay, resource: { ...g, _tipo: 'google' } })
    }
    return evs
  }, [tarefas, conteudos, googleEvents, mostrar, escopo, user?.id])

  // Próximos eventos (de hoje em diante) para o painel lateral
  const proximos = useMemo(() => {
    const ini = moment().startOf('day').toDate()
    return events.filter(e => e.start >= ini).sort((a, b) => a.start - b.start).slice(0, 12)
  }, [events])

  // Abre as visões de tempo já no horário comercial
  const scrollTime = useMemo(() => moment().hour(7).minute(0).second(0).toDate(), [])

  // Resumo do dia (tarefas de hoje, do escopo/filtro atual) para o topo do painel lateral
  const resumoHoje = useMemo(() => {
    const doDia = tarefas.filter(t => isHoje(t.data_vencimento) && (escopo === 'todas' || t.responsavel === user?.id))
    const feitas = doDia.filter(t => t.status === 'concluido').length
    return { total: doDia.length, feitas }
  }, [tarefas, escopo, user?.id])

  // Bloco de cor SÓLIDA no mês (como as referências) + tinta forte na semana/dia
  // (onde o card carrega mais informação e o sólido pesaria). Cor vem por CSS var.
  const eventStyleGetter = useCallback((event) => {
    const cor = ET[etiquetaDe(event.resource)].cor
    const concluida = event.resource._tipo === 'tarefa' && event.resource.status === 'concluido'
    return { style: {
      '--ev': cor, '--ev-tint': cor + '2E', '--ev-tint-strong': cor + '45',
      border: 'none', boxShadow: 'none',
      textDecoration: concluida ? 'line-through' : 'none', opacity: concluida ? 0.55 : 1,
    } }
  }, [])

  // Mês fica só com o texto (denso, escaneável — é a força dessa visão).
  // Avatar aparece na semana/dia e nos painéis, onde tem espaço de verdade.
  const EventComponent = useCallback(({ event }) => (
    <div className="truncate">{event.title}</div>
  ), [])

  // WeekEventBase injetado com as pessoas já resolvidas por closure (visões Semana/Dia)
  const WeekEvent = useCallback(({ event }) => <WeekEventBase event={event} pessoas={pessoasDe(event.resource)} />, [participantesMap, profileById])

  // Reagendar arrastando (só tarefas — conteúdo/Google não são editáveis por aqui)
  const podeArrastar = useCallback((event) => event.resource?._tipo === 'tarefa', [])
  const onEventDrop = useCallback(async ({ event, start, end, isAllDay }) => {
    const r = event.resource
    if (r?._tipo !== 'tarefa') return
    const novaData = moment(start).format('YYYY-MM-DD')
    const novaHora = isAllDay ? null : moment(start).format('HH:mm:ss')
    setTarefas(prev => prev.map(t => t.id === r.id ? { ...t, data_vencimento: novaData, hora_vencimento: novaHora } : t))
    const { error } = await supabase.from('tasks').update({ data_vencimento: novaData, hora_vencimento: novaHora }).eq('id', r.id)
    if (error) { toast.error('Não consegui reagendar.'); load() }
    else toast.success(`Reagendado para ${moment(start).format('DD/MM')}${novaHora ? ' às ' + novaHora.slice(0, 5) : ''}`)
  }, [])

  function navegarItem(resource) {
    if (resource._tipo === 'tarefa') navigate(`/tarefas?tarefa=${resource.id}`)
    else if (resource._tipo === 'conteudo') navigate(`/marketing?conteudo=${resource.id}`)
  }

  async function sincronizarGoogle() {
    setSincronizando(true)
    try {
      const { data, error } = await supabase.functions.invoke('google-calendar-sync', { body: {} })
      if (error) { let m = error.message; try { const j = await error.context?.json?.(); if (j?.error) m = j.error } catch { /* noop */ } throw new Error(m) }
      if (data?.error) throw new Error(data.error)
      toast.success(`Sincronizado com a Google Agenda: ${data?.sincronizados ?? 0} evento(s).`)
    } catch (e) { toast.error(e.message || 'Falha ao sincronizar.') }
    finally { setSincronizando(false) }
  }

  const Chip = ({ ativo, cor, label, onClick }) => (
    <button onClick={onClick}
      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition-all ${ativo ? 'border-transparent text-text-primary' : 'border-border text-gray opacity-60'}`}
      style={ativo ? { background: `${cor}14` } : {}}>
      <span className="w-2.5 h-2.5 rounded-full" style={{ background: cor }} /> {label}
    </button>
  )

  return (
    <div className="space-y-5">
      {/* Cabeçalho */}
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-display font-bold text-xl flex items-center gap-2">
            <span className="text-blue"><svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg></span>
            Calendário
          </h2>
          <p className="text-sm text-gray">Tarefas, conteúdos e seus eventos do Google num só lugar.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {googleConn && (
            <button className="btn-primary text-[13px] flex items-center gap-1.5" onClick={() => setModalEvento({ data: null })}>
              <span className="text-base leading-none">＋</span> Novo evento
            </button>
          )}
          {googleConn && (
            <button className="btn-secondary text-[13px] flex items-center gap-1.5" onClick={sincronizarGoogle} disabled={sincronizando}>
              <svg width="14" height="14" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>
              {sincronizando ? 'Sincronizando…' : 'Sincronizar'}
            </button>
          )}
        </div>
      </div>

      {/* Filtros */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex items-center rounded-full border border-border overflow-hidden">
          {[['minhas', 'Minhas tarefas'], ['todas', 'Todas']].map(([v, label]) => (
            <button key={v} onClick={() => setEscopo(v)}
              className={`px-3 py-1 text-[11px] font-semibold transition-colors ${escopo === v ? 'bg-blue text-white' : 'text-gray hover:text-text-primary'}`}>
              {label}
            </button>
          ))}
        </div>
        <span className="w-px h-5 bg-border" />
        <Chip ativo={mostrar.tarefa} cor={ET.tarefa.cor} label="Tarefas" onClick={() => setMostrar(m => ({ ...m, tarefa: !m.tarefa }))} />
        <Chip ativo={mostrar.marketing} cor={ET.marketing.cor} label="Marketing" onClick={() => setMostrar(m => ({ ...m, marketing: !m.marketing }))} />
        <Chip ativo={mostrar.conteudo} cor={ET.agendado.cor} label="Conteúdos" onClick={() => setMostrar(m => ({ ...m, conteudo: !m.conteudo }))} />
        {googleConn && (
          <Chip ativo={mostrar.google} cor={ET.google.cor} label={`Google${loadingGoogle ? ' …' : ''}`} onClick={() => setMostrar(m => ({ ...m, google: !m.google }))} />
        )}
      </div>

      {/* Grade + painel.
          `minmax(0,1fr)` e não `1fr`: um track de grid tem min-width:auto implícito,
          então ele NÃO encolhe abaixo do min-content do conteúdo. Os títulos dos
          eventos são white-space:nowrap (CSS do react-big-calendar), o que dava um
          min-content de ~1800px — o calendário vazava a janela inteira em vez de
          espremer. Medido: janela 1280 → main 1012, calendário 1755, vazamento 1165.

          Abaixo de 2xl o painel desce para baixo em vez de roubar 320px de largura.
          Com ele ao lado numa janela de 1024, a coluna do dia ficava com 43px e o
          evento virava uma letra só. */}
      <div className="grid grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_auto] gap-5 items-start">
        {loading ? <div className="card animate-pulse" style={{ height: view === Views.MONTH ? 740 : 600 }} /> : (
          <div className="card p-6">
            <style>{`
              .cal-wrap .rbc-calendar { background: transparent; color: #11121A; font-family: 'Inter', sans-serif; }
              .cal-wrap .rbc-month-view, .cal-wrap .rbc-time-view, .cal-wrap .rbc-agenda-view { border: 1px solid #ECEDF5; border-radius: 18px; overflow: hidden; background: #fff; }
              .cal-wrap .rbc-month-header { background: #F6F7FD; }
              .cal-wrap .rbc-header { border-color: #EEF0F8; color: #6B7180; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: .07em; padding: 13px 6px; }
              .cal-wrap .rbc-header + .rbc-header { border-left: none; }
              .cal-wrap .rbc-month-view { display: flex; flex-direction: column; }
              .cal-wrap .rbc-month-row { border-color: #F0F1F8; min-height: 112px; flex: 1 1 0; }
              .cal-wrap .rbc-day-bg + .rbc-day-bg { border-color: #F0F1F8; }
              .cal-wrap .rbc-month-row + .rbc-month-row { border-color: #F0F1F8; }
              .cal-wrap .rbc-off-range-bg { background: #FBFBFD; }
              .cal-wrap .rbc-off-range .rbc-button-link { color: #D5D8E4; }
              .cal-wrap .rbc-date-cell { text-align: right; padding: 9px 11px 0; font-size: 13px; }
              .cal-wrap .rbc-date-cell .rbc-button-link { color: #4B4F63; font-weight: 600; }
              .cal-wrap .rbc-now .rbc-button-link { background: #2222FF; color: #fff; border-radius: 999px; min-width: 25px; height: 25px; display: inline-flex; align-items: center; justify-content: center; padding: 0 6px; box-shadow: 0 3px 8px rgba(34,34,255,.35); }
              .cal-wrap .rbc-today { background: #2222FF0A; }
              .cal-wrap .rbc-row-segment { padding: 0 6px 4px; }
              .cal-wrap .rbc-event, .cal-wrap .rbc-event:focus { outline: none; cursor: pointer; box-shadow: none; }
              .cal-wrap .rbc-event:hover { filter: brightness(0.96); transform: translateY(-0.5px); }
              .cal-wrap .rbc-show-more { color: #2222FF; font-size: 11px; font-weight: 700; background: transparent; margin-left: 6px; }
              .cal-wrap .rbc-time-header, .cal-wrap .rbc-time-content { border-color: #F0F1F8; }
              .cal-wrap .rbc-time-content > * + * > *, .cal-wrap .rbc-day-slot .rbc-time-slot { border-color: #F4F5FA; }
              .cal-wrap .rbc-time-slot .rbc-label { color: #9AA1B5; font-size: 11px; }
              .cal-wrap .rbc-agenda-view table.rbc-agenda-table { border-color: #F0F1F8; }
              .cal-wrap .rbc-agenda-view td, .cal-wrap .rbc-agenda-view th { border-color: #F4F5FA; color: #11121A; }
              .cal-wrap .rbc-current-time-indicator { background: #EF4444; height: 2.5px; box-shadow: 0 0 0 1px #fff; }
              .cal-wrap .rbc-timeslot-group { min-height: 58px; }
              .cal-wrap .rbc-time-header-cell .rbc-header { padding: 9px 4px; text-transform: none; letter-spacing: 0; color: #6B7180; }
              .cal-wrap .rbc-time-header-cell .rbc-today .rbc-button-link { color: #2222FF; font-weight: 700; }
              .cal-wrap .rbc-time-header-cell .rbc-today { background: #2222FF0A; border-radius: 8px 8px 0 0; }
              .cal-wrap .rbc-time-gutter .rbc-timeslot-group { border-color: #F4F5FA; }
              .cal-wrap .rbc-label { color: #9AA1B5; font-size: 11px; }
              .cal-wrap .clamp2 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

              /* Eventos — bloco sólido no mês (compacto, denso), tintado forte na semana/dia */
              .cal-wrap .rbc-month-view .rbc-event {
                background: var(--ev); color: #fff; border-radius: 6px; padding: 2px 7px;
                font-size: 11px; font-weight: 700; box-shadow: 0 1px 2px rgba(17,18,26,.12);
                overflow: hidden; max-width: 100%;
              }
              .cal-wrap .rbc-row-segment { overflow: hidden; }
              .cal-wrap .rbc-time-view .rbc-event, .cal-wrap .rbc-agenda-view .rbc-event {
                background: var(--ev-tint-strong); color: var(--ev); border: none; border-left: 4px solid var(--ev);
                border-radius: 12px; padding: 6px 10px 6px 9px; box-shadow: none; overflow: hidden;
              }
              .cal-wrap .rbc-time-view .rbc-event-label { display: none; }

              /* Painel empilhado abaixo de 2xl. A largura e a altura vêm de style inline
                 (são animadas ao retrair), então aqui precisa de !important para vencer. */
              @media (max-width: 1535px) {
                .cal-aside { width: 100% !important; max-height: 360px !important; }
                /* Recolhido e deitado, o rótulo vertical viraria uma coluna de letras. */
                .cal-aside .cal-aside-rail { flex-direction: row; height: auto; gap: 10px; }
                .cal-aside .cal-aside-rotulo { writing-mode: horizontal-tb !important; }
              }
            `}</style>
            {/* Mês precisa de mais altura: 6 linhas × 112px + cabeçalho não cabem em 600px —
                fixar baixo demais é o que espremia as linhas (flex redistribuía o déficit). */}
            <div className="cal-wrap" style={{ height: view === Views.MONTH ? 740 : 600 }}>
              <DnDCalendar
                localizer={localizer}
                culture="pt-BR"
                events={events}
                startAccessor="start"
                endAccessor="end"
                date={date}
                view={view}
                onNavigate={setDate}
                onView={setView}
                views={['month', 'week', 'day', 'agenda']}
                onSelectEvent={(e) => setDetalhe(e)}
                selectable={!!googleConn}
                onSelectSlot={(slot) => { if (googleConn) setModalEvento({ data: moment(slot.start).format('YYYY-MM-DD') }) }}
                eventPropGetter={eventStyleGetter}
                components={{ event: EventComponent, week: { event: WeekEvent }, day: { event: WeekEvent }, toolbar: CalendarToolbar }}
                step={30}
                timeslots={2}
                scrollToTime={scrollTime}
                formats={calFormats}
                popup
                messages={{ showMore: (t) => `+${t} mais` }}
                draggableAccessor={podeArrastar}
                onEventDrop={onEventDrop}
                resizable={false}
              />
            </div>
          </div>
        )}

        {/* Painel "Próximos eventos" — ao lado a partir de 2xl, empilhado abaixo antes disso.
            A largura vem inline (é animada ao retrair), então o modo empilhado precisa
            de !important no CSS lá em cima para vencer o inline. */}
        <aside
          className="cal-aside card p-0 overflow-hidden flex flex-col shrink-0 transition-[width] duration-300 ease-out"
          style={{ width: asideAberta ? 320 : 56, maxHeight: view === Views.MONTH ? 780 : 640 }}
        >
          {asideAberta ? (
            <>
              {resumoHoje.total > 0 && (
                <div className="px-4 py-3 border-b border-border">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] text-gray">Hoje · {resumoHoje.feitas} de {resumoHoje.total} concluídas</span>
                    <span className="text-[12px] font-bold" style={{ color: resumoHoje.feitas === resumoHoje.total ? '#19C37D' : '#2222FF' }}>
                      {Math.round((resumoHoje.feitas / resumoHoje.total) * 100)}%
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-2 overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{
                      width: `${Math.round((resumoHoje.feitas / resumoHoje.total) * 100)}%`,
                      background: resumoHoje.feitas === resumoHoje.total ? '#19C37D' : '#2222FF',
                    }} />
                  </div>
                </div>
              )}
              <div className="px-4 py-3.5 border-b border-border flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-[15px]">Próximos eventos</h3>
                  <p className="text-[11px] text-gray mt-0.5">O que vem por aí</p>
                </div>
                <button onClick={() => setAsideAberta(false)} title="Recolher painel" aria-label="Recolher painel"
                  className="shrink-0 w-7 h-7 rounded-full border border-border flex items-center justify-center text-gray hover:text-blue hover:border-blue/40 transition-colors text-sm leading-none">
                  ›
                </button>
              </div>
              <div className="overflow-y-auto p-2 flex-1">
                {proximos.length === 0 ? (
                  <div className="text-center text-[12px] text-gray py-10 px-4">Nada agendado por enquanto.</div>
                ) : proximos.map(ev => {
                  const cor = ET[etiquetaDe(ev.resource)].cor
                  const m = moment(ev.start)
                  const pessoas = pessoasDe(ev.resource)
                  return (
                    <button key={ev.id} onClick={() => setDetalhe(ev)}
                      className="w-full text-left flex items-center gap-3 p-2.5 rounded-xl hover:bg-surface-2 hover:shadow-sm transition-all">
                      <div className="shrink-0 w-12 rounded-xl flex flex-col items-center justify-center py-2" style={{ background: `${cor}1F` }}>
                        <span className="text-[16px] font-bold leading-none" style={{ color: cor }}>{m.format('DD')}</span>
                        <span className="text-[9px] font-bold uppercase mt-0.5" style={{ color: cor }}>{mesNome(ev.start, true)}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] font-semibold text-text-primary truncate">{ev.title}</div>
                        <div className="text-[11px] text-gray flex items-center gap-1.5 mt-0.5 truncate">
                          <span>{ev.allDay ? 'Dia inteiro' : m.format('HH:mm')}</span>
                          <span className="w-1 h-1 rounded-full bg-gray/50" />
                          <span className="truncate">{ET[etiquetaDe(ev.resource)].label}</span>
                        </div>
                      </div>
                      {pessoas.length > 0 && <AvatarStack pessoas={pessoas} size="sm" max={3} />}
                    </button>
                  )
                })}
              </div>
            </>
          ) : (
            <button onClick={() => setAsideAberta(true)} title="Mostrar próximos eventos" aria-label="Mostrar próximos eventos"
              className="cal-aside-rail w-full h-full flex flex-col items-center gap-3 pt-4 pb-4 hover:bg-surface-2/60 transition-colors">
              <span className="w-7 h-7 rounded-full border border-border flex items-center justify-center text-gray text-sm leading-none">‹</span>
              {proximos.length > 0 && (
                <span className="min-w-[20px] h-5 px-1 rounded-full bg-blue text-white text-[10px] font-bold flex items-center justify-center">
                  {proximos.length}
                </span>
              )}
              <span className="cal-aside-rotulo text-[10px] font-bold text-gray tracking-wider" style={{ writingMode: 'vertical-rl' }}>PRÓXIMOS</span>
            </button>
          )}
        </aside>
      </div>

      {modalEvento && (
        <EventoModal
          open
          dataInicial={modalEvento.data}
          onClose={() => setModalEvento(null)}
          onCreated={carregarGoogle}
        />
      )}

      {detalhe && (
        <EventoDetalheModal
          open
          evento={detalhe}
          cor={ET[etiquetaDe(detalhe.resource)].cor}
          label={ET[etiquetaDe(detalhe.resource)].label}
          onClose={() => setDetalhe(null)}
          onAbrirItem={navegarItem}
        />
      )}
    </div>
  )
}
