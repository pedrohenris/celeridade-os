/**
 * CaktoPanel.jsx — Painel da integração Cakto dentro do Financeiro.
 * Lista transações sincronizadas, status de conexão, sincronização e configuração.
 */
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { fmtBRL, fmtDataCurta as fmtData } from '../lib/formatters'
import { toast } from '../lib/toast'
import Modal from './Modal.jsx'
import { caktoStatus, caktoSalvarConfig, caktoSincronizar } from '../lib/cakto.js'
import { IcGear } from './ui/UiIcons.jsx'

const STATUS_BADGE = (s) => {
  const v = String(s ?? '').toLowerCase()
  if (['paid', 'approved', 'aprovado', 'pago', 'completed', 'purchase_approved'].some(x => v.includes(x))) return 'bg-green/15 text-green'
  if (['refund', 'chargeback', 'estorno', 'refused', 'recusado', 'canceled'].some(x => v.includes(x))) return 'bg-red/15 text-red'
  if (['pix', 'boleto', 'pending', 'pendente', 'gerado', 'waiting'].some(x => v.includes(x))) return 'bg-yellow/15 text-yellow'
  return 'bg-surface-2 text-gray'
}

const METODO_LABEL = {
  pix: 'PIX', credit_card: 'Cartão', cartao: 'Cartão', boleto: 'Boleto', picpay: 'PicPay',
}

export default function CaktoPanel() {
  const { isAdmin, isSocio } = useAuth()
  const podeConfig = isAdmin || isSocio

  const [transacoes, setTransacoes] = useState([])
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState(null)
  const [webhookUrl, setWebhookUrl] = useState('')
  const [sincronizando, setSincronizando] = useState(false)
  const [configOpen, setConfigOpen] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('cakto_transacoes').select('*').order('paid_at', { ascending: false }).limit(100)
    setTransacoes(data ?? [])
    setLoading(false)
    if (podeConfig) {
      try { const s = await caktoStatus(); setStatus(s.status); setWebhookUrl(s.webhookUrl) } catch { /* */ }
    }
  }

  async function sincronizar() {
    setSincronizando(true)
    try {
      const r = await caktoSincronizar()
      toast.success(`Sincronizado: ${r.importados} pedido(s), ${r.receitas} receita(s) lançada(s).`)
      load()
    } catch (e) { toast.error(e.message) }
    finally { setSincronizando(false) }
  }

  const conectado = status && status.CAKTO_CLIENT_ID && status.CAKTO_CLIENT_SECRET
  const totalRecebido = transacoes
    .filter(t => STATUS_BADGE(t.status).includes('green'))
    .reduce((s, t) => s + Number(t.amount || 0), 0)

  return (
    <div className="space-y-4">
      {/* Barra de status / ações */}
      <div className={`card ${conectado ? 'glass-verde' : ''} p-4 flex flex-wrap items-center gap-3`}>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: conectado ? '#0FA968' : '#CBD5E1' }} />
          <span className="text-[13px] font-semibold">
            Cakto {conectado ? 'conectada' : 'não configurada'}
          </span>
        </div>
        <div className="text-[12px] text-gray">
          {transacoes.length} transação(ões) · {fmtBRL(totalRecebido)} recebido
        </div>
        <div className="flex-1" />
        {podeConfig && (
          <>
            <button className="btn-secondary text-[12px] px-3 py-2 inline-flex items-center gap-1.5" onClick={() => setConfigOpen(true)}>
              <IcGear width={13} height={13} /> Configurar
            </button>
            <button className="btn-primary text-[12px] px-3 py-2 inline-flex items-center gap-1.5" onClick={sincronizar} disabled={sincronizando || !conectado}>
              {sincronizando ? 'Sincronizando…' : <><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" /><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" /></svg> Sincronizar pedidos</>}
            </button>
          </>
        )}
      </div>

      {/* Aviso de configuração */}
      {podeConfig && !conectado && (
        <div className="card glass-ambar p-4">
          <div className="text-[13px] font-semibold text-yellow mb-1">Configure a integração</div>
          <p className="text-[12px] text-gray">
            Gere um <b>client_id</b> e <b>client_secret</b> no painel da Cakto (Integrações → Cakto API),
            defina um <b>secret de webhook</b> e cole tudo em <b>Configurar</b>.
            Depois aponte o webhook da Cakto para a URL exibida lá.
          </p>
        </div>
      )}

      {/* Tabela de transações */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] min-w-[680px]">
            <thead className="bg-surface-2 text-gray">
              <tr>
                <th className="text-left px-4 py-2.5 label-uppercase font-normal">Data</th>
                <th className="text-left px-4 py-2.5 label-uppercase font-normal">Cliente</th>
                <th className="text-left px-4 py-2.5 label-uppercase font-normal">Produto</th>
                <th className="text-left px-4 py-2.5 label-uppercase font-normal">Método</th>
                <th className="text-center px-4 py-2.5 label-uppercase font-normal">Status</th>
                <th className="text-right px-4 py-2.5 label-uppercase font-normal">Valor</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="6" className="px-4 py-8 text-center text-gray">Carregando…</td></tr>
              ) : transacoes.length === 0 ? (
                <tr><td colSpan="6" className="px-4 py-10 text-center text-gray">
                  <div className="flex justify-center mb-2 text-gray/40"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="5" width="20" height="14" rx="2" /><line x1="2" y1="10" x2="22" y2="10" /></svg></div>
                  Nenhuma transação da Cakto ainda.<br />
                  <span className="text-[12px]">Configure a integração e sincronize, ou aguarde os webhooks de novas vendas.</span>
                </td></tr>
              ) : transacoes.map(t => (
                <tr key={t.id} className="border-t border-border hover:bg-surface-2/50">
                  <td className="px-4 py-3 text-gray">{fmtData(t.paid_at)}</td>
                  <td className="px-4 py-3">
                    <div className="text-white">{t.cliente_nome ?? '—'}</div>
                    {t.cliente_email && <div className="text-[11px] text-gray">{t.cliente_email}</div>}
                  </td>
                  <td className="px-4 py-3 text-gray">{t.produto_nome ?? '—'}</td>
                  <td className="px-4 py-3 text-gray">{METODO_LABEL[t.payment_method] ?? t.payment_method ?? '—'}</td>
                  <td className="px-4 py-3 text-center">
                    <span className={`badge text-[11px] ${STATUS_BADGE(t.status)}`}>{t.status ?? '—'}</span>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">{fmtBRL(t.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfigModal
        open={configOpen}
        onClose={() => setConfigOpen(false)}
        webhookUrl={webhookUrl}
        status={status}
        onSaved={load}
      />
    </div>
  )
}

function ConfigModal({ open, onClose, webhookUrl, status, onSaved }) {
  const [form, setForm] = useState({ client_id: '', client_secret: '', webhook_secret: '' })
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))

  async function salvar() {
    setSaving(true)
    try {
      // só envia campos preenchidos (não sobrescreve com vazio)
      const payload = {}
      if (form.client_id) payload.client_id = form.client_id
      if (form.client_secret) payload.client_secret = form.client_secret
      if (form.webhook_secret) payload.webhook_secret = form.webhook_secret
      await caktoSalvarConfig(payload)
      toast.success('Configuração da Cakto salva com segurança.')
      setForm({ client_id: '', client_secret: '', webhook_secret: '' })
      onSaved?.()
      onClose?.()
    } catch (e) { toast.error(e.message) }
    finally { setSaving(false) }
  }

  const has = (k) => status?.[k]

  return (
    <Modal open={open} onClose={onClose} title="Configurar Cakto" size="lg">
      <div className="space-y-4">
        <p className="text-[12px] text-gray">
          As credenciais são guardadas <b>criptografadas no servidor</b> (nunca no navegador).
          Deixe um campo em branco para manter o valor atual.
        </p>

        <div className="field">
          <label className="label-uppercase block mb-2">
            Client ID {has('CAKTO_CLIENT_ID') && <span className="text-green">✓ configurado</span>}
          </label>
          <input className="input" value={form.client_id} onChange={set('client_id')} placeholder="client_id da Cakto API" />
        </div>
        <div className="field">
          <label className="label-uppercase block mb-2">
            Client Secret {has('CAKTO_CLIENT_SECRET') && <span className="text-green">✓ configurado</span>}
          </label>
          <input className="input" type="password" value={form.client_secret} onChange={set('client_secret')} placeholder="client_secret da Cakto API" />
        </div>
        <div className="field">
          <label className="label-uppercase block mb-2">
            Secret do Webhook {has('CAKTO_WEBHOOK_SECRET') && <span className="text-green">✓ configurado</span>}
          </label>
          <input className="input" type="password" value={form.webhook_secret} onChange={set('webhook_secret')} placeholder="o mesmo secret configurado no painel Cakto" />
        </div>

        {/* URL do webhook para colar no painel Cakto */}
        <div
          className="p-3"
          style={{ background: '#F4F6FA', border: '1px solid #E3E9F3', borderRadius: 14 }}
        >
          <div className="label-uppercase mb-1.5">URL do webhook (cole no painel da Cakto)</div>
          <div className="flex items-center gap-2">
            <code className="text-[11px] text-blue-light flex-1 break-all">{webhookUrl || 'https://ibtxxduwighraaqahagn.supabase.co/functions/v1/cakto-webhook'}</code>
            <button
              type="button"
              className="btn-secondary text-[11px] px-2 py-1 shrink-0"
              onClick={() => { navigator.clipboard.writeText(webhookUrl || 'https://ibtxxduwighraaqahagn.supabase.co/functions/v1/cakto-webhook'); toast.success('URL copiada') }}
            >Copiar</button>
          </div>
          <p className="text-[10px] text-gray mt-2">
            No painel Cakto, configure o webhook apontando para essa URL e use o mesmo "Secret do Webhook" acima.
          </p>
        </div>

        <div className="flex gap-2 justify-end">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={salvar} disabled={saving}>{saving ? 'Salvando…' : 'Salvar credenciais'}</button>
        </div>
      </div>
    </Modal>
  )
}
