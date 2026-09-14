/**
 * LeadsTabela.jsx — visão do pipeline em formato lista (estilo planilha, igual ao RH).
 * Read-only; clique na linha (ou "abrir") abre o lead. Respeita os filtros do CRM.
 * Props: leads, dealsByLead, ownerById (id->nome), userId, ultimasAtividades, onLeadClick
 */
import { fmtBRL } from '../lib/formatters'

const tempStyle = {
  frio: 'bg-blue/15 text-blue-light border-blue/30',
  morno: 'bg-yellow/15 text-yellow border-yellow/30',
  quente: 'bg-red/15 text-red border-red/30',
}
const tempLabel = { frio: 'Frio', morno: 'Morno', quente: 'Quente' }
const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '—')

function since(ts) {
  if (!ts) return '—'
  const d = Math.floor((Date.now() - new Date(ts)) / 86400000)
  return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `${d}d`
}

const Th = ({ children, w }) => (
  <th className="text-left px-3 py-2 label-uppercase font-normal whitespace-nowrap" style={w ? { width: w } : undefined}>{children}</th>
)

export default function LeadsTabela({ leads = [], dealsByLead = {}, ownerById = {}, userId, ultimasAtividades = {}, onLeadClick }) {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-[13px]">
        <thead className="text-gray" style={{ background: '#F4F6FA' }}>
          <tr>
            <Th w="240px">Lead</Th>
            <Th w="120px">Etapa</Th>
            <Th w="90px">Temp.</Th>
            <Th w="150px">Responsável</Th>
            <Th w="120px">Valor</Th>
            <Th w="170px">Origem</Th>
            <Th w="100px">Últ. contato</Th>
            <th className="px-3 py-2"></th>
          </tr>
        </thead>
        <tbody>
          {leads.map((l) => {
            const deal = dealsByLead[l.id]
            const owner = l.owner_id ? (l.owner_id === userId ? 'Você' : (ownerById[l.owner_id] ?? '—')) : '—'
            return (
              <tr key={l.id} className="border-t hover:bg-[#E3E9F3] cursor-pointer transition-colors" style={{ borderColor: '#E3E9F3' }} onClick={() => onLeadClick?.(l)}>
                <td className="px-3 py-2">
                  <div className="font-medium text-text-primary truncate max-w-[220px]">{l.nome || '—'}</div>
                  {l.empresa && <div className="text-[11px] text-gray truncate max-w-[220px]">{l.empresa}</div>}
                </td>
                <td className="px-3 py-2"><span className="badge bg-surface-2 border border-border text-gray">{cap(l.status)}</span></td>
                <td className="px-3 py-2"><span className={`badge border ${tempStyle[l.temperatura] ?? tempStyle.frio}`}>{tempLabel[l.temperatura] ?? l.temperatura ?? '—'}</span></td>
                <td className="px-3 py-2 whitespace-nowrap">{owner}</td>
                <td className="px-3 py-2 whitespace-nowrap">{deal?.valor ? <span className="text-green font-semibold">{fmtBRL(deal.valor)}</span> : '—'}</td>
                <td className="px-3 py-2"><div className="truncate max-w-[170px] text-gray" title={l.origem || ''}>{l.origem || '—'}</div></td>
                <td className="px-3 py-2 whitespace-nowrap text-gray">{since(ultimasAtividades[l.id] ?? l.created_at)}</td>
                <td className="px-3 py-2 text-right">
                  <button className="text-[12px] text-blue-light hover:underline" onClick={(e) => { e.stopPropagation(); onLeadClick?.(l) }}>abrir</button>
                </td>
              </tr>
            )
          })}
          {leads.length === 0 && (
            <tr><td colSpan="8" className="px-3 py-8 text-center text-gray text-sm">Nenhum lead com os filtros atuais.</td></tr>
          )}
        </tbody>
      </table>
    </div>
  )
}
