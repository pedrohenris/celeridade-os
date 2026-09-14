// ParticipantesEditor.jsx — avatar stack de uma tarefa + reatribuição rápida.
// Clique no stack abre um popover com checklist de pessoas, sem precisar abrir o modal
// inteiro da tarefa. Salva direto em tarefa_participantes.

import { useState } from 'react'
import Avatar, { AvatarStack, iniciais, corDePessoa } from './ui/Avatar.jsx'
import Dropdown from './Dropdown.jsx'
import { salvarParticipantes } from '../lib/participantes.js'
import { toast } from '../lib/toast'

// Props:
//   tarefaId: id da tarefa
//   participantes: profile[] atuais ([{id, nome, avatar_url}])
//   todosProfiles: profile[] disponíveis pra atribuir
//   onChange: (novosParticipantes: profile[]) => void   // callback otimista pro pai atualizar local state
//   size: tamanho dos avatares ('xs'|'sm'|'md')
//   readOnly: se true, some sem o popover de edição (só mostra o stack)
export default function ParticipantesEditor({ tarefaId, participantes = [], todosProfiles = [], onChange, size = 'xs', readOnly = false }) {
  const [salvando, setSalvando] = useState(false)

  async function toggle(profile) {
    const jaTem = participantes.some(p => p.id === profile.id)
    const novos = jaTem ? participantes.filter(p => p.id !== profile.id) : [...participantes, profile]
    onChange?.(novos) // otimista
    setSalvando(true)
    try {
      await salvarParticipantes(tarefaId, novos.map(p => p.id))
    } catch (e) {
      toast.error('Não consegui atualizar os participantes.')
      onChange?.(participantes) // reverte
    } finally {
      setSalvando(false)
    }
  }

  if (readOnly || !tarefaId) {
    return <AvatarStack pessoas={participantes} size={size} />
  }

  return (
    <div onClick={e => e.stopPropagation()}>
      <Dropdown
        title="Editar participantes"
        largura={240}
        className="flex items-center gap-1 rounded-full hover:ring-2 hover:ring-blue/30 transition-all"
        painelClassName="bg-surface border border-border rounded-xl shadow-lg py-1.5 max-h-72 overflow-y-auto"
        gatilho={participantes.length > 0 ? (
          <AvatarStack pessoas={participantes} size={size} />
        ) : (
          <span className="w-[22px] h-[22px] rounded-full border-2 border-dashed border-border flex items-center justify-center text-gray text-[12px] leading-none">+</span>
        )}
      >
        <div className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-gray">
          {salvando ? 'Salvando…' : 'Participantes'}
        </div>
        {/* Só ativo aparece para escolher. Quem já era participante e foi
            desativado continua no crachá da tarefa, mas não volta para a lista. */}
        {todosProfiles.filter(p => p.ativo !== false || participantes.some(x => x.id === p.id)).map(p => {
          const marcado = participantes.some(x => x.id === p.id)
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => toggle(p)}
              className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-surface-2 transition-colors text-left"
            >
              <span
                className="w-4 h-4 rounded border shrink-0 flex items-center justify-center"
                style={{ borderColor: marcado ? '#2222FF' : '#E8E9F2', background: marcado ? '#2222FF' : 'transparent' }}
              >
                {marcado && (
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </span>
              <Avatar id={p.id} nome={p.nome} src={p.avatar_url} size="xs" />
              <span className="text-[12.5px] truncate flex-1">{p.nome ?? p.email}</span>
            </button>
          )
        })}
      </Dropdown>
    </div>
  )
}
