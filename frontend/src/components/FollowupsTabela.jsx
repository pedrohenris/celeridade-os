import { supabase } from '../lib/supabase'

const tipoStyle = {
  email: 'bg-blue/15 text-blue-light',
  whatsapp: 'bg-green/15 text-green',
  ligação: 'bg-yellow/15 text-yellow',
  linkedin: 'bg-blue/15 text-blue-light',
  reunião: 'bg-red/15 text-red',
}

const fmtDataHora = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// Tabela de follow-ups com ação "marcar realizado"
// Props: followups[], prospectsById, onChange()
export default function FollowupsTabela({ followups, prospectsById, onChange }) {
  const agora = Date.now()

  async function marcarRealizado(f) {
    const { error } = await supabase
      .from('followups')
      .update({ realizado: true })
      .eq('id', f.id)
    if (error) {
      alert(`Falha: ${error.message}`)
      return
    }
    onChange?.()
  }

  async function desfazer(f) {
    const { error } = await supabase
      .from('followups')
      .update({ realizado: false })
      .eq('id', f.id)
    if (error) {
      alert(`Falha: ${error.message}`)
      return
    }
    onChange?.()
  }

  async function excluir(f) {
    if (!confirm('Excluir este follow-up?')) return
    const { error } = await supabase.from('followups').delete().eq('id', f.id)
    if (error) {
      alert(`Falha: ${error.message}`)
      return
    }
    onChange?.()
  }

  if (followups.length === 0) {
    return (
      <div className="card p-8 text-center text-sm text-gray">
        Nenhum follow-up neste filtro.
      </div>
    )
  }

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-surface-2 text-gray">
            <tr>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Prospect</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Tipo</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Quando</th>
              <th className="text-left px-4 py-2.5 label-uppercase font-normal">Anotações</th>
              <th className="text-right px-4 py-2.5 label-uppercase font-normal">Ação</th>
            </tr>
          </thead>
          <tbody>
            {followups.map((f) => {
              const prospect = prospectsById[f.prospect_id]
              const dataMs = f.data_agendada ? new Date(f.data_agendada).getTime() : 0
              const atrasado = !f.realizado && dataMs > 0 && dataMs < agora

              return (
                <tr
                  key={f.id}
                  className={[
                    'border-t border-border',
                    f.realizado ? 'opacity-60' : '',
                    atrasado ? 'border-l-2 border-l-red' : '',
                  ].join(' ')}
                >
                  <td className="px-4 py-3">
                    <div className="text-white">{prospect?.nome ?? '—'}</div>
                    {prospect?.empresa && (
                      <div className="text-[11px] text-gray">{prospect.empresa}</div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {f.tipo && (
                      <span
                        className={`badge capitalize ${
                          tipoStyle[f.tipo] ?? 'bg-white/10 text-gray'
                        }`}
                      >
                        {f.tipo}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={atrasado ? 'text-red' : 'text-gray'}>
                      {fmtDataHora(f.data_agendada)}
                    </span>
                    {atrasado && (
                      <span className="ml-2 badge bg-red/15 text-red">Atrasado</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray text-[12px] max-w-[300px] truncate">
                    {f.anotacoes || '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-3">
                      {f.realizado ? (
                        <button
                          onClick={() => desfazer(f)}
                          className="text-[12px] text-gray hover:text-white"
                        >
                          Desfazer
                        </button>
                      ) : (
                        <button
                          onClick={() => marcarRealizado(f)}
                          className="text-[12px] text-green hover:underline"
                        >
                          Marcar feito
                        </button>
                      )}
                      <button
                        onClick={() => excluir(f)}
                        className="text-[12px] text-red hover:underline"
                      >
                        Excluir
                      </button>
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
