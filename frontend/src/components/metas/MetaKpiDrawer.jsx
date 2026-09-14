/**
 * MetaKpiDrawer.jsx — painel de configuração de uma métrica do quadro de KPIs.
 * No padrão dos drawers de RH/CRM: nome, categoria, fonte do "Agora" + filtros do CRM, OK e Meta.
 */
import { useState } from 'react'
import { KPI_FONTES, KPI_TEMPERATURAS, KPI_MODOS, KPI_MODOS_DEAL } from '../../lib/metas.js'

const num = (s) => { const n = parseFloat(String(s).replace(/[R$\s.]/g, '').replace(',', '.')); return isNaN(n) ? 0 : n }

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="block text-[11.5px] font-semibold text-gray mb-1">{label}</span>
      {children}
    </label>
  )
}

export default function MetaKpiDrawer({ meta, categorias = [], profiles = [], onClose, onSave, onDelete }) {
  const [form, setForm] = useState(() => ({
    titulo: meta.titulo ?? '',
    categoria_id: meta.categoria_id ?? (categorias[0]?.id ?? null),
    metrica: meta.metrica ?? 'manual',
    fonte_config: { modo: 'atual', ...(meta.fonte_config || {}) },
    valor_ok: meta.valor_ok ?? 0,
    valor_meta: meta.valor_meta ?? 0,
  }))
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const setCfg = (k, v) => setForm(f => ({ ...f, fonte_config: { ...f.fonte_config, [k]: v } }))
  const auto = form.metrica !== 'manual'

  function salvar() {
    onSave({
      titulo: form.titulo.trim() || '—',
      categoria_id: form.categoria_id,
      metrica: form.metrica,
      fonte: auto ? 'auto' : 'manual',
      fonte_config: auto ? form.fonte_config : {},
      valor_ok: num(form.valor_ok),
      valor_meta: num(form.valor_meta),
    })
    onClose()
  }

  return (
    <>
      <div onClick={onClose} className="backdrop-blur-sm" style={{ position: 'fixed', inset: 0, background: 'rgba(20,27,46,.5)', zIndex: 60 }} />
      <div className="glass-strong" style={{ position: 'fixed', top: 0, right: 0, bottom: 0, width: 'min(410px,94vw)', zIndex: 61, borderRadius: 0, boxShadow: '-8px 0 44px -12px rgba(17,18,26,.35)', display: 'flex', flexDirection: 'column' }}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="font-display font-bold text-[15px]">Configurar métrica</h3>
          <button onClick={onClose} aria-label="Fechar" className="w-8 h-8 rounded-lg border border-border text-gray hover:text-blue hover:border-blue/40">✕</button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <Field label="Nome"><input className="input w-full" value={form.titulo} onChange={e => set('titulo', e.target.value)} placeholder="Ex.: Leads Quentes" /></Field>

          <Field label="Categoria">
            <select className="input w-full" value={form.categoria_id ?? ''} onChange={e => set('categoria_id', e.target.value || null)}>
              {categorias.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </Field>

          <Field label="De onde vem o &ldquo;Agora&rdquo;">
            <div className="space-y-1.5">
              {KPI_FONTES.map(f => (
                <button key={f.v} onClick={() => set('metrica', f.v)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-[13px] font-semibold flex items-center gap-2 transition-colors ${form.metrica === f.v ? 'border-blue bg-blue/5 text-blue' : 'border-border text-gray hover:border-blue/40'}`}>
                  <span>{f.auto ? '⚡' : '✎'}</span> {f.label}
                  <span className="ml-auto text-[11px] font-normal text-gray">{f.v === 'manual' ? 'digita à mão' : 'puxa do sistema'}</span>
                </button>
              ))}
            </div>
          </Field>

          {form.metrica === 'leads' && (
            <div className="p-3 space-y-3" style={{ background: '#F4F6FA', border: '1px solid #E3E9F3', borderRadius: 14 }}>
              <div className="text-[11px] font-bold uppercase tracking-wide text-gray">Filtros do CRM</div>
              <Field label="Temperatura">
                <div className="flex flex-wrap gap-1.5">
                  {KPI_TEMPERATURAS.map(t => (
                    <button key={t.v} onClick={() => setCfg('temperatura', t.v)}
                      className={`px-2.5 py-1 rounded-full text-[12px] font-semibold border ${(form.fonte_config.temperatura ?? 'todos') === t.v ? 'border-blue bg-blue/10 text-blue' : 'border-border text-gray hover:border-blue/40'}`}>{t.l}</button>
                  ))}
                </div>
              </Field>
              <Field label="Responsável">
                <select className="input w-full" value={form.fonte_config.responsavel ?? ''} onChange={e => setCfg('responsavel', e.target.value || null)}>
                  <option value="">Todos</option>
                  {profiles.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </Field>
              <Field label="Contagem">
                <select className="input w-full" value={form.fonte_config.modo ?? 'atual'} onChange={e => setCfg('modo', e.target.value)}>
                  {KPI_MODOS.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
                </select>
              </Field>
            </div>
          )}

          {form.metrica === 'deals_fechados' && (
            <div className="p-3 space-y-3" style={{ background: '#F4F6FA', border: '1px solid #E3E9F3', borderRadius: 14 }}>
              <div className="text-[11px] font-bold uppercase tracking-wide text-gray">Filtros</div>
              <Field label="Responsável">
                <select className="input w-full" value={form.fonte_config.responsavel ?? ''} onChange={e => setCfg('responsavel', e.target.value || null)}>
                  <option value="">Todos</option>
                  {profiles.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
              </Field>
              <Field label="Período">
                <select className="input w-full" value={form.fonte_config.modo ?? 'semana'} onChange={e => setCfg('modo', e.target.value)}>
                  {KPI_MODOS_DEAL.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
                </select>
              </Field>
            </div>
          )}

          {form.metrica === 'receita_recebida' && (
            <Field label="Período">
              <select className="input w-full" value={form.fonte_config.modo ?? 'semana'} onChange={e => setCfg('modo', e.target.value)}>
                {KPI_MODOS_DEAL.map(m => <option key={m.v} value={m.v}>{m.l}</option>)}
              </select>
            </Field>
          )}

          {form.metrica === 'saldo_caixa' && (
            <p className="text-[12px] text-gray">Puxa o saldo em caixa atual (recebido − saídas) do Financeiro.</p>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <Field label="OK (mínimo aceitável)"><input className="input w-full" value={form.valor_ok} onChange={e => set('valor_ok', e.target.value)} /></Field>
            <Field label="Meta (alvo)"><input className="input w-full" value={form.valor_meta} onChange={e => set('valor_meta', e.target.value)} /></Field>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-4 border-t border-border">
          <button onClick={onDelete} className="text-[13px] text-red hover:underline">Remover</button>
          <div className="flex gap-2">
            <button onClick={onClose} className="btn-secondary text-[13px]">Cancelar</button>
            <button onClick={salvar} className="btn-primary text-[13px]">Salvar</button>
          </div>
        </div>
      </div>
    </>
  )
}
