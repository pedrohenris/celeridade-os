import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'

const STATUS_OPCOES = [
  { v: 'novo', l: 'Novo' },
  { v: 'contatado', l: 'Contatado' },
  { v: 'respondeu', l: 'Respondeu' },
  { v: 'qualificado', l: 'Qualificado' },
  { v: 'descartado', l: 'Descartado' },
  { v: 'convertido', l: 'Convertido' },
]

const TIPOS_FOLLOWUP = ['email', 'whatsapp', 'ligação', 'linkedin', 'reunião']

// Converte ISO → valor pro <input type="datetime-local">
const toLocalInput = (iso) => {
  if (!iso) return ''
  const d = new Date(iso)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// CRUD de prospect + bloco opcional pra agendar próximo follow-up
// Props: open, onClose, onSaved, prospect (opcional)
export default function ProspectModal({ open, onClose, onSaved, prospect }) {
  const { user } = useAuth()
  const isEdit = Boolean(prospect?.id)

  const [form, setForm] = useState({
    nome: '',
    cargo: '',
    empresa: '',
    email: '',
    telefone: '',
    telefone2: '',
    whatsapp: '',
    website: '',
    instagram: '',
    linkedin: '',
    segmento: '',
    status: 'novo',
  })
  const [followup, setFollowup] = useState({
    agendar: false,
    tipo: 'email',
    data_agendada: '',
    anotacoes: '',
  })
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    if (isEdit) {
      setForm({
        nome: prospect.nome ?? '',
        cargo: prospect.cargo ?? '',
        empresa: prospect.empresa ?? '',
        email: prospect.email ?? '',
        telefone: prospect.telefone ?? '',
        telefone2: prospect.telefone2 ?? '',
        whatsapp: prospect.whatsapp ?? '',
        website: prospect.website ?? '',
        instagram: prospect.instagram ?? '',
        linkedin: prospect.linkedin ?? '',
        segmento: prospect.segmento ?? '',
        status: prospect.status ?? 'novo',
      })
    } else {
      setForm({
        nome: '',
        cargo: '',
        empresa: '',
        email: '',
        telefone: '',
        telefone2: '',
        whatsapp: '',
        website: '',
        instagram: '',
        linkedin: '',
        segmento: '',
        status: 'novo',
      })
    }
    setFollowup({ agendar: false, tipo: 'email', data_agendada: '', anotacoes: '' })
    setError('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prospect, open])

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const setF = (k) => (e) => setFollowup((f) => ({ ...f, [k]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const payload = {
        nome: form.nome,
        cargo: form.cargo || null,
        empresa: form.empresa || null,
        email: form.email || null,
        telefone: form.telefone || null,
        telefone2: form.telefone2 || null,
        whatsapp: form.whatsapp || null,
        website: form.website || null,
        instagram: form.instagram || null,
        linkedin: form.linkedin || null,
        segmento: form.segmento || null,
        status: form.status,
      }

      // Marcar quem subiu o prospect na criação
      if (!isEdit && user) {
        payload.subido_por = user.id
      }

      const q = isEdit
        ? supabase.from('prospects').update(payload).eq('id', prospect.id).select().single()
        : supabase.from('prospects').insert(payload).select().single()

      const { data: saved, error: err } = await q
      if (err) throw new Error(err.message)

      // Agenda follow-up se marcado
      if (followup.agendar && followup.data_agendada) {
        const { error: fErr } = await supabase.from('followups').insert({
          prospect_id: saved.id,
          tipo: followup.tipo,
          data_agendada: new Date(followup.data_agendada).toISOString(),
          anotacoes: followup.anotacoes || null,
          realizado: false,
        })
        if (fErr) throw new Error(`Prospect salvo, mas falha ao agendar follow-up: ${fErr.message}`)
      }

      onSaved?.(saved)
      onClose?.()
    } catch (err) {
      setError(err.message || 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!isEdit) return
    if (!confirm('Excluir este prospect? Follow-ups associados também serão removidos.')) return
    setDeleting(true)
    try {
      await supabase.from('followups').delete().eq('prospect_id', prospect.id)
      const { error: err } = await supabase.from('prospects').delete().eq('id', prospect.id)
      if (err) throw new Error(err.message)
      onSaved?.({ ...prospect, _deleted: true })
      onClose?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={isEdit ? 'Editar prospect' : 'Novo prospect'} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Nome*</label>
            <input
              required
              className="input"
              value={form.nome}
              onChange={set('nome')}
              placeholder="Ex.: Carla Mendes"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Empresa</label>
            <input
              className="input"
              value={form.empresa}
              onChange={set('empresa')}
              placeholder="Ex.: TechCorp"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Cargo</label>
            <input
              className="input"
              value={form.cargo}
              onChange={set('cargo')}
              placeholder="Ex.: Head de Growth"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">E-mail</label>
            <input
              type="email"
              className="input"
              value={form.email}
              onChange={set('email')}
              placeholder="carla@techcorp.com"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Telefone</label>
            <input
              className="input"
              value={form.telefone}
              onChange={set('telefone')}
              placeholder="(11) 99999-0000"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Telefone 2</label>
            <input
              className="input"
              value={form.telefone2}
              onChange={set('telefone2')}
              placeholder="(opcional)"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">WhatsApp</label>
            <input
              className="input"
              value={form.whatsapp}
              onChange={set('whatsapp')}
              placeholder="(11) 99999-0000"
            />
            <p className="text-[10px] text-gray mt-1">Número usado no botão de chat do WhatsApp.</p>
          </div>
          <div>
            <label className="label-uppercase block mb-2">Site</label>
            <input
              className="input"
              value={form.website}
              onChange={set('website')}
              placeholder="https://empresa.com"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Instagram</label>
            <input
              className="input"
              value={form.instagram}
              onChange={set('instagram')}
              placeholder="@empresa ou URL"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">LinkedIn</label>
            <input
              className="input"
              value={form.linkedin}
              onChange={set('linkedin')}
              placeholder="URL do perfil/empresa"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label-uppercase block mb-2">Segmento</label>
            <input
              className="input"
              value={form.segmento}
              onChange={set('segmento')}
              placeholder="SaaS, e-commerce, educação…"
            />
          </div>
          <div>
            <label className="label-uppercase block mb-2">Status</label>
            <select className="input" value={form.status} onChange={set('status')}>
              {STATUS_OPCOES.map((s) => (
                <option key={s.v} value={s.v}>
                  {s.l}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Agendar próximo follow-up */}
        <div className="border-t border-border pt-4">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={followup.agendar}
              onChange={(e) => setFollowup((f) => ({ ...f, agendar: e.target.checked }))}
              className="accent-blue"
            />
            <span className="label-uppercase">Agendar próximo follow-up</span>
          </label>

          {followup.agendar && (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-uppercase block mb-2">Tipo</label>
                  <select className="input capitalize" value={followup.tipo} onChange={setF('tipo')}>
                    {TIPOS_FOLLOWUP.map((t) => (
                      <option key={t} value={t} className="capitalize">
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label-uppercase block mb-2">Data e hora</label>
                  <input
                    type="datetime-local"
                    className="input"
                    value={followup.data_agendada}
                    onChange={setF('data_agendada')}
                  />
                </div>
              </div>
              <div>
                <label className="label-uppercase block mb-2">Anotações</label>
                <textarea
                  className="input min-h-[60px]"
                  value={followup.anotacoes}
                  onChange={setF('anotacoes')}
                  placeholder="O que falar, contexto, objetivo…"
                />
              </div>
            </div>
          )}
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
                {deleting ? 'Excluindo…' : 'Excluir prospect'}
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
