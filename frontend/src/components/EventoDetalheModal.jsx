/**
 * EventoDetalheModal.jsx — mostra os detalhes de um evento do calendário
 * dentro do app (em vez de redirecionar). Para eventos do Google traz botões
 * "Entrar no Meet" e "Abrir no Google Calendar"; para tarefa/conteúdo, abre o item.
 */
import Modal from './Modal.jsx'
import moment from 'moment'
import 'moment/locale/pt-br'

moment.locale('pt-br')

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

function quando(ev) {
  const ini = moment(ev.start)
  if (ev.allDay) return cap(ini.format('dddd, D [de] MMMM'))
  const temFim = ev.end && +ev.end !== +ev.start
  const base = ini.format('dddd, D [de] MMMM · HH:mm')
  return cap(temFim ? `${base} – ${moment(ev.end).format('HH:mm')}` : base)
}

function Linha({ icon, children }) {
  return (
    <div className="flex items-start gap-2.5 text-[13px] text-text-primary">
      <span className="text-gray mt-0.5 shrink-0">{icon}</span>
      <span className="min-w-0">{children}</span>
    </div>
  )
}

const IcClock = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
const IcPin = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 12-9 12s-9-5-9-12a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
const IcUser = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
const IcText = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="14" y2="17"/></svg>
const IcVideo = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
const IcExternal = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>

export default function EventoDetalheModal({ open, evento, cor, label, onClose, onAbrirItem }) {
  if (!evento) return null
  const r = evento.resource || {}
  const tipo = r._tipo
  const abrir = (url) => window.open(url, '_blank', 'noopener,noreferrer')

  return (
    <Modal open={open} onClose={onClose} title="Detalhes do evento" size="md"
      footer={
        <>
          {tipo === 'google' && r.meet && (
            <button className="btn-primary flex items-center gap-2" onClick={() => abrir(r.meet)}>
              {IcVideo} Entrar no Meet
            </button>
          )}
          {tipo === 'google' && r.htmlLink && (
            <button className="btn-secondary flex items-center gap-1.5" onClick={() => abrir(r.htmlLink)}>
              {IcExternal} Abrir no Google
            </button>
          )}
          {tipo === 'tarefa' && (
            <button className="btn-primary" onClick={() => { onAbrirItem?.(r); onClose?.() }}>Abrir tarefa</button>
          )}
          {tipo === 'conteudo' && (
            <button className="btn-primary" onClick={() => { onAbrirItem?.(r); onClose?.() }}>Abrir conteúdo</button>
          )}
        </>
      }
    >
      <div className="space-y-4">
        {/* Etiqueta + título */}
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full mb-2"
            style={{ background: `${cor}18`, color: cor }}>
            <span className="w-2 h-2 rounded-full" style={{ background: cor }} /> {label}
          </span>
          <h3 className="font-display font-bold text-lg leading-snug" style={{ color: '#11121A' }}>
            {evento.title || '(sem título)'}
          </h3>
        </div>

        <div className="space-y-2.5 border-t border-border pt-3">
          <Linha icon={IcClock}>{quando(evento)}</Linha>
          {tipo === 'google' && r.local && <Linha icon={IcPin}>{r.local}</Linha>}
          {tipo === 'google' && r.organizador && <Linha icon={IcUser}>{r.organizador}</Linha>}
          {tipo === 'tarefa' && (
            <Linha icon={IcText}>
              Status: {r.status ?? '—'}{r.prioridade ? ` · Prioridade: ${r.prioridade}` : ''}
            </Linha>
          )}
          {tipo === 'conteudo' && (
            <Linha icon={IcText}>
              {r.canal ? `Canal: ${r.canal}` : ''}{r.canal && r.status ? ' · ' : ''}{r.status ? `Status: ${r.status}` : ''}
            </Linha>
          )}
          {tipo === 'google' && r.descricao && (
            <div className="text-[13px] text-gray whitespace-pre-wrap bg-surface-2 rounded-lg p-3 max-h-40 overflow-y-auto">
              {r.descricao}
            </div>
          )}
        </div>

        {tipo === 'google' && r.meet && (
          <div className="text-[11px] text-gray break-all">
            {r.meet}
          </div>
        )}
      </div>
    </Modal>
  )
}
