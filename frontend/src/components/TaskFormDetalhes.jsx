import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { gcalTaskUrl } from '../lib/gcalLink'

// Form de detalhes da task — extraído de TaskModal para ser reusado dentro do TaskDrawer.
// Props: task, projetoId, sprints[], initialStatus, onSaved(task), onDeleted(task), onRequestClose()
export default function TaskFormDetalhes({
  task,
  projetoId,
  sprints = [],
  initialStatus,
  onSaved,
  onDeleted,
  onRequestClose,
}) {
  const isEdit = Boolean(task?.id)
  const { isAdmin } = useAuth()
  const [profiles, setProfiles] = useState([])

  const [form, setForm] = useState({
    titulo: '',
    descricao: '',
    status: 'backlog',
    prioridade: 'media',
    data_vencimento: '',
    hora_vencimento: '',
    sprint_id: '',
    responsavel: '',
  })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  // Equipe para atribuição (só admin atribui — ITEM-04)
  useEffect(() => {
    if (!isAdmin) return
    supabase.from('profiles').select('id, nome').eq('ativo', true).order('nome')
      .then(({ data }) => setProfiles(data ?? []))
  }, [isAdmin])

  useEffect(() => {
    if (isEdit) {
      setForm({
        titulo: task.titulo ?? '',
        descricao: task.descricao ?? '',
        status: task.status ?? 'backlog',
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
        status: initialStatus ?? 'backlog',
        prioridade: 'media',
        data_vencimento: '',
        hora_vencimento: '',
        sprint_id: sprints[0]?.id ?? '',
        responsavel: '',
      })
    }
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task, initialStatus])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')

    const payload = {
      titulo: form.titulo,
      descricao: form.descricao || null,
      status: form.status,
      prioridade: form.prioridade,
      data_vencimento: form.data_vencimento || null,
      hora_vencimento: form.hora_vencimento || null,
      sprint_id: form.sprint_id || null,
      projeto_id: projetoId,
      // Só admin atribui responsável (ITEM-04); demais preservam o valor atual
      ...(isAdmin ? { responsavel: form.responsavel || null } : {}),
    }

    const query = isEdit
      ? supabase.from('tasks').update(payload).eq('id', task.id).select().single()
      : supabase.from('tasks').insert(payload).select().single()

    const { data, error } = await query
    setSaving(false)

    if (error) {
      setError(error.message)
      return
    }
    onSaved?.(data)
  }

  async function handleDelete() {
    if (!isEdit) return
    if (!confirm('Excluir esta task?')) return
    setDeleting(true)
    const { error } = await supabase.from('tasks').delete().eq('id', task.id)
    setDeleting(false)
    if (error) {
      setError(error.message)
      return
    }
    onDeleted?.({ ...task, _deleted: true })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="label-uppercase block mb-2">Título*</label>
        <input
          required
          className="input"
          value={form.titulo}
          onChange={set('titulo')}
          placeholder="O que precisa ser feito?"
        />
      </div>

      <div>
        <label className="label-uppercase block mb-2">Descrição</label>
        <textarea
          className="input min-h-[90px]"
          value={form.descricao}
          onChange={set('descricao')}
          placeholder="Detalhes, critérios de aceite…"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label-uppercase block mb-2">Status</label>
          <select className="input" value={form.status} onChange={set('status')}>
            <option value="backlog">Backlog</option>
            <option value="fazendo">Fazendo</option>
            <option value="revisao">Revisão</option>
            <option value="concluido">Concluído</option>
          </select>
        </div>
        <div>
          <label className="label-uppercase block mb-2">Prioridade</label>
          <select className="input" value={form.prioridade} onChange={set('prioridade')}>
            <option value="baixa">Baixa</option>
            <option value="media">Média</option>
            <option value="alta">Alta</option>
            <option value="urgente">Urgente</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="label-uppercase block mb-2">Vencimento</label>
          <input
            type="date"
            className="input"
            value={form.data_vencimento}
            onChange={set('data_vencimento')}
          />
        </div>
        <div>
          <label className="label-uppercase block mb-2">Hora</label>
          <input
            type="time"
            className="input"
            value={form.hora_vencimento}
            onChange={set('hora_vencimento')}
          />
        </div>
        <div>
          <label className="label-uppercase block mb-2">Sprint</label>
          <select className="input" value={form.sprint_id} onChange={set('sprint_id')}>
            <option value="">— sem sprint —</option>
            {sprints.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Adicionar ao Google Agenda — deep-link pré-preenchido (sem API) */}
      {form.data_vencimento && (
        <a
          href={gcalTaskUrl({
            titulo: form.titulo,
            descricao: form.descricao,
            data: form.data_vencimento,
            hora: form.hora_vencimento,
          })}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 text-[12px] font-medium px-3 py-2 rounded-input border border-border bg-surface-2 hover:border-blue/50 hover:text-white transition-colors"
        >
          <span>📅</span> Adicionar ao Google Agenda
        </a>
      )}

      {/* Responsável — só Admin atribui (ITEM-04) */}
      {isAdmin && (
        <div>
          <label className="label-uppercase block mb-2">Responsável</label>
          <select className="input" value={form.responsavel} onChange={set('responsavel')}>
            <option value="">— sem responsável —</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>{p.nome}</option>
            ))}
          </select>
        </div>
      )}

      {error && (
        <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-2">
        <div>
          {isEdit && (
            <button
              type="button"
              className="text-sm text-red hover:underline"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? 'Excluindo…' : 'Excluir task'}
            </button>
          )}
        </div>
        <div className="flex gap-2">
          {onRequestClose && (
            <button type="button" className="btn-secondary" onClick={onRequestClose}>
              Fechar
            </button>
          )}
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
    </form>
  )
}
