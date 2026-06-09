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
        .rbc-calendar { background: transparent; color: #13203f; font-family: 'Inter', sans-serif; }
        .rbc-header { background: #f4f6fc; border-color: #e6e8f0; color: #6b7280; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: .03em; padding: 8px 4px; }
        .rbc-month-view, .rbc-agenda-view, .rbc-time-view { border-color: #e6e8f0; border-radius: 10px; overflow: hidden; }
        .rbc-day-bg { border-color: #eef0f6; }
        .rbc-month-row + .rbc-month-row { border-color: #eef0f6; }
        .rbc-off-range-bg { background: #f8f9fc; }
        .rbc-off-range { color: #c2c7d6; }
        .rbc-today { background: #2440ff0d; }
        .rbc-toolbar { margin-bottom: 14px; gap: 4px; }
        .rbc-toolbar button { color: #13203f; background: #fff; border: 1px solid #e6e8f0; border-radius: 8px; padding: 5px 12px; font-size: 12px; font-weight: 500; cursor: pointer; transition: all .15s; }
        .rbc-toolbar button:hover { background: #f4f6fc; border-color: #2440ff55; color: #2440ff; }
        .rbc-toolbar button.rbc-active, .rbc-toolbar button.rbc-active:hover { background: #2440ff; border-color: #2440ff; color: #fff; }
        .rbc-toolbar .rbc-toolbar-label { font-weight: 700; font-size: 16px; color: #13203f; }
        .rbc-date-cell { color: #6b7280; font-size: 11px; padding: 4px 6px; }
        .rbc-date-cell.rbc-now { color: #2440ff; font-weight: 700; }
        .rbc-event { cursor: pointer; }
        .rbc-event.rbc-selected { box-shadow: 0 0 0 2px #2440ff44; }
        .rbc-show-more { color: #2440ff; font-size: 10px; font-weight: 600; }
        .rbc-time-content, .rbc-time-header-content, .rbc-timeslot-group { border-color: #eef0f6; }
        .rbc-current-time-indicator { background: #2440ff; }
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
