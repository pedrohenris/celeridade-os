/**
 * CronogramaPagamentos.jsx — Timeline de pagamentos do projeto
 * Status: pendente / pago / atrasado / cancelado
 * Aviso visual: vencimento próximo (≤7d) ou atrasado
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import Modal from '../Modal.jsx'
import { IconPlus } from '../Icons.jsx'

const fmtBRL = (v) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(v || 0))

const fmtData = (iso) => iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR') : '—'

const STATUS_INFO = {
  pendente:    { label: 'Pendente',    bg: 'bg-yellow/15', color: 'text-yellow', borderColor: '#FDAB3D' },
  pago:        { label: 'Pago',        bg: 'bg-green/15',  color: 'text-green',  borderColor: '#00C875' },
  atrasado:    { label: 'Atrasado',    bg: 'bg-red/15',    color: 'text-red',    borderColor: '#E2445C' },
  cancelado:   { label: 'Cancelado',   bg: 'bg-gray/15',   color: 'text-gray',   borderColor: '#94A3B8' },
}

const VAZIO = {
  descricao: '', valor: '', data_vencimento: '', status: 'pendente',
  data_pagamento: '', forma_pagamento: '', observacoes: '',
}

function diasAteVencimento(iso) {
  if (!iso) return null
  const hoje = new Date(); hoje.setHours(0,0,0,0)
  const venc = new Date(`${iso}T00:00:00`)
  return Math.ceil((venc - hoje) / (1000 * 60 * 60 * 24))
}

export default function CronogramaPagamentos({ projetoId }) {
  const [pagamentos, setPagamentos] = useState([])
  const [loading, setLoading]       = useState(true)
  const [filtro, setFiltro]         = useState('todos')
  const [modal, setModal]           = useState({ open: false, pagamento: null })

  useEffect(() => { load() }, [projetoId])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('pagamentos_cronograma')
      .select('*')
      .eq('projeto_id', projetoId)
      .order('data_vencimento')
    setPagamentos(data ?? [])
    setLoading(false)

    // Auto-atualiza atrasados
    if (data) {
      const hoje = new Date().toISOString().slice(0, 10)
      const atrasadosIds = data
        .filter((p) => p.status === 'pendente' && p.data_vencimento < hoje)
        .map((p) => p.id)
      if (atrasadosIds.length > 0) {
        await supabase.from('pagamentos_cronograma').update({ status: 'atrasado' }).in('id', atrasadosIds)
        setPagamentos((prev) => prev.map((p) => atrasadosIds.includes(p.id) ? { ...p, status: 'atrasado' } : p))
      }
    }
  }

  const filtrados = useMemo(() => {
    if (filtro === 'todos') return pagamentos
    return pagamentos.filter((p) => p.status === filtro)
  }, [pagamentos, filtro])

  const totais = useMemo(() => {
    const t = { pendente: 0, pago: 0, atrasado: 0, cancelado: 0, total: 0 }
    for (const p of pagamentos) {
      const v = Number(p.valor)
      t[p.status] = (t[p.status] || 0) + v
      t.total += v
    }
    return t
  }, [pagamentos])

  async function marcarPago(p) {
    const hoje = new Date().toISOString().slice(0, 10)
    await supabase.from('pagamentos_cronograma').update({
      status: 'pago', data_pagamento: hoje,
    }).eq('id', p.id)
    setPagamentos((prev) => prev.map((x) => x.id === p.id ? { ...x, status: 'pago', data_pagamento: hoje } : x))
  }

  async function deletarPagamento(id) {
    if (!confirm('Excluir este pagamento?')) return
    await supabase.from('pagamentos_cronograma').delete().eq('id', id)
    setPagamentos((prev) => prev.filter((p) => p.id !== id))
  }

  return (
    <div className="space-y-4">
      {/* Resumo */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <ResumoCard label="Total" valor={totais.total} color="text-white" emoji="💰" />
        <ResumoCard label="Pago"     valor={totais.pago}     color="text-green"  emoji="✓" />
        <ResumoCard label="Pendente" valor={totais.pendente} color="text-yellow" emoji="⏳" />
        <ResumoCard label="Atrasado" valor={totais.atrasado} color="text-red"    emoji="⚠️" />
      </div>

      {/* Header + filtros */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="label-uppercase mr-1">Status:</span>
          {['todos', 'pendente', 'pago', 'atrasado', 'cancelado'].map((f) => (
            <button
              key={f}
              onClick={() => setFiltro(f)}
              className={`badge capitalize transition-colors border ${
                filtro === f ? 'bg-blue text-surface border-blue' : 'border-border text-gray hover:text-white'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <button
          className="btn-primary text-[12px]"
          onClick={() => setModal({ open: true, pagamento: null })}
        >
          <IconPlus width={14} height={14} /> Novo pagamento
        </button>
      </div>

      {/* Lista timeline */}
      {loading ? (
        <div className="card p-10 text-center text-gray text-sm">Carregando…</div>
      ) : filtrados.length === 0 ? (
        <div className="card p-10 text-center">
          <div className="text-4xl mb-2">📅</div>
          <p className="text-sm text-gray">Nenhum pagamento agendado.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtrados.map((p) => {
            const info = STATUS_INFO[p.status] ?? STATUS_INFO.pendente
            const dias = diasAteVencimento(p.data_vencimento)
            const urgente = p.status === 'pendente' && dias !== null && dias <= 7 && dias >= 0
            const atrasado = p.status === 'atrasado'

            return (
              <div
                key={p.id}
                className={[
                  'card p-3 flex items-center gap-3',
                  urgente ? 'border-yellow' : atrasado ? 'border-red' : '',
                ].join(' ')}
                style={{ borderLeft: `4px solid ${info.borderColor}` }}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className={`badge ${info.bg} ${info.color}`}>{info.label}</span>
                    {urgente && (
                      <span className="badge bg-yellow/15 text-yellow">⚠ Vence em {dias}d</span>
                    )}
                    {atrasado && dias !== null && (
                      <span className="badge bg-red/15 text-red">⚠ {Math.abs(dias)}d em atraso</span>
                    )}
                    {p.forma_pagamento && (
                      <span className="text-[10px] text-gray uppercase tracking-wider">{p.forma_pagamento}</span>
                    )}
                  </div>
                  <div className="font-display font-bold text-[13px] text-white">{p.descricao}</div>
                  <div className="flex items-center gap-3 mt-1 text-[11px] text-gray">
                    <span><span className="label-uppercase mr-1">Venc.</span>{fmtData(p.data_vencimento)}</span>
                    {p.data_pagamento && (
                      <span><span className="label-uppercase mr-1">Pago em</span>{fmtData(p.data_pagamento)}</span>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="font-display font-bold text-base text-white">{fmtBRL(p.valor)}</div>
                  <div className="flex gap-1 mt-1 justify-end">
                    {p.status !== 'pago' && p.status !== 'cancelado' && (
                      <button
                        onClick={() => marcarPago(p)}
                        className="text-[10px] px-2 py-0.5 rounded-pill border border-green/40 text-green hover:bg-green/10"
                      >
                        ✓ Pagar
                      </button>
                    )}
                    <button
                      onClick={() => setModal({ open: true, pagamento: p })}
                      className="text-[10px] px-2 py-0.5 rounded-pill border border-border text-gray hover:text-blue hover:border-blue"
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => deletarPagamento(p.id)}
                      className="text-gray hover:text-red text-sm px-1"
                    >✕</button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <PagamentoModal
        open={modal.open}
        pagamento={modal.pagamento}
        projetoId={projetoId}
        onClose={() => setModal({ open: false, pagamento: null })}
        onSaved={() => { setModal({ open: false, pagamento: null }); load() }}
      />
    </div>
  )
}

function ResumoCard({ label, valor, color, emoji }) {
  return (
    <div className="card p-3">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-base">{emoji}</span>
        <span className="label-uppercase">{label}</span>
      </div>
      <div className={`font-display font-bold text-base ${color}`}>{fmtBRL(valor)}</div>
    </div>
  )
}

function PagamentoModal({ open, pagamento, projetoId, onClose, onSaved }) {
  const [form, setForm]     = useState(pagamento ?? VAZIO)
  const [saving, setSaving] = useState(false)
  const [error, setError]   = useState('')

  useEffect(() => {
    if (open) { setForm(pagamento ? { ...pagamento } : { ...VAZIO }); setError('') }
  }, [open, pagamento])

  async function salvar() {
    if (!form.descricao?.trim() || !form.valor || !form.data_vencimento) {
      setError('Descrição, valor e vencimento são obrigatórios.')
      return
    }
    setSaving(true)
    try {
      const payload = {
        projeto_id: projetoId,
        descricao: form.descricao.trim(),
        valor: Number(form.valor),
        data_vencimento: form.data_vencimento,
        status: form.status,
        data_pagamento: form.data_pagamento || null,
        forma_pagamento: form.forma_pagamento?.trim() || null,
        observacoes: form.observacoes?.trim() || null,
      }
      if (pagamento?.id) {
        await supabase.from('pagamentos_cronograma').update(payload).eq('id', pagamento.id)
      } else {
        await supabase.from('pagamentos_cronograma').insert(payload)
      }
      onSaved?.()
    } catch (e) {
      setError(e.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={pagamento?.id ? '✎ Editar pagamento' : '+ Novo pagamento'} size="md">
      <div className="space-y-3">
        <input
          className="input"
          placeholder="Descrição* (ex: Entrada 30%)"
          value={form.descricao}
          onChange={(e) => setForm((v) => ({ ...v, descricao: e.target.value }))}
          autoFocus
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number" className="input"
            placeholder="Valor*"
            value={form.valor}
            onChange={(e) => setForm((v) => ({ ...v, valor: e.target.value }))}
            min="0" step="0.01"
          />
          <input
            type="date" className="input"
            value={form.data_vencimento ?? ''}
            onChange={(e) => setForm((v) => ({ ...v, data_vencimento: e.target.value }))}
          />
        </div>
        <select
          className="input"
          value={form.status}
          onChange={(e) => setForm((v) => ({ ...v, status: e.target.value }))}
        >
          <option value="pendente">Pendente</option>
          <option value="pago">Pago</option>
          <option value="atrasado">Atrasado</option>
          <option value="cancelado">Cancelado</option>
        </select>
        {form.status === 'pago' && (
          <input
            type="date" className="input"
            placeholder="Data do pagamento"
            value={form.data_pagamento ?? ''}
            onChange={(e) => setForm((v) => ({ ...v, data_pagamento: e.target.value }))}
          />
        )}
        <input
          className="input"
          list="formas-pagto"
          placeholder="Forma de pagamento (PIX, Boleto, Cartão…)"
          value={form.forma_pagamento ?? ''}
          onChange={(e) => setForm((v) => ({ ...v, forma_pagamento: e.target.value }))}
        />
        <datalist id="formas-pagto">
          <option value="PIX" /><option value="Boleto" /><option value="Cartão de crédito" />
          <option value="Cartão de débito" /><option value="Transferência" /><option value="Dinheiro" />
        </datalist>
        <textarea
          className="input"
          placeholder="Observações"
          rows={2}
          value={form.observacoes ?? ''}
          onChange={(e) => setForm((v) => ({ ...v, observacoes: e.target.value }))}
        />
        {error && <div className="text-sm text-red">{error}</div>}
        <div className="flex gap-2 justify-end pt-2">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={salvar} disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar'}
          </button>
        </div>
      </div>
    </Modal>
  )
}
