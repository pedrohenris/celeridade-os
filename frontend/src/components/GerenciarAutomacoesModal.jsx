/**
 * GerenciarAutomacoesModal.jsx — CRUD de automações (Workflow Builder no-code).
 */
import { useEffect, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import { GATILHOS, ACOES, STATUS_OPTS } from '../lib/automacoes.js'

const TEMPERATURAS = ['frio', 'morno', 'quente']
const PRIORIDADES = ['baixa', 'media', 'alta', 'urgente']

function novaRegra() {
  return {
    nome: '', gatilho: 'lead_status_change', ativo: true,
    condicao: { de: '', para: '', temperatura: '', pipeline: '' },
    acao: 'criar_tarefa',
    acao_config: { titulo: '', dias_offset: 0, prioridade: 'media', descricao: '' },
  }
}

export default function GerenciarAutomacoesModal({ open, onClose }) {
  const { user } = useAuth()
  const [regras, setRegras] = useState([])
  const [loading, setLoading] = useState(true)
  const [editando, setEditando] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setEditando(null)
    load()
  }, [open])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('automacoes').select('*').order('created_at', { ascending: false })
    setRegras(data ?? [])
    setLoading(false)
  }

  async function salvar() {
    if (!editando?.nome?.trim()) { toast.error('Dê um nome para a automação.'); return }
    setSaving(true)
    const payload = {
      nome: editando.nome.trim(),
      gatilho: editando.gatilho,
      ativo: editando.ativo,
      condicao: editando.condicao,
      acao: editando.acao,
      acao_config: editando.acao_config,
      criado_por: user?.id ?? null,
    }
    const q = editando.id
      ? supabase.from('automacoes').update(payload).eq('id', editando.id)
      : supabase.from('automacoes').insert(payload)
    const { error } = await q
    setSaving(false)
    if (error) { toast.error(`Falha: ${error.message}`); return }
    toast.success('Automação salva')
    setEditando(null)
    load()
  }

  async function toggleAtivo(r) {
    setRegras(prev => prev.map(x => x.id === r.id ? { ...x, ativo: !x.ativo } : x))
    await supabase.from('automacoes').update({ ativo: !r.ativo }).eq('id', r.id)
  }

  async function excluir(id) {
    if (!confirm('Excluir esta automação?')) return
    await supabase.from('automacoes').delete().eq('id', id)
    load()
  }

  const setC = (k, v) => setEditando(e => ({ ...e, condicao: { ...e.condicao, [k]: v } }))
  const setA = (k, v) => setEditando(e => ({ ...e, acao_config: { ...e.acao_config, [k]: v } }))

  const acaoLabel = (v) => ACOES.find(a => a.v === v)?.l ?? v

  return (
    <Modal open={open} onClose={onClose} title="⚙️ Automações do CRM" size="lg">
      {editando ? (
        <div className="space-y-4">
          <div>
            <label className="label-uppercase block mb-2">Nome da automação*</label>
            <input className="input" value={editando.nome} onChange={e => setEditando({ ...editando, nome: e.target.value })}
              placeholder="Ex.: Lead quente → criar follow-up urgente" autoFocus />
          </div>

          {/* GATILHO */}
          <div className="rounded-card border border-border p-3 bg-surface-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-blue mb-2">⚡ Quando (gatilho)</div>
            <select className="input mb-3" value={editando.gatilho} onChange={e => setEditando({ ...editando, gatilho: e.target.value })}>
              {GATILHOS.map(g => <option key={g.v} value={g.v}>{g.l}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-gray block mb-1">De (status anterior)</label>
                <select className="input text-[12px]" value={editando.condicao.de} onChange={e => setC('de', e.target.value)}>
                  <option value="">qualquer</option>
                  {STATUS_OPTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-gray block mb-1">Para (novo status)</label>
                <select className="input text-[12px]" value={editando.condicao.para} onChange={e => setC('para', e.target.value)}>
                  <option value="">qualquer</option>
                  {STATUS_OPTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-gray block mb-1">Temperatura</label>
                <select className="input text-[12px]" value={editando.condicao.temperatura} onChange={e => setC('temperatura', e.target.value)}>
                  <option value="">qualquer</option>
                  {TEMPERATURAS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-gray block mb-1">Pipeline</label>
                <input className="input text-[12px]" value={editando.condicao.pipeline} onChange={e => setC('pipeline', e.target.value)} placeholder="qualquer" />
              </div>
            </div>
          </div>

          {/* AÇÃO */}
          <div className="rounded-card border border-border p-3 bg-surface-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-purple mb-2">🎯 Então (ação)</div>
            <select className="input mb-3" value={editando.acao} onChange={e => setEditando({ ...editando, acao: e.target.value })}>
              {ACOES.map(a => <option key={a.v} value={a.v}>{a.l}</option>)}
            </select>

            {editando.acao === 'criar_tarefa' && (
              <div className="space-y-2">
                <input className="input text-[12px]" value={editando.acao_config.titulo} onChange={e => setA('titulo', e.target.value)} placeholder="Título da tarefa (use {nome})" />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] text-gray block mb-1">Vencimento (dias)</label>
                    <input type="number" min="0" className="input text-[12px]" value={editando.acao_config.dias_offset} onChange={e => setA('dias_offset', e.target.value)} />
                  </div>
                  <div>
                    <label className="text-[10px] text-gray block mb-1">Prioridade</label>
                    <select className="input text-[12px]" value={editando.acao_config.prioridade} onChange={e => setA('prioridade', e.target.value)}>
                      {PRIORIDADES.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            )}

            {(editando.acao === 'notificar' || editando.acao === 'registrar_atividade') && (
              <div className="space-y-2">
                {editando.acao === 'notificar' && (
                  <input className="input text-[12px]" value={editando.acao_config.titulo} onChange={e => setA('titulo', e.target.value)} placeholder="Título da notificação (use {nome})" />
                )}
                <textarea className="input text-[12px] min-h-[60px]" value={editando.acao_config.descricao} onChange={e => setA('descricao', e.target.value)} placeholder="Texto (use {nome})" />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button className="btn-secondary" onClick={() => setEditando(null)}>Cancelar</button>
            <button className="btn-primary" onClick={salvar} disabled={saving}>{saving ? 'Salvando…' : 'Salvar automação'}</button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <button
            onClick={() => setEditando(novaRegra())}
            className="w-full text-[13px] font-semibold text-blue border border-dashed border-blue/40 rounded-card py-2.5 hover:bg-blue/5"
          >
            + Nova automação
          </button>

          {loading ? (
            <div className="space-y-2">{[0,1].map(i => <div key={i} className="h-16 rounded-card bg-surface-2 animate-pulse" />)}</div>
          ) : regras.length === 0 ? (
            <div className="text-center py-8 text-gray text-[13px]">
              <div className="text-2xl mb-2">🤖</div>
              Nenhuma automação ainda.<br />Crie regras "quando X → faça Y" para o CRM trabalhar sozinho.
            </div>
          ) : (
            regras.map(r => (
              <div key={r.id} className="rounded-card border border-border p-3 flex items-center gap-3">
                <button
                  onClick={() => toggleAtivo(r)}
                  className={['w-9 h-5 rounded-full shrink-0 relative transition-colors', r.ativo ? 'bg-green' : 'bg-border'].join(' ')}
                  title={r.ativo ? 'Ativa' : 'Inativa'}
                >
                  <span className={['absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all', r.ativo ? 'left-[18px]' : 'left-0.5'].join(' ')} />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium text-[#11121A] truncate">{r.nome}</div>
                  <div className="text-[11px] text-gray truncate">
                    {r.condicao?.para ? `→ ${r.condicao.para}` : 'qualquer status'}
                    {r.condicao?.temperatura ? ` · ${r.condicao.temperatura}` : ''}
                    {' · '}{acaoLabel(r.acao)}
                  </div>
                </div>
                <button onClick={() => setEditando({ ...r, condicao: r.condicao ?? {}, acao_config: r.acao_config ?? {} })} className="text-[12px] text-blue hover:underline">Editar</button>
                <button onClick={() => excluir(r.id)} className="text-[12px] text-gray hover:text-red">✕</button>
              </div>
            ))
          )}
        </div>
      )}
    </Modal>
  )
}
