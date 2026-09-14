import { converterProspectParaLead } from '../lib/prospectToLead'
import { toast } from '../lib/toast'
import LinksContato from './LinksContato.jsx'

const statusBadge = {
  novo: 'bg-surface-2 text-gray',
  contatado: 'bg-blue/15 text-blue-light',
  respondeu: 'bg-yellow/15 text-yellow',
  qualificado: 'bg-green/15 text-green',
  descartado: 'bg-red/15 text-red',
  convertido: 'bg-green/15 text-green',
}

const statusLabel = {
  novo: 'Novo',
  contatado: 'Contatado',
  respondeu: 'Respondeu',
  qualificado: 'Qualificado',
  descartado: 'Descartado',
  convertido: 'Convertido',
}

// Tabela de prospects com ações inline
// Props: prospects[], onEdit(p), onChange()
export default function ProspectsTabela({ prospects, onEdit, onChange }) {
  async function handleConverter(p) {
    if (!confirm(`Converter "${p.nome}" em lead no CRM?`)) return
    try {
      await converterProspectParaLead(p)
      toast.success('Prospect convertido em lead! Veja no CRM.')
      onChange?.()
    } catch (e) {
      toast.error(e.message)
    }
  }

  if (prospects.length === 0) {
    return (
      <div className="card p-8 text-center text-sm text-gray">
        Nenhum prospect neste filtro.
      </div>
    )
  }

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="text-gray" style={{ background: '#F4F6FA' }}>
            <tr>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Nome</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Empresa</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Segmento</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Origem</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Contato</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Links</th>
              <th className="text-center px-4 py-2.5 label-uppercase font-normal">Status</th>
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Ações</th>
            </tr>
          </thead>
          <tbody>
            {prospects.map((p) => {
              const isConvertido = p.status === 'convertido'
              const isDescartado = p.status === 'descartado'
              return (
                <tr key={p.id} className="border-t hover:bg-[#E3E9F3] transition-colors" style={{ borderColor: '#E3E9F3' }}>
                  <td className="px-4 py-3 text-white">{p.nome}</td>
                  <td className="px-4 py-3 text-gray">{p.empresa ?? '—'}</td>
                  <td className="px-4 py-3 text-gray">{p.segmento ?? '—'}</td>
                  <td className="px-4 py-3">
                    {p.origem
                      ? <span className="badge bg-purple/10 text-purple text-[11px]">{p.origem}</span>
                      : <span className="text-gray text-[12px]">—</span>}
                    {p.created_at && (
                      <div className="text-[10px] text-gray mt-1">
                        {new Date(p.created_at).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' })}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray">
                    {p.email && <div className="text-[12px]">{p.email}</div>}
                    {p.telefone && <div className="text-[11px]">{p.telefone}</div>}
                    {!p.email && !p.telefone && '—'}
                  </td>
                  <td className="px-4 py-3">
                    <LinksContato site={p.website} instagram={p.instagram} linkedin={p.linkedin} />
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`badge ${statusBadge[p.status] ?? 'bg-surface-2 text-gray'}`}>
                      {statusLabel[p.status] ?? p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-3">
                      <button
                        onClick={() => onEdit?.(p)}
                        className="text-[12px] text-gray hover:text-white"
                      >
                        Editar
                      </button>
                      {!isConvertido && !isDescartado && (
                        <button
                          onClick={() => handleConverter(p)}
                          className="text-[12px] text-green hover:underline"
                          title="Cria um lead no CRM"
                        >
                          Converter
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
