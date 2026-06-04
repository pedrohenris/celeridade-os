import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'

// Modal de criação/edição de projeto com suporte a templates
export default function ProjetoModal({ open, onClose, onSaved, projeto }) {
  const isEdit = Boolean(projeto?.id)

  const [form, setForm] = useState({
    nome: '', cliente: '', status: 'ativo', data_inicio: '', data_fim: '',
  })
  const [templateId, setTemplateId] = useState('')
  const [templates, setTemplates] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Carrega templates disponíveis
  useEffect(() => {
    if (!open) return
    supabase.from('projeto_templates').select('id, nome, descricao, produto, cor')
      .eq('ativo', true).order('created_at')
      .then(({ data }) => setTemplates(data ?? []))
  }, [open])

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
      setTemplateId('')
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

    const query = isEdit
      ? supabase.from('projetos').update(payload).eq('id', projeto.id).select().single()
      : supabase.from('projetos').insert(payload).select().single()

    const { data, error } = await query
    setSaving(false)

    if (error) { setError(error.message); return }

    // Aplicar template (só na criação)
    if (!isEdit && templateId) {
      await aplicarTemplate(data.id, templateId, form.data_inicio)
    }

    onSaved?.(data)
    onClose?.()
  }

  async function aplicarTemplate(projetoId, tplId, dataInicio) {
    const { data: tasks } = await supabase
      .from('projeto_template_tasks')
      .select('*')
      .eq('template_id', tplId)
      .order('ordem')

    if (!tasks?.length) return

    const base = dataInicio ? new Date(dataInicio) : new Date()

    const tasksToInsert = tasks.map(t => {
      const venc = new Date(base)
      venc.setDate(venc.getDate() + (t.dias_offset ?? 0))
      return {
        projeto_id: projetoId,
        titulo: t.titulo,
        descricao: t.descricao || null,
        status: t.status ?? 'pendente',
        prioridade: t.prioridade ?? 'media',
        data_vencimento: venc.toISOString().slice(0, 10),
        tipo: 'projeto',
      }
    })

    await supabase.from('tasks').insert(tasksToInsert)
  }

  const templateSelecionado = templates.find(t => t.id === templateId)

  const PRODUTO_COLOR = {
    SHIFT: '#2222FF', IGNITE: '#FFD000', OS: '#7C3CFF', EDU: '#19C37D',
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Editar projeto' : 'Novo projeto'}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">

        {/* Seletor de template (só na criação) */}
        {!isEdit && (
          <div>
            <label className="label-uppercase block mb-2">Template (opcional)</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTemplateId('')}
                className={[
                  'p-2.5 rounded-card border text-left text-[12px] transition-all',
                  !templateId
                    ? 'border-blue bg-blue/10 text-blue'
                    : 'border-border bg-surface-2 text-gray hover:border-blue/40',
                ].join(' ')}
              >
                <div className="font-semibold">✨ Em branco</div>
                <div className="text-[10px] opacity-70 mt-0.5">Começar do zero</div>
              </button>
              {templates.map(t => {
                const cor = PRODUTO_COLOR[t.produto] ?? t.cor ?? '#72758A'
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTemplateId(t.id)
                      if (!form.nome) setForm(f => ({ ...f, nome: t.nome }))
                    }}
                    className={[
                      'p-2.5 rounded-card border text-left text-[12px] transition-all',
                      templateId === t.id
                        ? 'border-blue bg-blue/10'
                        : 'border-border bg-surface-2 text-gray hover:border-blue/40',
                    ].join(' ')}
                    style={templateId === t.id ? { borderColor: cor, background: `${cor}12` } : {}}
                  >
                    <div className="font-semibold" style={{ color: templateId === t.id ? cor : undefined }}>
                      {t.produto && <span className="mr-1">{t.produto}</span>}
                      {t.nome.replace(`${t.produto} — `, '')}
                    </div>
                    {t.descricao && (
                      <div className="text-[10px] opacity-60 mt-0.5 line-clamp-1">{t.descricao}</div>
                    )}
                  </button>
                )
              })}
            </div>
            {templateSelecionado && (
              <div className="mt-2 text-[11px] text-blue bg-blue/8 border border-blue/20 rounded-input px-3 py-1.5">
                ✓ As tasks do template <strong>{templateSelecionado.nome}</strong> serão criadas automaticamente
              </div>
            )}
          </div>
        )}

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

        {!isEdit && (
          <p className="text-[10px] text-gray">
            Se usar um template, as tarefas serão criadas com datas a partir da data de início.
          </p>
        )}

        {error && (
          <div className="text-sm text-red border border-red/40 bg-red/10 rounded-input px-3 py-2">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Criando…' : isEdit ? 'Salvar' : templateId ? '🔧 Criar com template' : 'Criar projeto'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
