import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'

// Modal de criação/edição de sprint dentro de um projeto
export default function SprintModal({ open, onClose, onSaved, sprint, projetoId }) {
  const [form, setForm] = useState({
    nome: '',
    data_inicio: '',
    data_fim: '',
    status: 'planejada',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (sprint) {
      setForm({
        nome: sprint.nome ?? '',
        data_inicio: sprint.data_inicio ?? '',
        data_fim: sprint.data_fim ?? '',
        status: sprint.status ?? 'planejada',
      })
    } else {
      setForm({ nome: '', data_inicio: '', data_fim: '', status: 'planejada' })
    }
    setError('')
  }, [sprint, open])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')

    const payload = {
      nome: form.nome,
      projeto_id: projetoId,
      data_inicio: form.data_inicio || null,
      data_fim: form.data_fim || null,
      status: form.status,
    }

    const query = sprint
      ? supabase.from('sprints').update(payload).eq('id', sprint.id).select().single()
      : supabase.from('sprints').insert(payload).select().single()

    const { data, error } = await query
    setSaving(false)

    if (error) {
      setError(error.message)
      return
    }
    onSaved?.(data)
    onClose?.()
  }

  return (
    <Modal open={open} onClose={onClose} title={sprint ? 'Editar sprint' : 'Nova sprint'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label-uppercase block mb-2">Nome*</label>
          <input
            required
            className="input"
            value={form.nome}
            onChange={set('nome')}
            placeholder="Ex.: Sprint 1 — Descoberta"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Início</label>
            <input type="date" className="input" value={form.data_inicio} onChange={set('data_inicio')} />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Fim</label>
            <input type="date" className="input" value={form.data_fim} onChange={set('data_fim')} />
          </div>
        </div>

        <div>
          <label className="label-uppercase block mb-2">Status</label>
          <select className="input" value={form.status} onChange={set('status')}>
            <option value="planejada">Planejada</option>
            <option value="em_andamento">Em andamento</option>
            <option value="concluida">Concluída</option>
          </select>
        </div>

        {error && (
          <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
