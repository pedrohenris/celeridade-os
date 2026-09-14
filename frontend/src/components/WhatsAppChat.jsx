/**
 * WhatsAppChat.jsx — thread de conversa do WhatsApp dentro do CRM.
 * Lê whatsapp_messages do lead/prospect, atualiza ao vivo (realtime) e
 * envia mensagens via Edge Function whatsapp-send.
 *
 * Props: leadId? , prospectId? , numero? (fallback) , nome?
 */
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'
import { useAuth } from '../hooks/useAuth.jsx'
import { wppFetchMensagens, wppSend, wppSendMedia, uploadWaMedia, mediatypeFromFile, prettyNumero, normalizeNumero } from '../lib/whatsapp'
import { IcChat, IcInbox, MsgContent, WaStatus } from './whatsapp/WaIcons.jsx'

const TIPO_BY_MEDIA = { image: 'imagem', video: 'video', audio: 'audio', document: 'documento' }

function fmtHora(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

export default function WhatsAppChat({ leadId, prospectId, numero, nome }) {
  const { empresaId } = useAuth()
  const [msgs, setMsgs]       = useState([])
  const [loading, setLoading] = useState(true)
  const [texto, setTexto]     = useState('')
  const [sending, setSending] = useState(false)
  const fimRef = useRef(null)
  const fileRef = useRef(null)

  const numeroNorm = normalizeNumero(numero || '')

  useEffect(() => {
    let cancel = false
    setLoading(true)
    wppFetchMensagens({ leadId, prospectId, numero }).then(d => {
      if (!cancel) { setMsgs(d); setLoading(false) }
    })
    return () => { cancel = true }
  }, [leadId, prospectId, numero])

  // Realtime: novas mensagens deste contato
  useEffect(() => {
    const filtro = leadId ? `lead_id=eq.${leadId}`
      : prospectId ? `prospect_id=eq.${prospectId}`
      : numeroNorm ? `numero=eq.${numeroNorm}` : null
    if (!filtro) return

    const ch = supabase
      .channel(`wpp-${leadId || prospectId || numeroNorm}`)
      .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'whatsapp_messages', filter: filtro },
        (payload) => {
          setMsgs(prev => prev.some(m => m.id === payload.new.id) ? prev : [...prev, payload.new])
        })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [leadId, prospectId, numeroNorm])

  // Auto-scroll ao final
  useEffect(() => { fimRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs.length, loading])

  async function enviar() {
    const t = texto.trim()
    if (!t || sending) return
    setSending(true)
    // Otimista
    const temp = {
      id: `temp-${Date.now()}`, from_me: true, conteudo: t, tipo: 'texto',
      status: 'enviando', timestamp_wa: new Date().toISOString(), _temp: true,
    }
    setMsgs(prev => [...prev, temp])
    setTexto('')
    try {
      const res = await wppSend({ texto: t, leadId, prospectId, numero })
      const real = res?.message
      setMsgs(prev => prev.map(m => m.id === temp.id ? { ...temp, ...real, status: real?.status ?? 'enviada', _temp: false } : m))
    } catch (e) {
      setMsgs(prev => prev.map(m => m.id === temp.id ? { ...m, status: 'erro' } : m))
      toast.error(e.message || 'Falha ao enviar.')
    } finally {
      setSending(false)
    }
  }

  async function enviarMidia(file) {
    if (!file || sending) return
    const mediatype = mediatypeFromFile(file)
    const tempId = `temp-${Date.now()}`
    const localUrl = URL.createObjectURL(file)
    const legenda = texto.trim()
    const temp = {
      id: tempId, from_me: true, tipo: TIPO_BY_MEDIA[mediatype] ?? 'documento', conteudo: legenda,
      media_url: localUrl, media_mime: file.type, media_filename: file.name,
      status: 'enviando', timestamp_wa: new Date().toISOString(), _temp: true,
    }
    setMsgs(prev => [...prev, temp])
    setSending(true)
    try {
      const up = await uploadWaMedia(file, empresaId)
      const res = await wppSendMedia({ ...up, caption: legenda || undefined, leadId, prospectId, numero })
      const real = res?.message
      setMsgs(prev => prev.map(x => x.id === tempId ? { ...temp, ...real, media_url: real?.media_url || localUrl, status: real?.status ?? 'enviada', _temp: false } : x))
      setTexto('')
    } catch (e) {
      setMsgs(prev => prev.map(x => x.id === tempId ? { ...x, status: 'erro' } : x))
      toast.error(e.message || 'Falha ao enviar mídia.')
    } finally { setSending(false) }
  }

  const semContato = !leadId && !prospectId && !numeroNorm

  return (
    <div className="flex flex-col h-[460px] rounded-card border border-border overflow-hidden bg-surface-2">
      {/* Cabeçalho */}
      <div className="flex items-center gap-2 px-4 py-2.5 bg-surface border-b border-border">
        <span className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: '#25D36615', color: '#25D366' }}><IcChat width={15} height={15} /></span>
        <div className="min-w-0">
          <div className="text-[13px] font-semibold truncate">{nome || 'Conversa'}</div>
          {numero && <div className="text-[11px] text-gray">{prettyNumero(numero)}</div>}
        </div>
      </div>

      {/* Mensagens */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2"
        style={{ background: 'repeating-linear-gradient(0deg,#f7f8fc,#f7f8fc 40px,#f4f6fc 40px,#f4f6fc 80px)' }}>
        {loading ? (
          <div className="space-y-2">
            {[0, 1, 2].map(i => <div key={i} className="h-9 rounded-input bg-surface animate-pulse w-2/3" />)}
          </div>
        ) : semContato ? (
          <div className="text-center text-gray text-[12px] py-10">
            Sem telefone cadastrado neste contato.<br />Adicione o número para conversar pelo WhatsApp.
          </div>
        ) : msgs.length === 0 ? (
          <div className="flex flex-col items-center text-center text-gray text-[12px] py-10 gap-2">
            <span className="text-gray/50"><IcInbox width={24} height={24} /></span>
            Nenhuma mensagem ainda.<br />Envie a primeira abaixo.
          </div>
        ) : (
          msgs.map(m => (
            <div key={m.id} className={`flex ${m.from_me ? 'justify-end' : 'justify-start'}`}>
              <div className={[
                'max-w-[78%] rounded-2xl px-3 py-2 text-[13px] leading-snug shadow-sm',
                m.from_me ? 'bg-[#d9fdd3] text-[#0f1f12] rounded-br-sm' : 'bg-surface text-text-primary rounded-bl-sm border border-border',
              ].join(' ')}>
                <MsgContent m={m} />
                <div className={`text-[9px] mt-0.5 text-right flex items-center justify-end gap-1 ${m.status === 'erro' ? 'text-red' : 'opacity-50'}`}>
                  {fmtHora(m.timestamp_wa)} {m.from_me && <WaStatus status={m.status} />}
                </div>
              </div>
            </div>
          ))
        )}
        <div ref={fimRef} />
      </div>

      {/* Input */}
      {!semContato && (
        <div className="flex items-end gap-2 p-2.5 bg-surface border-t border-border">
          <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden"
            onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) enviarMidia(f) }} />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={sending}
            className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-gray hover:text-text-primary hover:bg-surface-2 disabled:opacity-40 transition-colors"
            title="Anexar imagem ou vídeo"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
          </button>
          <textarea
            rows={1}
            className="input flex-1 resize-none max-h-24 text-[13px]"
            placeholder="Escreva uma mensagem…"
            value={texto}
            onChange={e => setTexto(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar() } }}
          />
          <button
            onClick={enviar}
            disabled={sending || !texto.trim()}
            className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-white disabled:opacity-40"
            style={{ background: '#25D366' }}
            title="Enviar (Enter)"
          >
            {sending ? '…' : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
            )}
          </button>
        </div>
      )}
    </div>
  )
}
