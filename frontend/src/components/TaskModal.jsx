import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'

// Modal de criação/edição de task
// Props: open, onClose, onSaved, task (existente — se passado, modo edição), projetoId, sprints[], initialStatus
export default function TaskModal({
  open,
  onClose,
  onSaved,
  task,
  projetoId,
  sprints = [],
  initialStatus,
}) {
  const isEdit = Boolean(task?.id)

  const [form, setForm] = useState({
    titulo: '',
    descricao: '',
    status: 'backlog',
    prioridade: 'media',
    data_vencimento: '',
    sprint_id: '',
  })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isEdit) {
      setForm({
        titulo: task.titulo ?? '',
        descricao: task.descricao ?? '',
        status: task.status ?? 'backlog',
        prioridade: task.prioridade ?? 'media',
        data_vencimento: task.data_vencimento ?? '',
        sprint_id: task.sprint_id ?? '',
      })
    } else {
      setForm({
        titulo: '',
        descricao: '',
        status: initialStatus ?? 'backlog',
        prioridade: 'media',
        data_vencimento: '',
        sprint_id: sprints[0]?.id ?? '',
      })
    }
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task, open, initialStatus])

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
      sprint_id: form.sprint_id || null,
      projeto_id: projetoId,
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
    onClose?.()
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
    onSaved?.({ ...task, _deleted: true })
    onClose?.()
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Editar task' : 'Nova task'} size="lg">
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

        <div className="grid grid-cols-2 gap-3">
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
            <button type="button" className="btn-secondary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
