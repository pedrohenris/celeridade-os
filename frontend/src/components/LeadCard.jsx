// Card de lead no pipeline — drag-and-drop HTML5
// Props: lead, deal (opcional), onClick, onDragStart, onDragEnd, dragging

import { calcLeadScore, scoreColor } from '../lib/leadScore.js'
import { abrirWhatsappLead } from '../lib/whatsappLead.js'
import { useAuth } from '../hooks/useAuth.jsx'
import { dealEmRisco } from '../lib/salesIntelligence.js'
import LinksContato from './LinksContato.jsx'
import RegistrarToque from './RegistrarToque.jsx'

const temperaturaStyle = {
  frio: 'bg-blue/15 text-blue-light border-blue/30',
  morno: 'bg-yellow/15 text-yellow border-yellow/30',
  quente: 'bg-red/15 text-red border-red/30',
}

const tempLabel = { frio: 'Frio', morno: 'Morno', quente: 'Quente' }

// Único produto vendável hoje: Growth Tech. Produtos legados (registros antigos)
// caem no estilo neutro do fallback — mantêm o nome legível, sem cor de destaque.
const produtoColor = {
  'GROWTH TECH': 'bg-blue/15 text-blue-light',
}

function fmtBRLCompact(v) {
  const n = Number(v || 0)
  if (n >= 1_000_000) return `R$ ${(n / 1_000_000).toFixed(1).replace('.', ',')}M`
  if (n >= 1_000) return `R$ ${(n / 1_000).toFixed(0)}k`
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n)
}

export default function LeadCard({ lead, deal, onClick, onDragStart, onDragEnd, dragging, onLixeira, onContextMenu }) {
  const { profile } = useAuth()
  const score = calcLeadScore(lead, deal)
  const color = scoreColor(score)
  const risco = dealEmRisco(lead, deal)

  return (
    <div
      draggable
      onContextMenu={(e) => { if (!onContextMenu) return; e.preventDefault(); onContextMenu(e, lead) }}
      onDragStart={(e) => onDragStart?.(e, lead)}
      onDragEnd={onDragEnd}
      onClick={() => onClick?.(lead)}
      className={[
        'group relative cursor-pointer select-none',
        'lead-glass rounded-card p-3 transition-all',
        dragging ? 'opacity-40' : '',
      ].join(' ')}
    >
      {/* Jogar na lixeira (aparece no hover) — leads sem resposta */}
      {onLixeira && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onLixeira(lead) }}
          title="Jogar na lixeira (sem resposta em nenhum follow)"
          className="absolute top-1 right-1 z-10 opacity-0 group-hover:opacity-100 transition-opacity text-gray hover:text-red p-1 rounded-md bg-surface-2 hover:bg-red/10 shadow-sm"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6" />
            <line x1="10" y1="11" x2="10" y2="17" /><line x1="14" y1="11" x2="14" y2="17" />
          </svg>
        </button>
      )}
      {/* topo: temperatura + score + valor */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className={`badge border ${temperaturaStyle[lead.temperatura] ?? temperaturaStyle.frio}`}>
          {tempLabel[lead.temperatura] ?? lead.temperatura}
        </span>
        <div className="flex items-center gap-1.5">
          {/* Badge de risco */}
          {risco.risco && (
            <span
              title={`Em risco: ${risco.motivo}`}
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none"
              style={{ background: '#FEF2F2', color: '#FF4D6D', border: '1px solid #FCA5A5' }}
            >
              ⚠
            </span>
          )}
          {/* Score badge */}
          <span
            title={`Score: ${score}/100`}
            className="text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none"
            style={{ background: `${color}22`, color, border: `1px solid ${color}44` }}
          >
            {score}
          </span>
          {deal?.valor ? (
            <span className="badge bg-green/15 text-green">{fmtBRLCompact(deal.valor)}</span>
          ) : null}
        </div>
      </div>

      {/* nome + empresa */}
      <h4 className="text-[13px] font-medium leading-snug line-clamp-1">{lead.nome}</h4>
      {lead.empresa && (
        <p className="text-[11px] text-gray line-clamp-1 mt-0.5">{lead.empresa}</p>
      )}

      {/* contato rápido */}
      {(lead.telefone || lead.email) && (
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          {lead.telefone && (
            <span className="text-[10px] text-gray flex items-center gap-1" title={lead.telefone}>
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81 19.79 19.79 0 01.06 1.18 2 2 0 012 0h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 7.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 14.92v2z" />
              </svg>
              <span className="line-clamp-1 max-w-[80px]">{lead.telefone}</span>
            </span>
          )}
          {lead.email && (
            <span className="text-[10px] text-gray flex items-center gap-1" title={lead.email}>
              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" /><polyline points="22,6 12,13 2,6" />
              </svg>
              <span className="line-clamp-1 max-w-[100px]">{lead.email}</span>
            </span>
          )}
        </div>
      )}

      {/* Links (site / redes) */}
      {(lead.website || lead.instagram || lead.linkedin) && (
        <div className="mt-1.5" onClick={e => e.stopPropagation()}>
          <LinksContato site={lead.website} instagram={lead.instagram} linkedin={lead.linkedin} />
        </div>
      )}

      {/* produto + origem + WhatsApp */}
      <div className="flex items-center gap-2 mt-2 flex-wrap">
        {deal?.produto && (
          <span className={`badge ${produtoColor[String(deal.produto).toUpperCase()] ?? 'bg-white/10 text-gray'}`}>
            {deal.produto}
          </span>
        )}
        {lead.origem && <span className="text-[10px] text-gray">via {lead.origem}</span>}

        {/* Registrar toque — fica junto do WhatsApp porque é ali que o toque acontece */}
        <div className="ml-auto">
          <RegistrarToque lead={lead} compacto />
        </div>

        {/* Botão WhatsApp — abre o WhatsApp Web já com a mensagem do nicho preenchida */}
        {(lead.telefone || lead.whatsapp) && (
          <button
            type="button"
            onClick={e => { e.stopPropagation(); abrirWhatsappLead(lead, { seuNome: profile?.nome }) }}
            title="Abrir no WhatsApp (app do desktop) com a mensagem pronta"
            className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full transition-colors"
            style={{ background: '#25D36622', color: '#25D366', border: '1px solid #25D36644' }}
          >
            <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
              <path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.549 4.118 1.51 5.853L.057 23.37a.75.75 0 00.927.928l5.517-1.454A11.95 11.95 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.75a9.727 9.727 0 01-4.963-1.362l-.353-.21-3.676.968.984-3.595-.23-.37A9.72 9.72 0 012.25 12C2.25 6.614 6.614 2.25 12 2.25S21.75 6.614 21.75 12 17.386 21.75 12 21.75z"/>
            </svg>
            WhatsApp
          </button>
        )}
      </div>
    </div>
  )
}
