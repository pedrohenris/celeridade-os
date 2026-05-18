import { useEffect, useState, useCallback } from 'react'
import { Calendar, momentLocalizer, Views } from 'react-big-calendar'
import moment from 'moment'
import 'moment/locale/pt-br'
import 'react-big-calendar/lib/css/react-big-calendar.css'
import { supabase } from '../lib/supabase'
import CanalIcon from './CanalIcon.jsx'

moment.locale('pt-br')
const localizer = momentLocalizer(moment)

const CANAL_COLOR = {
  instagram: '#E1306C',
  linkedin:  '#0A66C2',
  youtube:   '#FF0000',
  tiktok:    '#010101',
  blog:      '#FFD000',
}

function CalendarioConteudo({ onEventClick, refreshKey }) {
  const [conteudos, setConteudos] = useState([])
  const [loading, setLoading]     = useState(true)
  const [date, setDate]           = useState(new Date())
  const [view, setView]           = useState(Views.MONTH)

  useEffect(() => { load() }, [refreshKey])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('conteudos')
      .select('id, titulo, tipo, canal, status, data_publicacao, google_calendar_event_id')
      .not('data_publicacao', 'is', null)
      .order('data_publicacao')
    setLoading(false)
    setConteudos(data ?? [])
  }

  const events = conteudos.map(c => ({
    id:    c.id,
    title: c.titulo,
    start: new Date(c.data_publicacao),
    end:   new Date(c.data_publicacao),
    resource: c,
  }))

  const eventStyleGetter = useCallback((event) => {
    const cor = CANAL_COLOR[event.resource?.canal] ?? '#2222FF'
    return {
      style: {
        backgroundColor: cor + '22',
        border: `1px solid ${cor}55`,
        color: cor,
        borderRadius: '6px',
        fontSize: '11px',
        padding: '2px 6px',
      }
    }
  }, [])

  const EventComponent = useCallback(({ event }) => (
    <div className="flex items-center gap-1 truncate">
      {event.resource?.canal && (
        <CanalIcon canal={event.resource.canal} size={10} />
      )}
      {event.resource?.google_calendar_event_id && (
        <span title="Sincronizado com Google Agenda" className="shrink-0 text-[9px]">📅</span>
      )}
      <span className="truncate">{event.title}</span>
    </div>
  ), [])

  if (loading) return <div className="card h-[500px] animate-pulse" />

  return (
    <div className="card p-4" style={{ height: 600 }}>
      <style>{`
        .rbc-calendar { background: transparent; color: #e2e2e2; font-family: 'DM Sans', sans-serif; }
        .rbc-header { background: #18181A; border-color: #2a2a2e; color: #888; font-size: 11px; padding: 8px 4px; }
        .rbc-month-view, .rbc-agenda-view { border-color: #2a2a2e; }
        .rbc-day-bg { border-color: #2a2a2e; }
        .rbc-off-range-bg { background: #0f0f11; }
        .rbc-today { background: #2222FF11; }
        .rbc-toolbar { margin-bottom: 12px; }
        .rbc-toolbar button { color: #e2e2e2; background: #18181A; border: 1px solid #2a2a2e; border-radius: 8px; padding: 4px 10px; font-size: 12px; cursor: pointer; transition: all .15s; }
        .rbc-toolbar button:hover { background: #2222FF22; border-color: #2222FF88; color: #fff; }
        .rbc-toolbar button.rbc-active { background: #2222FF; border-color: #2222FF; color: #fff; }
        .rbc-toolbar .rbc-toolbar-label { font-family: 'Syne', sans-serif; font-weight: 700; font-size: 15px; color: #fff; }
        .rbc-date-cell { color: #888; font-size: 11px; padding: 4px 6px; }
        .rbc-date-cell.rbc-now { color: #2222FF; font-weight: 700; }
        .rbc-event { cursor: pointer; }
        .rbc-show-more { color: #2222FF; font-size: 10px; }
      `}</style>
      <Calendar
        localizer={localizer}
        events={events}
        startAccessor="start"
        endAccessor="end"
        date={date}
        view={view}
        onNavigate={setDate}
        onView={setView}
        onSelectEvent={(event) => onEventClick?.(event.resource)}
        eventPropGetter={eventStyleGetter}
        components={{ event: EventComponent }}
        messages={{
          next: '→',
          previous: '←',
          today: 'Hoje',
          month: 'Mês',
          week: 'Semana',
          day: 'Dia',
          agenda: 'Agenda',
          showMore: (total) => `+${total} mais`,
        }}
      />
    </div>
  )
}

export default CalendarioConteudo
