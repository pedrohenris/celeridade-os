/**
 * WhatsAppConfig.jsx — conexão do número de WhatsApp da empresa (Evolution API).
 * Mostra status, gera QR code para parear, faz polling até conectar e desconecta.
 * Só admin/sócio acessam (a Edge Function também valida no servidor).
 */
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'
import { wppConnect, wppStatus, wppDisconnect, prettyNumero } from '../lib/whatsapp'
import { IcWhatsApp, IcGear, IcClock } from './whatsapp/WaIcons.jsx'

const STATUS_INFO = {
  conectado:    { label: 'Conectado',    cor: '#0FA968', dot: '●', glass: 'glass-verde' },
  conectando:   { label: 'Aguardando…',  cor: '#E08600', dot: '◷', glass: 'glass-ambar' },
  desconectado: { label: 'Desconectado', cor: '#94A3B8', dot: '○', glass: '' },
}

export default function WhatsAppConfig() {
  const [inst, setInst]       = useState(null)
  const [loading, setLoading] = useState(true)
  const [qr, setQr]           = useState(null)
  const [busy, setBusy]       = useState(false)
  const [naoConfig, setNaoConfig] = useState(false) // secrets ausentes
  const pollRef = useRef(null)

  useEffect(() => { load(); return () => clearInterval(pollRef.current) }, [])

  async function load() {
    setLoading(true)
    const { data } = await supabase.from('whatsapp_instances').select('*').eq('ativo', true).limit(1).maybeSingle()
    setInst(data ?? null)
    setLoading(false)
    if (data?.status === 'conectado') return
    // confirma status real no servidor (silencioso)
    try { const s = await wppStatus(); aplicaStatus(s) } catch (e) {
      if (/n[aã]o configurada/i.test(e.message)) setNaoConfig(true)
    }
  }

  function aplicaStatus(s) {
    if (!s) return
    setInst(prev => ({ ...(prev || {}), status: s.status, numero: s.numero ?? prev?.numero, instance_name: s.instance_name ?? prev?.instance_name }))
    if (s.status === 'conectado') { setQr(null); stopPoll() }
  }

  function startPoll() {
    stopPoll()
    pollRef.current = setInterval(async () => {
      try { const s = await wppStatus(); aplicaStatus(s) } catch { /* noop */ }
    }, 4000)
  }
  function stopPoll() { clearInterval(pollRef.current); pollRef.current = null }

  async function conectar() {
    setBusy(true); setNaoConfig(false)
    try {
      const r = await wppConnect()
      setQr(r.qr || null)
      setInst(prev => ({ ...(prev || {}), status: 'conectando', instance_name: r.instance_name }))
      if (!r.qr) toast.info('Instância criada. Aguardando QR…')
      startPoll()
    } catch (e) {
      if (/n[aã]o configurada/i.test(e.message)) setNaoConfig(true)
      else toast.error(e.message)
    } finally { setBusy(false) }
  }

  async function desconectar() {
    if (!confirm('Desconectar o WhatsApp? Você precisará parear de novo com o QR code.')) return
    setBusy(true)
    try { await wppDisconnect(); setQr(null); setInst(prev => ({ ...prev, status: 'desconectado', numero: null })); stopPoll() }
    catch (e) { toast.error(e.message) }
    finally { setBusy(false) }
  }

  const st = STATUS_INFO[inst?.status] ?? STATUS_INFO.desconectado
  const conectado = inst?.status === 'conectado'

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h3 className="font-semibold text-[15px] flex items-center gap-1.5">
          <span style={{ color: '#25D366' }}><IcWhatsApp width={16} height={16} /></span> WhatsApp da empresa
        </h3>
        <p className="text-[13px] text-gray mt-1">
          Conecte um número de WhatsApp para conversar com leads direto do CRM. As mensagens aparecem
          na aba WhatsApp de cada lead, e novas conversas são vinculadas pelo telefone.
        </p>
      </div>

      {naoConfig && (
        <div className="card glass-ambar px-4 py-3 text-[12px] text-yellow flex items-start gap-2">
          <IcGear width={14} height={14} className="mt-0.5 shrink-0" />
          <span>A Evolution API ainda não foi configurada no servidor. Suba a Evolution na VPS e preencha os
          secrets <code>evolution_api_url</code> e <code>evolution_api_key</code> (veja o README em <code>infra/evolution</code>).</span>
        </div>
      )}

      {/* Card de status */}
      <div className={`card ${st.glass} p-4 flex items-center justify-between gap-4 flex-wrap`}>
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: '#25D36615', color: '#25D366' }}><IcWhatsApp width={20} height={20} /></span>
          <div>
            <div className="flex items-center gap-2 text-[14px] font-semibold">
              <span style={{ color: st.cor }}>{st.dot}</span> {st.label}
            </div>
            {conectado && inst?.numero
              ? <div className="text-[12px] text-gray">{prettyNumero(inst.numero)}{inst.profile_name ? ` · ${inst.profile_name}` : ''}</div>
              : <div className="text-[12px] text-gray">{loading ? 'Verificando…' : 'Nenhum número conectado'}</div>}
          </div>
        </div>
        <div className="flex gap-2">
          {conectado ? (
            <button className="btn-secondary text-[12px]" onClick={desconectar} disabled={busy}>
              {busy ? '…' : 'Desconectar'}
            </button>
          ) : (
            <button className="btn-primary text-[12px]" onClick={conectar} disabled={busy || naoConfig}>
              {busy ? 'Conectando…' : (inst?.status === 'conectando' ? 'Gerar novo QR' : 'Conectar WhatsApp')}
            </button>
          )}
        </div>
      </div>

      {/* QR Code */}
      {!conectado && qr && (
        <div className="card p-6 flex flex-col items-center gap-3 text-center">
          <div className="text-[13px] font-semibold">Escaneie com o WhatsApp</div>
          <div className="p-3 rounded-card" style={{ background: '#FFFFFF', border: '1px solid #E3E9F3', boxShadow: '0 10px 30px rgba(26,52,96,0.16)' }}>
            <img src={qr.startsWith('data:') ? qr : `data:image/png;base64,${qr}`} alt="QR Code WhatsApp" className="w-56 h-56" />
          </div>
          <ol className="text-[12px] text-gray text-left list-decimal pl-5 space-y-0.5">
            <li>Abra o WhatsApp no celular</li>
            <li>Toque em <b>Aparelhos conectados</b></li>
            <li>Toque em <b>Conectar um aparelho</b></li>
            <li>Aponte a câmera para este código</li>
          </ol>
          <div className="text-[11px] text-yellow flex items-center justify-center gap-1"><IcClock width={11} height={11} /> Aguardando leitura… o status atualiza sozinho.</div>
        </div>
      )}

      <div className="text-[11px] text-gray">
        <b className="text-gray">Dica:</b> use um número dedicado ao atendimento (não o pessoal). O WhatsApp permite só um aparelho web por número.
      </div>
    </div>
  )
}
