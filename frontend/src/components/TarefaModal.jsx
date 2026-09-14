/**
 * TarefaModal.jsx
 * Drawer (página estilo Notion) para criar/editar tarefa avulsa OU recorrente.
 * Mesma visualização do módulo Projetos: drawer lateral + botão "expandir para a
 * janela" + corpo BlockNote (task_workspace.pagina_json pela task_id).
 * Mantém os campos próprios de tarefa (tipo, recorrência) que o TaskDrawer não tem.
 */

import { useEffect, useMemo, useState, lazy, Suspense } from 'react'
import { STATUS_PADRAO, patchDeStatus } from '../lib/statusTarefa.js'
import { supabase } from '../lib/supabase'
import { TIPOS_TAREFA, STATUS_TAREFA, PRIORIDADES, RECORRENCIAS } from '../lib/tarefaTipos'
import { useAuth } from '../hooks/useAuth.jsx'
import useAlturaAutomatica from '../hooks/useAlturaAutomatica.js'
import { gcalTaskUrl } from '../lib/gcalLink'
import { criarEventoGoogle } from '../lib/googleEvents'
import { toast } from '../lib/toast'
import { IconX, IconCalendar, IconCheck } from './Icons.jsx'
import Avatar, { AvatarStack } from './ui/Avatar.jsx'
import Dropdown from './Dropdown.jsx'
import { fetchParticipantesPorTarefas, salvarParticipantes } from '../lib/participantes.js'
import { hojeISO } from '../lib/datas'

// Editor de blocos (BlockNote) — mesma página estilo Notion usada no módulo Projetos
// (grava em task_workspace.pagina_json pela task_id). Carregado sob demanda.
const TaskPageEditor = lazy(() => import('./TaskPageEditor.jsx'))

const hoje = () => hojeISO()

export default function TarefaModal({ open, onClose, onSaved, tarefa, profiles = [] }) {
  const { user } = useAuth()
  const [currentTarefa, setCurrentTarefa] = useState(tarefa)
  const isEdit = Boolean(currentTarefa?.id)
  const [expanded, setExpanded] = useState(false)

  const [form, setForm] = useState({
    titulo: '',
    descricao: '',
    tipo: 'avulsa',
    status: STATUS_PADRAO,
    prioridade: 'media',
    data_vencimento: hoje(),
    hora_vencimento: '',
    responsavel: '',
    recorrencia: 'nenhuma',
    observacoes: '',
  })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [calEventId, setCalEventId] = useState(null)
  const [syncingCal, setSyncingCal] = useState(false)
  const [participantesIds, setParticipantesIds] = useState([])
  const tituloRef = useAlturaAutomatica(form.titulo)
  const descricaoRef = useAlturaAutomatica(form.descricao)

  // Sincroniza a tarefa local ao abrir/trocar.
  useEffect(() => { setCurrentTarefa(tarefa) }, [tarefa, open])

  // Esc fecha
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  // (Re)carrega o form a partir da tarefa recebida.
  useEffect(() => {
    if (tarefa?.id) {
      setForm({
        titulo: tarefa.titulo ?? '',
        descricao: tarefa.descricao ?? '',
        tipo: tarefa.tipo ?? 'avulsa',
        status: tarefa.status ?? STATUS_PADRAO,
        prioridade: tarefa.prioridade ?? 'media',
        data_vencimento: tarefa.data_vencimento ?? hoje(),
        hora_vencimento: tarefa.hora_vencimento?.slice(0, 5) ?? '',
        responsavel: tarefa.responsavel ?? '',
        recorrencia: tarefa.recorrencia ?? 'nenhuma',
        observacoes: tarefa.observacoes ?? '',
      })
    } else {
      setForm({
        titulo: '',
        descricao: '',
        tipo: 'avulsa',
        status: tarefa?.status ?? STATUS_PADRAO,
        prioridade: 'media',
        data_vencimento: hoje(),
        hora_vencimento: '',
        responsavel: user?.id ?? '',
        recorrencia: 'nenhuma',
        observacoes: '',
      })
      setParticipantesIds(user?.id ? [user.id] : [])
    }
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tarefa, open])

  // Carrega os participantes já salvos ao abrir uma tarefa existente.
  useEffect(() => {
    const tid = tarefa?.id
    if (!open || !tid) return
    let cancel = false
    fetchParticipantesPorTarefas([tid]).then(map => {
      if (cancel) return
      const salvos = map.get(tid) ?? []
      setParticipantesIds(salvos.length > 0 ? salvos.map(p => p.id) : (tarefa.responsavel ? [tarefa.responsavel] : []))
    })
    return () => { cancel = true }
  }, [open, tarefa?.id, tarefa?.responsavel])

  function toggleParticipante(id) {
    setParticipantesIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id])
  }

  // Página estilo Notion (corpo) — carregada ao editar uma tarefa existente.
  const [pagina, setPagina] = useState(null)
  const [loadingPagina, setLoadingPagina] = useState(false)
  useEffect(() => {
    const tid = currentTarefa?.id
    if (!open || !tid) { setPagina(null); return }
    let cancel = false
    setLoadingPagina(true)
    supabase
      .from('task_workspace')
      .select('pagina_json')
      .eq('task_id', tid)
      .maybeSingle()
      .then(({ data }) => {
        if (cancel) return
        setPagina(data?.pagina_json ?? null)
        setLoadingPagina(false)
      })
    return () => { cancel = true }
  }, [open, currentTarefa?.id])

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = {
        titulo: form.titulo.trim(),
        descricao: form.descricao.trim() || null,
        tipo: form.tipo,
        // patchDeStatus e não `status: form.status`: concluir pelo seletor aqui
        // dentro deixava data_conclusao nula, e a tarefa sumia de tudo que
        // pergunta "o que saiu hoje?" (check-out, fechamento da semana, KPIs).
        ...patchDeStatus(form.status, isEdit ? currentTarefa?.status : null),
        prioridade: form.prioridade,
        data_vencimento: form.data_vencimento || null,
        hora_vencimento: form.hora_vencimento || null,
        responsavel: form.responsavel || null,
        recorrencia: form.recorrencia,
        observacoes: form.observacoes.trim() || null,
      }
      if (!isEdit) payload.criado_por = user?.id ?? null

      const query = isEdit
        ? supabase.from('tasks').update(payload).eq('id', currentTarefa.id).select().single()
        : supabase.from('tasks').insert(payload).select().single()

      const { data, error: err } = await query
      if (err) throw err
      await salvarParticipantes(data.id, participantesIds)
      setCurrentTarefa(data) // mantém aberto; ao criar, libera o editor de página
      onSaved?.(data)
      toast.success('Tarefa salva')
    } catch (e) {
      setError(e.message || 'Erro ao salvar tarefa.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!isEdit) return
    if (!confirm('Excluir esta tarefa? Essa ação não pode ser desfeita.')) return
    setDeleting(true)
    try {
      const { error: err } = await supabase.from('tasks').delete().eq('id', currentTarefa.id)
      if (err) throw err
      onSaved?.({ ...currentTarefa, _deleted: true })
      onClose?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setDeleting(false)
    }
  }

  // Cria o evento de verdade na Google Agenda (edge function) e guarda o id na tarefa.
  async function addToCalendarApi() {
    if (!form.data_vencimento) return
    setSyncingCal(true)
    try {
      const ev = await criarEventoGoogle({ evento: {
        titulo: form.titulo || 'Tarefa',
        data: form.data_vencimento,
        horaInicio: form.hora_vencimento || '09:00',
        descricao: form.descricao || '',
      } })
      if (ev?.id) {
        setCalEventId(ev.id)
        if (isEdit) await supabase.from('tasks').update({ google_calendar_event_id: ev.id }).eq('id', currentTarefa.id)
      }
      toast.success('Evento criado no seu Google Calendar')
    } catch (e) {
      toast.error(String(e.message).toLowerCase().includes('conect') ? 'Conecte o Google primeiro (aba Integrações).' : ('Falha no Calendar: ' + e.message))
    } finally {
      setSyncingCal(false)
    }
  }

  // Só quem está de fato na tarefa — o stack mostra isso, o menu edita.
  // Usa a lista COMPLETA de propósito: participante que foi desativado depois
  // continua aparecendo no crachá em vez de sumir da tarefa.
  const participantesSelecionados = useMemo(
    () => profiles.filter((p) => participantesIds.includes(p.id)),
    [profiles, participantesIds],
  )

  // Listas de ESCOLHA só com gente ativa. Quem já está na tarefa continua na
  // lista mesmo inativo, senão não dá para removê-lo.
  const profilesAtribuiveis = useMemo(
    () => profiles.filter((p) => p.ativo !== false || participantesIds.includes(p.id) || p.id === form.responsavel),
    [profiles, participantesIds, form.responsavel],
  )

  if (!open) return null

  const jaNoCalendar = Boolean(calEventId || currentTarefa?.google_calendar_event_id)

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      {/* Backdrop */}
      <div className={`flex-1 ${expanded ? 'bg-[#141B2E]/20' : 'bg-[#141B2E]/60 backdrop-blur-sm'}`} />
      {/* Drawer */}
      <aside
        onClick={(e) => e.stopPropagation()}
        className={[
          'painel-concreto h-full flex flex-col animate-[slideIn_0.2s_ease-out] transition-[width] duration-200',
          expanded ? 'w-[calc(100vw-250px)] max-w-none' : 'w-full max-w-[820px]',
        ].join(' ')}
      >
        {/* Top bar */}
        <div className="px-5 py-3 border-b divisor-concreto flex items-center justify-between gap-3 shrink-0">
          <span className="label-uppercase">{isEdit ? 'Tarefa' : 'Nova tarefa'}</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setExpanded((v) => !v)}
              className="text-gray hover:text-text-primary p-1.5 rounded hover:bg-surface-2"
              title={expanded ? 'Recolher' : 'Expandir para a janela'}
            >
              {expanded ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 9L4 4M9 9V5M9 9H5M15 9l5-5M15 9V5M15 9h4M9 15l-5 5M9 15v4M9 15H5M15 15l5 5M15 15v4M15 15h4" /></svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6M21 3l-7 7M9 21H3v-6M3 21l7-7" /></svg>
              )}
            </button>
            <button onClick={onClose} className="text-gray hover:text-text-primary p-1.5 rounded hover:bg-surface-2" aria-label="Fechar">
              <IconX width={18} height={18} />
            </button>
          </div>
        </div>

        {/* Página única, rolável */}
        <div className="flex-1 overflow-y-auto">
          <div className="max-w-[760px] mx-auto px-6 py-7">
            <form id="form-tarefa" onSubmit={handleSubmit}>
              {/* Título + descrição sem moldura: é o texto que manda aqui.
                  Textarea nos dois, não input: input de uma linha nunca quebra
                  texto longo, só rola por dentro escondendo o resto. */}
              <textarea
                ref={tituloRef}
                required
                rows={1}
                className="w-full bg-transparent outline-none resize-none overflow-hidden font-display font-bold text-[27px] leading-tight text-text-primary placeholder:text-gray/35"
                value={form.titulo}
                onChange={set('titulo')}
                onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }}
                placeholder="Sem título"
                autoFocus={!isEdit}
              />
              <textarea
                ref={descricaoRef}
                className="w-full bg-transparent outline-none resize-none overflow-hidden mt-2 text-[14px] leading-relaxed text-gray placeholder:text-gray/45 min-h-[46px]"
                value={form.descricao}
                onChange={set('descricao')}
                placeholder="Adicione uma descrição…"
              />

              {/* Propriedades — rótulo discreto à esquerda, controle à direita */}
              <div className="mt-5 pt-5 border-t divisor-concreto space-y-2.5">
                <div className="linha-prop">
                  <span className="rotulo-prop">Status</span>
                  <select className="campo" value={form.status} onChange={set('status')}>
                    {Object.entries(STATUS_TAREFA).map(([k, v]) => (
                      <option key={k} value={k}>{v.emoji} {v.label}</option>
                    ))}
                  </select>
                </div>
                <div className="linha-prop">
                  <span className="rotulo-prop">Responsável</span>
                  <select className="campo" value={form.responsavel} onChange={set('responsavel')}>
                    <option value="">Sem responsável</option>
                    {profilesAtribuiveis.map(p => (
                      <option key={p.id} value={p.id}>{p.nome ?? p.email}</option>
                    ))}
                  </select>
                </div>
                <div className="linha-prop">
                  <span className="rotulo-prop">Prazo</span>
                  <div className="flex gap-2">
                    <input type="date" className="campo" value={form.data_vencimento} onChange={set('data_vencimento')} />
                    <input type="time" className="campo max-w-[122px]" value={form.hora_vencimento} onChange={set('hora_vencimento')} />
                  </div>
                </div>
                <div className="linha-prop">
                  <span className="rotulo-prop">Prioridade</span>
                  <select className="campo" value={form.prioridade} onChange={set('prioridade')}>
                    {Object.entries(PRIORIDADES).map(([k, v]) => (
                      <option key={k} value={k}>{v.emoji} {v.label}</option>
                    ))}
                  </select>
                </div>
                <div className="linha-prop">
                  <span className="rotulo-prop">Tipo</span>
                  <select className="campo" value={form.tipo} onChange={set('tipo')}>
                    {Object.entries(TIPOS_TAREFA).filter(([k]) => k !== 'projeto').map(([k, v]) => (
                      <option key={k} value={k}>{v.emoji} {v.label}</option>
                    ))}
                  </select>
                </div>
                <div className="linha-prop">
                  <span className="rotulo-prop">Recorrência</span>
                  <select className="campo" value={form.recorrencia} onChange={set('recorrencia')}>
                    {Object.entries(RECORRENCIAS).map(([k, v]) => (
                      <option key={k} value={k}>{v.emoji} {v.label}</option>
                    ))}
                  </select>
                </div>

                {/* Participantes: só quem está dentro + um menu para incluir.
                    Listar a empresa inteira em chips enchia meia tela de ruído. */}
                <div className="linha-prop">
                  <span className="rotulo-prop">Participantes</span>
                  <div className="flex items-center gap-2 flex-wrap">
                    {participantesSelecionados.length > 0 && (
                      <AvatarStack pessoas={participantesSelecionados} size="sm" />
                    )}
                    <Dropdown
                      alinhar="left"
                      largura={244}
                      title="Incluir participantes"
                      className="text-[12.5px] text-gray hover:text-blue px-2 py-1 rounded-[8px] hover:bg-blue/[0.06] transition-colors"
                      painelClassName="bg-[#FFFFFF] border border-[#E4EAF4] rounded-[12px] shadow-[0_14px_40px_rgba(20,34,62,0.18)] py-1.5 max-h-72 overflow-y-auto"
                      gatilho={participantesSelecionados.length > 0 ? 'Editar' : '+ Adicionar'}
                    >
                      {profilesAtribuiveis.map(p => {
                        const marcado = participantesIds.includes(p.id)
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleParticipante(p.id)}
                            className="w-full flex items-center gap-2 px-3 py-1.5 hover:bg-[#F3F6FC] transition-colors text-left"
                          >
                            <span
                              className="w-4 h-4 rounded-[5px] border shrink-0 flex items-center justify-center"
                              style={{ borderColor: marcado ? '#2222FF' : '#DCE3EF', background: marcado ? '#2222FF' : 'transparent' }}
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
                </div>

                {form.data_vencimento && (
                  <div className="linha-prop">
                    <span className="rotulo-prop">Calendário</span>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={addToCalendarApi}
                        disabled={syncingCal || jaNoCalendar}
                        className="inline-flex items-center gap-2 text-[12.5px] font-medium px-3 py-1.5 rounded-[10px] border border-[#DCE3EF] bg-[#FFFFFF] hover:border-blue/50 hover:text-blue transition-colors disabled:opacity-60"
                      >
                        {jaNoCalendar ? <IconCheck width={14} height={14} /> : <IconCalendar width={14} height={14} />}
                        {jaNoCalendar ? 'No Google Calendar' : (syncingCal ? 'Adicionando…' : 'Adicionar ao Google Calendar')}
                      </button>
                      <a
                        href={gcalTaskUrl({ titulo: form.titulo, descricao: form.descricao, data: form.data_vencimento, hora: form.hora_vencimento })}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11.5px] text-gray hover:text-blue underline"
                      >
                        abrir manualmente
                      </a>
                    </div>
                  </div>
                )}
              </div>

              {form.recorrencia !== 'nenhuma' && (
                <p className="mt-4 text-[12px] text-gray bg-[#F3F6FC] rounded-[10px] px-3 py-2">
                  Ao concluir, uma nova tarefa é criada para a próxima ocorrência ({RECORRENCIAS[form.recorrencia]?.label.toLowerCase()}).
                </p>
              )}

              <div className="mt-5 pt-5 border-t divisor-concreto">
                <span className="rotulo-prop block mb-2">Observações</span>
                <textarea
                  className="campo min-h-[62px]"
                  value={form.observacoes}
                  onChange={set('observacoes')}
                  placeholder="Notas internas"
                />
              </div>

              {error && (
                <div className="mt-4 text-sm text-red border border-red/30 bg-red/[0.07] rounded-[10px] px-3 py-2">{error}</div>
              )}
            </form>
          </div>

          {/* Página estilo Notion (mesma do módulo Projetos) — só ao editar */}
          {isEdit && (
            <div className="border-t divisor-concreto">
              {loadingPagina ? (
                <div className="text-sm text-gray px-6 py-4 max-w-[760px] mx-auto">Carregando editor…</div>
              ) : (
                <Suspense fallback={<div className="text-sm text-gray px-6 py-4 max-w-[760px] mx-auto">Carregando editor…</div>}>
                  <div className="max-w-[760px] mx-auto">
                    <TaskPageEditor key={currentTarefa.id} taskId={currentTarefa.id} initialContent={pagina} />
                  </div>
                </Suspense>
              )}
            </div>
          )}
        </div>

        {/* Ações fixas no rodapé: com o editor de blocos abaixo do formulário, o
            botão Salvar ficava a duas telas de rolagem do campo que a pessoa
            acabou de editar. */}
        <div className="shrink-0 border-t divisor-concreto bg-[#FFFFFF] px-6 py-3 flex items-center justify-between gap-2">
          {isEdit ? (
            <button type="button" className="text-[13px] text-red hover:underline" onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Excluindo…' : 'Excluir tarefa'}
            </button>
          ) : <span />}
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>Fechar</button>
            <button type="submit" form="form-tarefa" className="btn-primary" disabled={saving || !form.titulo.trim()}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </div>
      </aside>
    </div>
  )
}
