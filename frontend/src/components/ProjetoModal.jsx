import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'

// Modal de criação/edição de projeto
export default function ProjetoModal({ open, onClose, onSaved, projeto }) {
  const [form, setForm] = useState({
    nome: '',
    cliente: '',
    status: 'ativo',
    data_inicio: '',
    data_fim: '',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (projeto) {
      setForm({
        nome: projeto.nome ?? '',
        cliente: projeto.cliente ?? '',
        status: projeto.status ?? 'ativo',
        data_inicio: projeto.data_inicio ?? '',
        data_fim: projeto.data_fim ?? '',
      })
    } else {
      setForm({ nome: '', cliente: '', status: 'ativo', data_inicio: '', data_fim: '' })
    }
    setError('')
  }, [projeto, open])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')

    const payload = {
      nome: form.nome,
      cliente: form.cliente || null,
      status: form.status,
      data_inicio: form.data_inicio || null,
      data_fim: form.data_fim || null,
    }

    const query = projeto
      ? supabase.from('projetos').update(payload).eq('id', projeto.id).select().single()
      : supabase.from('projetos').insert(payload).select().single()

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
    <Modal
      open={open}
      onClose={onClose}
      title={projeto ? 'Editar projeto' : 'Novo projeto'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label-uppercase block mb-2">Nome*</label>
          <input
            required
            className="input"
            value={form.nome}
            onChange={set('nome')}
            placeholder="Ex.: Implantação SHIFT — Cliente X"
          />
        </div>

        <div>
          <label className="label-uppercase block mb-2">Cliente</label>
          <input
            className="input"
            value={form.cliente}
            onChange={set('cliente')}
            placeholder="Nome da empresa cliente"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Início</label>
            <input type="date" className="input" value={form.data_inicio} onChange={set('data_inicio')} />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Fim previsto</label>
            <input type="date" className="input" value={form.data_fim} onChange={set('data_fim')} />
          </div>
        </div>

        <div>
          <label className="label-uppercase block mb-2">Status</label>
          <select className="input" value={form.status} onChange={set('status')}>
            <option value="ativo">Ativo</option>
            <option value="pausado">Pausado</option>
            <option value="concluido">Concluído</option>
            <option value="cancelado">Cancelado</option>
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
