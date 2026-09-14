/**
 * TaskPropriedades.jsx — cabeçalho da tarefa no estilo "página do Notion":
 * título grande editável + lista de propriedades (status, prioridade, responsável,
 * prazo, sprint, descrição). Em tarefas existentes salva automaticamente (sem botão
 * "Salvar"); em tarefa nova mostra o botão "Criar tarefa" (o editor de blocos só
 * abre depois que a tarefa existe). Grava em `tasks` — a mesma fonte do calendário/kanban.
 */
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import useAlturaAutomatica from '../hooks/useAlturaAutomatica.js'
import { gcalTaskUrl } from '../lib/gcalLink'
import { STATUS_TAREFA, STATUS_PADRAO, patchDeStatus } from '../lib/statusTarefa.js'

// Quarto lugar onde os status estavam escritos à mão, com um quarto conjunto
// de cores. Agora vem tudo de lib/statusTarefa.
const STATUS = STATUS_TAREFA.map((s) => ({ v: s.key, l: s.label, cor: s.cor }))
const PRIORIDADE = [
  { v: 'baixa', l: 'Baixa', cor: '#94A3B8' },
  { v: 'media', l: 'Média', cor: '#3B82F6' },
  { v: 'alta', l: 'Alta', cor: '#FDAB3D' },
  { v: 'urgente', l: 'Urgente', cor: '#E2445C' },
]
const corDe = (lista, v) => lista.find((x) => x.v === v)?.cor ?? '#94A3B8'

const IcStatus = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>
const IcFlag = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 21V4h13l-2 4 2 4H4"/></svg>
const IcUser = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
const IcCal = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
const IcLayers = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2l9 5-9 5-9-5 9-5zM3 12l9 5 9-5M3 17l9 5 9-5"/></svg>
const IcText = <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h10"/></svg>

const ctl =
  'w-full bg-transparent hover:bg-surface-2 rounded-md px-2 py-1.5 text-[13px] text-text-primary border border-transparent hover:border-border focus:border-blue focus:bg-surface outline-none transition-colors'

function Prop({ icon, label, children }) {
  return (
    <div className="flex items-start gap-2">
      <div className="flex items-center gap-2 w-[140px] shrink-0 text-[13px] text-gray pt-2">
        <span className="text-gray/60">{icon}</span>
        {label}
      </div>
      <div className="flex-1 min-w-0">{children}</div>
    </div>
  )
}

export default function TaskPropriedades({
  task,
  projetoId,
  sprints = [],
  initialStatus,
  onSaved,
  onDeleted,
}) {
  const isEdit = Boolean(task?.id)
  const { isPrivileged, user } = useAuth()
  const [profiles, setProfiles] = useState([])
  const [form, setForm] = useState({
    titulo: '',
    descricao: '',
    status: STATUS_PADRAO,
    prioridade: 'media',
    data_vencimento: '',
    hora_vencimento: '',
    sprint_id: '',
    responsavel: '',
  })
  const [savingNew, setSavingNew] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const debouncers = useRef({})

  // Carrega para TODO mundo. A RLS de profiles já é `select true` dentro da empresa,
  // e sem esta lista quem não é admin nem conseguia LER o nome do responsável —
  // a linha caía no fallback e mostrava "—" em toda tarefa.
  useEffect(() => {
    supabase
      .from('profiles')
      .select('id, nome')
      .eq('ativo', true)
      .order('nome')
      .then(({ data }) => setProfiles(data ?? []))
  }, [])

  // (Re)carrega o form só quando muda a TAREFA (por id) — não a cada autosave.
  useEffect(() => {
    if (task?.id) {
      setForm({
        titulo: task.titulo ?? '',
        descricao: task.descricao ?? '',
        status: task.status ?? STATUS_PADRAO,
        prioridade: task.prioridade ?? 'media',
        data_vencimento: task.data_vencimento ?? '',
        hora_vencimento: task.hora_vencimento?.slice(0, 5) ?? '',
        sprint_id: task.sprint_id ?? '',
        responsavel: task.responsavel ?? '',
      })
    } else {
      setForm({
        titulo: '',
        descricao: '',
        status: initialStatus ?? STATUS_PADRAO,
        prioridade: 'media',
        data_vencimento: '',
        hora_vencimento: '',
        sprint_id: sprints[0]?.id ?? '',
        responsavel: '',
      })
    }
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task?.id])

  function mapPatch(k, value) {
    // Status precisa carregar o carimbo de conclusão junto. Salvar só o status
    // deixava a tarefa concluída sem data_conclusao, e ela sumia de todo
    // relatório que pergunta "o que saiu no período".
    if (k === 'status') return patchDeStatus(value, form.status)
    if (k === 'hora_vencimento') return { hora_vencimento: value || null }
    if (k === 'data_vencimento') return { data_vencimento: value || null }
    if (k === 'sprint_id') return { sprint_id: value || null }
    if (k === 'descricao') return { descricao: value || null }
    if (k === 'responsavel') return { responsavel: value || null }
    if (k === 'titulo') return { titulo: value }
    return { [k]: value }
  }

  async function persist(patch) {
    if (!isEdit) return
    const { data, error: err } = await supabase
      .from('tasks')
      .update(patch)
      .eq('id', task.id)
      .select()
      .single()
    if (err) {
      setError(err.message)
      return
    }
    onSaved?.(data)
  }

  // Altera o campo localmente e persiste (imediato p/ selects/datas, com debounce p/ texto).
  function change(k, value, { debounce = 0 } = {}) {
    setForm((f) => ({ ...f, [k]: value }))
    if (!isEdit) return
    if (k === 'responsavel' && !podeEditarResponsavel) return
    if (debounce > 0) {
      clearTimeout(debouncers.current[k])
      debouncers.current[k] = setTimeout(() => persist(mapPatch(k, value)), debounce)
    } else {
      persist(mapPatch(k, value))
    }
  }

  async function criar() {
    if (!form.titulo.trim()) {
      setError('Dê um título à tarefa.')
      return
    }
    setSavingNew(true)
    setError('')
    const payload = {
      titulo: form.titulo.trim(),
      descricao: form.descricao || null,
      ...patchDeStatus(form.status, null),
      prioridade: form.prioridade,
      data_vencimento: form.data_vencimento || null,
      hora_vencimento: form.hora_vencimento || null,
      sprint_id: form.sprint_id || null,
      projeto_id: projetoId,
      responsavel: form.responsavel || null,
    }
    const { data, error: err } = await supabase.from('tasks').insert(payload).select().single()
    setSavingNew(false)
    if (err) {
      setError(err.message)
      return
    }
    onSaved?.(data)
  }

  async function excluir() {
    if (!isEdit) return
    if (!confirm('Excluir esta tarefa?')) return
    setDeleting(true)
    const { error: err } = await supabase.from('tasks').delete().eq('id', task.id)
    setDeleting(false)
    if (err) {
      setError(err.message)
      return
    }
    onDeleted?.({ ...task, _deleted: true })
  }

  const responsavelNome =
    profiles.find((p) => p.id === form.responsavel)?.nome ?? null

  // Quem distribui tarefa para os outros é a diretoria (admin, sócio, diretora).
  // Quem não é dessa lista ainda pode PEGAR uma tarefa para si — o que estava
  // faltando — mas não tira nem rouba a que já está no nome de outra pessoa.
  const podeEditarResponsavel =
    isPrivileged || !form.responsavel || form.responsavel === user?.id

  const opcoesResponsavel = isPrivileged
    ? profiles
    : profiles.filter((p) => p.id === user?.id)

  const tituloRef = useAlturaAutomatica(form.titulo)
  const descricaoRef = useAlturaAutomatica(form.descricao)

  return (
    <div>
      {/* Título estilo página. Textarea, não input: input de uma linha nunca
          quebra texto longo, só rola por dentro escondendo o resto. */}
      <textarea
        ref={tituloRef}
        value={form.titulo}
        onChange={(e) => change('titulo', e.target.value, { debounce: 700 })}
        onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault() }}
        placeholder="Sem título"
        rows={1}
        className="w-full bg-transparent outline-none resize-none overflow-hidden font-display font-bold text-[26px] leading-tight text-text-primary placeholder:text-gray/40 mb-4"
        autoFocus={!isEdit}
      />

      {/* Propriedades */}
      <div className="space-y-0.5">
        <Prop icon={IcStatus} label="Status">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: corDe(STATUS, form.status) }} />
            <select className={`${ctl} cursor-pointer`} value={form.status} onChange={(e) => change('status', e.target.value)}>
              {STATUS.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
            </select>
          </div>
        </Prop>

        <Prop icon={IcFlag} label="Prioridade">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: corDe(PRIORIDADE, form.prioridade) }} />
            <select className={`${ctl} cursor-pointer`} value={form.prioridade} onChange={(e) => change('prioridade', e.target.value)}>
              {PRIORIDADE.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}
            </select>
          </div>
        </Prop>

        <Prop icon={IcUser} label="Responsável">
          {podeEditarResponsavel ? (
            <select className={`${ctl} cursor-pointer`} value={form.responsavel} onChange={(e) => change('responsavel', e.target.value)}>
              <option value="">— sem responsável —</option>
              {opcoesResponsavel.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          ) : (
            <div className="px-2 py-1.5 text-[13px] text-text-primary">{responsavelNome ?? '—'}</div>
          )}
        </Prop>

        <Prop icon={IcCal} label="Prazo">
          <div className="flex items-center gap-2">
            <input type="date" className={`${ctl} cursor-pointer`} value={form.data_vencimento} onChange={(e) => change('data_vencimento', e.target.value)} />
            <input type="time" className={`${ctl} cursor-pointer w-[120px]`} value={form.hora_vencimento} onChange={(e) => change('hora_vencimento', e.target.value)} />
          </div>
        </Prop>

        <Prop icon={IcLayers} label="Sprint">
          <select className={`${ctl} cursor-pointer`} value={form.sprint_id} onChange={(e) => change('sprint_id', e.target.value)}>
            <option value="">— sem sprint —</option>
            {sprints.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </select>
        </Prop>

        <Prop icon={IcText} label="Descrição">
          <textarea
            ref={descricaoRef}
            className={`${ctl} min-h-[38px] resize-none overflow-hidden`}
            value={form.descricao}
            onChange={(e) => change('descricao', e.target.value, { debounce: 700 })}
            placeholder="Resumo curto…"
            rows={1}
          />
        </Prop>
      </div>

      {form.data_vencimento && (
        <a
          href={gcalTaskUrl({ titulo: form.titulo, descricao: form.descricao, data: form.data_vencimento, hora: form.hora_vencimento })}
          target="_blank"
          rel="noreferrer"
          className="glass-chip inline-flex items-center gap-2 mt-3 text-[12px] font-medium px-3 py-1.5 transition-colors"
          style={{ '--tint': 'rgba(34,34,255,0.16)' }}
        >
          <span>📅</span> Adicionar ao Google Agenda
        </a>
      )}

      {error && (
        <div className="card glass-vermelho mt-3 text-sm text-red px-3 py-2">{error}</div>
      )}

      {!isEdit && (
        <div className="mt-4">
          <button className="btn-primary" onClick={criar} disabled={savingNew}>
            {savingNew ? 'Criando…' : 'Criar tarefa'}
          </button>
        </div>
      )}

      {isEdit && (
        <div className="mt-4">
          <button type="button" className="text-[12px] text-red hover:underline" onClick={excluir} disabled={deleting}>
            {deleting ? 'Excluindo…' : 'Excluir tarefa'}
          </button>
        </div>
      )}
    </div>
  )
}
