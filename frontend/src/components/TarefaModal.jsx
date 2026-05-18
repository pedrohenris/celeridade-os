/**
 * TarefaModal.jsx
 * Modal universal para criar/editar tarefa avulsa OU recorrente.
 * Para tarefas vindas de projeto, use o TaskDrawer do módulo Projetos.
 */

import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'
import { TIPOS_TAREFA, STATUS_TAREFA, PRIORIDADES, RECORRENCIAS } from '../lib/tarefaTipos'
import { useAuth } from '../hooks/useAuth.jsx'

const hoje = () => new Date().toISOString().slice(0, 10)

export default function TarefaModal({ open, onClose, onSaved, tarefa, profiles = [] }) {
  const { user } = useAuth()
  const isEdit = Boolean(tarefa?.id)

  const [form, setForm] = useState({
    titulo: '',
    descricao: '',
    tipo: 'avulsa',
    status: 'pendente',
    prioridade: 'media',
    data_vencimento: hoje(),
    responsavel: '',
    recorrencia: 'nenhuma',
    observacoes: '',
  })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isEdit) {
      setForm({
        titulo: tarefa.titulo ?? '',
        descricao: tarefa.descricao ?? '',
        tipo: tarefa.tipo ?? 'avulsa',
        status: tarefa.status ?? 'pendente',
        prioridade: tarefa.prioridade ?? 'media',
        data_vencimento: tarefa.data_vencimento ?? hoje(),
        responsavel: tarefa.responsavel ?? '',
        recorrencia: tarefa.recorrencia ?? 'nenhuma',
        observacoes: tarefa.observacoes ?? '',
      })
    } else {
      setForm({
        titulo: '',
        descricao: '',
        tipo: 'avulsa',
        status: tarefa?.status ?? 'pendente',
        prioridade: 'media',
        data_vencimento: hoje(),
        responsavel: user?.id ?? '',
        recorrencia: 'nenhuma',
        observacoes: '',
      })
    }
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tarefa, open])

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
        status: form.status,
        prioridade: form.prioridade,
        data_vencimento: form.data_vencimento || null,
        responsavel: form.responsavel || null,
        recorrencia: form.recorrencia,
        observacoes: form.observacoes.trim() || null,
      }
      if (!isEdit) payload.criado_por = user?.id ?? null

      const query = isEdit
        ? supabase.from('tasks').update(payload).eq('id', tarefa.id).select().single()
        : supabase.from('tasks').insert(payload).select().single()

      const { data, error: err } = await query
      if (err) throw err
      onSaved?.(data)
      onClose?.()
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
      const { error: err } = await supabase.from('tasks').delete().eq('id', tarefa.id)
      if (err) throw err
      onSaved?.({ ...tarefa, _deleted: true })
      onClose?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Editar tarefa' : 'Nova tarefa'} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">

        {/* Título */}
        <div>
          <label className="label-uppercase block mb-2">Título*</label>
          <input
            required
            className="input"
            value={form.titulo}
            onChange={set('titulo')}
            placeholder="Ex.: Revisar proposta IP Scape"
            autoFocus
          />
        </div>

        {/* Descrição */}
        <div>
          <label className="label-uppercase block mb-2">Descrição</label>
          <textarea
            className="input min-h-[70px]"
            value={form.descricao}
            onChange={set('descricao')}
            placeholder="Detalhes ou contexto"
          />
        </div>

        {/* Tipo + Prioridade + Status */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Tipo</label>
            <select className="input" value={form.tipo} onChange={set('tipo')}>
              {Object.entries(TIPOS_TAREFA).filter(([k]) => k !== 'projeto').map(([k, v]) => (
                <option key={k} value={k}>{v.emoji} {v.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Prioridade</label>
            <select className="input" value={form.prioridade} onChange={set('prioridade')}>
              {Object.entries(PRIORIDADES).map(([k, v]) => (
                <option key={k} value={k}>{v.emoji} {v.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Status</label>
            <select className="input" value={form.status} onChange={set('status')}>
              {Object.entries(STATUS_TAREFA).map(([k, v]) => (
                <option key={k} value={k}>{v.emoji} {v.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Data + Responsável + Recorrência */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Data</label>
            <input
              type="date"
              className="input"
              value={form.data_vencimento}
              onChange={set('data_vencimento')}
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Responsável</label>
            <select className="input" value={form.responsavel} onChange={set('responsavel')}>
              <option value="">— sem responsável —</option>
              {profiles.map(p => (
                <option key={p.id} value={p.id}>{p.nome ?? p.email}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Recorrência</label>
            <select className="input" value={form.recorrencia} onChange={set('recorrencia')}>
              {Object.entries(RECORRENCIAS).map(([k, v]) => (
                <option key={k} value={k}>{v.emoji} {v.label}</option>
              ))}
            </select>
          </div>
        </div>

        {form.recorrencia !== 'nenhuma' && (
          <div className="text-[11px] text-gray bg-surface-2 rounded-input p-2">
            🔁 Ao concluir esta tarefa, uma nova será criada automaticamente para a próxima ocorrência ({RECORRENCIAS[form.recorrencia]?.label.toLowerCase()}).
          </div>
        )}

        {/* Observações */}
        <div>
          <label className="label-uppercase block mb-2">Observações</label>
          <textarea
            className="input min-h-[50px]"
            value={form.observacoes}
            onChange={set('observacoes')}
            placeholder="Notas internas"
          />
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
                {deleting ? 'Excluindo…' : 'Excluir tarefa'}
              </button>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={saving || !form.titulo.trim()}>
              {saving ? 'Salvando…' : 'Salvar'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
