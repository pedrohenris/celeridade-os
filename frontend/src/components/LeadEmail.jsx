/**
 * LeadEmail.jsx — compositor de e-mail dentro do lead (CRM). Envia pela conta
 * Google conectada do usuário (Gmail). O envio fica registrado na timeline.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import { enviarEmailGmail, gmailDisponivel } from '../lib/gmail.js'
import { IcMail } from './ui/UiIcons.jsx'

export default function LeadEmail({ leadId, email, nome }) {
  const { user } = useAuth()
  const [to, setTo]         = useState(email || '')
  const [assunto, setAssunto] = useState('')
  const [corpo, setCorpo]   = useState('')
  const [enviando, setEnviando] = useState(false)
  const [disp, setDisp]     = useState(null) // null=checando, true/false
  const [enviadoEm, setEnviadoEm] = useState(null)

  useEffect(() => { setTo(email || '') }, [email])
  useEffect(() => { if (user) gmailDisponivel(user.id).then(setDisp) }, [user?.id])

  async function enviar(e) {
    e.preventDefault()
    if (!to.trim() || !assunto.trim() || !corpo.trim()) { toast.error('Preencha destinatário, assunto e mensagem.'); return }
    setEnviando(true)
    try {
      const saud = nome ? `Olá, ${nome.split(' ')[0]}!\n\n` : ''
      const r = await enviarEmailGmail({ to: to.trim(), subject: assunto.trim(), text: saud + corpo, leadId })
      toast.success(`E-mail enviado${r?.de ? ` por ${r.de}` : ''}.`)
      setEnviadoEm(new Date())
      setAssunto(''); setCorpo('')
    } catch (err) { toast.error(err.message || 'Falha ao enviar.') }
    finally { setEnviando(false) }
  }

  if (disp === false) {
    return (
      <div className="card p-6 text-center space-y-3">
        <span className="inline-flex w-12 h-12 rounded-full items-center justify-center bg-surface-2 border border-border text-gray"><IcMail width={22} height={22} /></span>
        <p className="text-[13px] text-gray max-w-sm mx-auto">
          Para enviar e-mails pelo Celeridade, conecte sua conta Google (com permissão de e-mail) em <b>Integrações</b>.
        </p>
        <Link to="/perfil" className="btn-primary text-[13px] inline-flex">Ir para Integrações</Link>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} className="space-y-3">
      <div className="flex items-center gap-2 text-[12px] text-gray">
        <IcMail width={15} height={15} />
        <span>Enviado pela sua conta Google conectada. Fica registrado na aba Atividades.</span>
      </div>

      <div>
        <label className="label-uppercase block mb-1.5">Para</label>
        <input type="email" className="input" value={to} onChange={e => setTo(e.target.value)} placeholder="contato@empresa.com" />
      </div>
      <div>
        <label className="label-uppercase block mb-1.5">Assunto</label>
        <input className="input" value={assunto} onChange={e => setAssunto(e.target.value)} placeholder="Ex.: Proposta Celeridade OS" />
      </div>
      <div>
        <label className="label-uppercase block mb-1.5">Mensagem</label>
        <textarea className="input min-h-[180px]" value={corpo} onChange={e => setCorpo(e.target.value)}
          placeholder={`Escreva a mensagem…${nome ? `\n\n(Vamos abrir com "Olá, ${nome.split(' ')[0]}!" automaticamente.)` : ''}`} />
      </div>

      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primary text-[13px] inline-flex items-center gap-1.5" disabled={enviando || disp === null}>
          <IcMail width={14} height={14} /> {enviando ? 'Enviando…' : 'Enviar e-mail'}
        </button>
        {enviadoEm && <span className="text-[12px] text-green">✓ Enviado às {enviadoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>}
      </div>
    </form>
  )
}
