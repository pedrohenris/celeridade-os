import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'

const TIPOS = ['post', 'carrossel', 'reel', 'video', 'artigo']
const CANAIS = ['instagram', 'linkedin', 'youtube', 'tiktok', 'blog']
const STATUS = [
  { v: 'ideia', l: 'Ideia' },
  { v: 'producao', l: 'Produção' },
  { v: 'revisao', l: 'Revisão' },
  { v: 'publicado', l: 'Publicado' },
]

// Converte ISO → string aceita pelo <input type="datetime-local"> (YYYY-MM-DDTHH:MM)
const toLocalInput = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// CRUD de conteúdo editorial
// Props: open, onClose, onSaved, conteudo (opcional), initialStatus
export default function ConteudoModal({ open, onClose, onSaved, conteudo, initialStatus }) {
  const isEdit = Boolean(conteudo?.id)

  const [form, setForm] = useState({
    titulo: '',
    tipo: 'post',
    canal: 'instagram',
    status: 'ideia',
    data_publicacao: '',
  })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    if (isEdit) {
      setForm({
        titulo: conteudo.titulo ?? '',
        tipo: conteudo.tipo ?? 'post',
        canal: conteudo.canal ?? 'instagram',
        status: conteudo.status ?? 'ideia',
        data_publicacao: toLocalInput(conteudo.data_publicacao),
      })
    } else {
      setForm({
        titulo: '',
        tipo: 'post',
        canal: 'instagram',
        status: initialStatus ?? 'ideia',
        data_publicacao: '',
      })
    }
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conteudo, open, initialStatus])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = {
        titulo: form.titulo,
        tipo: form.tipo,
        canal: form.canal,
        status: form.status,
        data_publicacao: form.data_publicacao ? new Date(form.data_publicacao).toISOString() : null,
      }

      const q = isEdit
        ? supabase.from('conteudos').update(payload).eq('id', conteudo.id).select().single()
        : supabase.from('conteudos').insert(payload).select().single()

      const { data, error: err } = await q
      if (err) throw new Error(err.message)

      onSaved?.(data)
      onClose?.()
    } catch (err) {
      setError(err.message || 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!isEdit) return
    if (!confirm('Excluir este conteúdo?')) return
    setDeleting(true)
    try {
      const { error: err } = await supabase.from('conteudos').delete().eq('id', conteudo.id)
      if (err) throw new Error(err.message)
      onSaved?.({ ...conteudo, _deleted: true })
      onClose?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Editar conteúdo' : 'Novo conteúdo'} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="label-uppercase block mb-2">Título*</label>
          <input
            required
            className="input"
            value={form.titulo}
            onChange={set('titulo')}
            placeholder="Ex.: Carrossel sobre automação de vendas"
          />
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Tipo</label>
            <select className="input capitalize" value={form.tipo} onChange={set('tipo')}>
              {TIPOS.map((t) => (
                <option key={t} value={t} className="capitalize">
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Canal</label>
            <select className="input capitalize" value={form.canal} onChange={set('canal')}>
              {CANAIS.map((c) => (
                <option key={c} value={c} className="capitalize">
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Status</label>
            <select className="input" value={form.status} onChange={set('status')}>
              {STATUS.map((s) => (
                <option key={s.v} value={s.v}>
                  {s.l}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="label-uppercase block mb-2">Data de publicação</label>
          <input
            type="datetime-local"
            className="input"
            value={form.data_publicacao}
            onChange={set('data_publicacao')}
          />
          <p className="text-[11px] text-gray mt-2">
            Opcional. Use para agendar. Ao marcar como Publicado, considere a data atual se vazio.
          </p>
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
                {deleting ? 'Excluindo…' : 'Excluir conteúdo'}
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
