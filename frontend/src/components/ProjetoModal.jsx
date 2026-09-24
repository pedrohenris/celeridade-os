import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'
import { getProfiles } from '../lib/profilesCache'
import { useAuth } from '../hooks/useAuth.jsx'
import { getEmpresaId } from '../lib/tenant'
import {
  IconDashboard, IconTarefas, IconFinance, IconRanking,
  IconCalendar, IconRoadmap, IconCRM, IconDoc, IconBoard,
} from './Icons.jsx'

// Abas que um projeto pode ter (Visão geral é obrigatória).
const ABAS_DISPONIVEIS = [
  { key: 'visao',      label: 'Visão geral',      Icon: IconDashboard, fixa: true },
  { key: 'tasks',      label: 'Tarefas',          Icon: IconTarefas },
  { key: 'financeiro', label: 'Financeiro',       Icon: IconFinance },
  { key: 'cotacoes',   label: 'Cotações',         Icon: IconRanking },
  { key: 'pagamentos', label: 'Pagamentos',       Icon: IconCalendar },
  { key: 'roadmap',    label: 'Roadmap',          Icon: IconRoadmap },
  { key: 'equipe',     label: 'Equipe',           Icon: IconCRM },
  { key: 'documento',  label: 'Documento',        Icon: IconDoc },
  { key: 'miro',       label: 'Celeridade Board', Icon: IconBoard },
]
const ABAS_TODAS = ABAS_DISPONIVEIS.map((a) => a.key)

// Modal de criação/edição de projeto com suporte a templates
export default function ProjetoModal({ open, onClose, onSaved, projeto, categoria = 'projeto' }) {
  // Na edição vale a categoria do registro; na criação, a da aba que abriu o modal.
  const nomeDoTipo = (projeto?.categoria ?? categoria) === 'servico' ? 'serviço' : 'projeto'
  const isEdit = Boolean(projeto?.id)
  const { user } = useAuth()

  const [equipe, setEquipe] = useState([])
  const [profiles, setProfiles] = useState([])
  const addMembro = () => setEquipe((e) => [...e, { perfil_id: '', papel: '' }])
  const updMembro = (i, k, v) => setEquipe((e) => e.map((x, idx) => (idx === i ? { ...x, [k]: v } : x)))
  const rmMembro = (i) => setEquipe((e) => e.filter((_, idx) => idx !== i))

  const [form, setForm] = useState({
    nome: '', cliente: '', status: 'ativo', data_inicio: '', data_fim: '',
  })
  const [templateId, setTemplateId] = useState('')
  const [templates, setTemplates] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [abas, setAbas] = useState(ABAS_TODAS)
  const toggleAba = (k) => setAbas((a) => (a.includes(k) ? a.filter((x) => x !== k) : ABAS_TODAS.filter((t) => a.includes(t) || t === k)))

  // Carrega templates disponíveis
  useEffect(() => {
    if (!open) return
    supabase.from('projeto_templates').select('id, nome, descricao, produto, cor')
      .eq('ativo', true).order('created_at')
      .then(({ data }) => setTemplates(data ?? []))
  }, [open])

  // Pessoas p/ a equipe (só na criação); reseta a seleção ao abrir
  useEffect(() => {
    if (!open || isEdit) { setEquipe([]); return }
    setEquipe([])
    // O cache já traz só os ativos, ordenados; o RLS isola por empresa.
    getProfiles()
      .then((lista) => setProfiles((lista ?? []).filter((p) => p.id !== user?.id)))
      .catch(() => setProfiles([]))
  }, [open, isEdit, user?.id])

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
      setAbas(ABAS_TODAS)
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
    if (!isEdit) {
      payload.abas = abas
      // Na edição a categoria não muda: mover de aba não é o que este formulário faz.
      payload.categoria = categoria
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

    // Equipe (só na criação) — o criador já entra como "Responsável" via gatilho no banco
    if (!isEdit) {
      const membros = equipe
        .filter((e) => e.perfil_id)
        .map((e) => ({ projeto_id: data.id, perfil_id: e.perfil_id, papel: (e.papel || '').trim() || null }))
      if (membros.length) {
        const { error: mErr } = await supabase.from('projeto_membros').insert(membros)
        if (mErr) console.warn('Falha ao adicionar equipe:', mErr.message)
      }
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

  // Único produto ativo: Growth Tech. Templates legados usam a cor própria (t.cor).
  const PRODUTO_COLOR = {
    'GROWTH TECH': '#2222FF',
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? `Editar ${nomeDoTipo}` : `Novo ${nomeDoTipo}`}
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
                const cor = PRODUTO_COLOR[String(t.produto).toUpperCase()] ?? t.cor ?? '#72758A'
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
            placeholder="Ex.: Implantação Growth Tech — Cliente X"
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

        <div>
          <label className="label-uppercase block mb-2">Status</label>
          <select className="input" value={form.status} onChange={set('status')}>
            <option value="ativo">Ativo</option>
            <option value="pausado">Pausado</option>
            <option value="concluido">Concluído</option>
            <option value="cancelado">Cancelado</option>
          </select>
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
          <div className="border-t border-border pt-4">
            <label className="label-uppercase block mb-2">Abas do {nomeDoTipo}</label>
            <p className="text-[11px] text-gray mb-2">Escolha o que este {nomeDoTipo} terá. Depois, só o supervisor pode adicionar/remover abas.</p>
            <div className="grid grid-cols-2 gap-2">
              {ABAS_DISPONIVEIS.map((a) => {
                const on = a.fixa || abas.includes(a.key)
                return (
                  <button
                    key={a.key}
                    type="button"
                    disabled={a.fixa}
                    onClick={() => !a.fixa && toggleAba(a.key)}
                    className={[
                      'flex items-center gap-2 p-2.5 rounded-card border text-[12px] font-semibold transition-all text-left',
                      on ? 'border-blue bg-blue/10 text-blue' : 'border-border bg-surface-2 text-gray hover:border-blue/40',
                      a.fixa ? 'opacity-70 cursor-default' : '',
                    ].join(' ')}
                  >
                    <a.Icon width={16} height={16} />
                    <span className="flex-1">{a.label}</span>
                    {on && <span className="text-[11px]">✓</span>}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {!isEdit && (
          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between mb-1">
              <label className="label-uppercase">Equipe do {nomeDoTipo}</label>
              <button type="button" className="text-[12px] text-blue-light hover:underline" onClick={addMembro}>+ adicionar pessoa</button>
            </div>
            <p className="text-[11px] text-gray mb-2">Você entra como <strong>Responsável</strong>. Adicione quem mais participa e escreva a função de cada um.</p>
            {equipe.length === 0 ? (
              <p className="text-[12px] text-gray">Nenhuma pessoa adicionada.</p>
            ) : (
              <div className="space-y-2">
                {equipe.map((m, i) => (
                  <div key={i} className="flex gap-2">
                    <select className="input flex-1" value={m.perfil_id} onChange={(e) => updMembro(i, 'perfil_id', e.target.value)}>
                      <option value="">— pessoa —</option>
                      {profiles.map((p) => (
                        <option key={p.id} value={p.id}>{p.nome}{p.cargo ? ` · ${p.cargo}` : ''}</option>
                      ))}
                    </select>
                    <input className="input flex-1" placeholder="Função (ex.: Comercial, Jurídico…)" value={m.papel} onChange={(e) => updMembro(i, 'papel', e.target.value)} />
                    <button type="button" className="text-gray hover:text-red px-2" onClick={() => rmMembro(i)} title="Remover">✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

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
            {saving ? 'Criando…' : isEdit ? 'Salvar' : templateId ? '🔧 Criar com template' : `Criar ${nomeDoTipo}`}
          </button>
        </div>
      </form>
    </Modal>
  )
}
