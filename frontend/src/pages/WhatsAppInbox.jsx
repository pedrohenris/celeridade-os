/**
 * WhatsAppInbox.jsx — Caixa de entrada do WhatsApp (estilo app de mensagens).
 * Coluna esquerda: lista de conversas (última msg por número, nome do lead).
 * Coluna direita: thread da conversa + envio. Tudo ao vivo (realtime).
 * Identidade Celeridade (tema claro) + verde do WhatsApp nos acentos.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import PageTour from '../components/PageTour.jsx'

const WA_TOUR = [
  { el: '[data-tour-el="wa-conexao"]', title: 'Conexão', desc: 'Conecte o número de WhatsApp da empresa para conversar pelo sistema.' },
  { el: '[data-tour-el="wa-lista"]', title: 'Conversas', desc: 'Todas as conversas do número conectado — busque e abra para responder.' },
]
import { toast } from '../lib/toast'
import Modal from '../components/Modal.jsx'
import { IconSearch } from '../components/Icons.jsx'
import { useAuth } from '../hooks/useAuth.jsx'
import { IcChat, IcInbox, IcGear, MediaIcon, WaStatus, MsgContent, stripWa } from '../components/whatsapp/WaIcons.jsx'
import { wppConversas, wppFetchMensagens, wppSend, wppSendMedia, uploadWaMedia, mediatypeFromFile, prettyNumero } from '../lib/whatsapp'

const TIPO_BY_MEDIA = { image: 'imagem', video: 'video', audio: 'audio', document: 'documento' }

const WA_GREEN = '#25D366'

function fmtHora(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const hoje = new Date()
  const mesmoDia = d.toDateString() === hoje.toDateString()
  return mesmoDia
    ? d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
}
function fmtHoraCheia(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}
function Avatar({ nome, size = 42 }) {
  const ini = (nome || '?').trim().split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div className="shrink-0 rounded-full flex items-center justify-center text-white font-semibold"
      style={{ width: size, height: size, fontSize: size * 0.36, background: 'linear-gradient(135deg,#25D366,#128C7E)' }}>
      {ini}
    </div>
  )
}

export default function WhatsAppInbox() {
  const { empresaId } = useAuth()
  const [conversas, setConversas]   = useState([])
  const [loadingConv, setLoadingConv] = useState(true)
  const [sel, setSel]               = useState(null) // conversa selecionada
  const [msgs, setMsgs]             = useState([])
  const [loadingMsgs, setLoadingMsgs] = useState(false)
  const [busca, setBusca]           = useState('')
  const [texto, setTexto]           = useState('')
  const [sending, setSending]       = useState(false)
  const [configOpen, setConfigOpen] = useState(false)
  const fimRef = useRef(null)
  const fileRef = useRef(null)
  const selRef = useRef(null)
  selRef.current = sel

  // Carrega conversas
  async function loadConversas() {
    const data = await wppConversas()
    setConversas(data)
    setLoadingConv(false)
  }
  useEffect(() => { loadConversas() }, [])

  // Carrega mensagens da conversa selecionada
  useEffect(() => {
    if (!sel) { setMsgs([]); return }
    let cancel = false
    setLoadingMsgs(true)
    wppFetchMensagens({ numero: sel.numero }).then(d => {
      if (!cancel) { setMsgs(d); setLoadingMsgs(false) }
    })
    return () => { cancel = true }
  }, [sel?.numero])

  // Realtime: novas mensagens de qualquer conversa
  useEffect(() => {
    const ch = supabase
      .channel('wpp-inbox')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'whatsapp_messages' }, (payload) => {
        const m = payload.new
        loadConversas()
        if (selRef.current && m.numero === selRef.current.numero) {
          setMsgs(prev => prev.some(x => x.id === m.id) ? prev : [...prev, m])
        }
      })
      .subscribe()
    return () => { supabase.removeChannel(ch) }
  }, [])

  useEffect(() => { fimRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs.length, sel?.numero])

  const conversasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    if (!q) return conversas
    const dig = q.replace(/\D/g, '')   // só casa por número quando há dígitos (senão "includes('')" casava com tudo)
    return conversas.filter(c =>
      c.nome?.toLowerCase().includes(q) || (dig && c.numero?.includes(dig)))
  }, [conversas, busca])

  async function enviar() {
    const t = texto.trim()
    if (!t || sending || !sel) return
    setSending(true)
    const temp = { id: `temp-${Date.now()}`, from_me: true, conteudo: t, tipo: 'texto', status: 'enviando', timestamp_wa: new Date().toISOString(), _temp: true }
    setMsgs(prev => [...prev, temp])
    setTexto('')
    try {
      const res = await wppSend({ texto: t, numero: sel.numero, leadId: sel.lead_id, prospectId: sel.prospect_id })
      const real = res?.message
      setMsgs(prev => prev.map(x => x.id === temp.id ? { ...temp, ...real, status: real?.status ?? 'enviada', _temp: false } : x))
      loadConversas()
    } catch (e) {
      setMsgs(prev => prev.map(x => x.id === temp.id ? { ...x, status: 'erro' } : x))
      toast.error(e.message || 'Falha ao enviar.')
    } finally { setSending(false) }
  }

  async function enviarMidia(file) {
    if (!file || !sel || sending) return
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
      const res = await wppSendMedia({ ...up, caption: legenda || undefined, numero: sel.numero, leadId: sel.lead_id, prospectId: sel.prospect_id })
      const real = res?.message
      setMsgs(prev => prev.map(x => x.id === tempId ? { ...temp, ...real, media_url: real?.media_url || localUrl, status: real?.status ?? 'enviada', _temp: false } : x))
      setTexto('')
      loadConversas()
    } catch (e) {
      setMsgs(prev => prev.map(x => x.id === tempId ? { ...x, status: 'erro' } : x))
      toast.error(e.message || 'Falha ao enviar mídia.')
    } finally { setSending(false) }
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-display font-bold text-xl flex items-center gap-2">
            <span style={{ color: WA_GREEN }}><IcChat width={20} height={20} /></span> WhatsApp
          </h2>
          <p className="text-sm text-gray">Todas as conversas do número conectado — enviadas e recebidas.</p>
          <div className="mt-2"><PageTour pageName="WhatsApp" steps={WA_TOUR} /></div>
        </div>
        <button data-tour-el="wa-conexao" className="btn-secondary text-[13px] flex items-center gap-1.5" onClick={() => setConfigOpen(true)}>
          <IcGear width={14} height={14} /> Conexão
        </button>
      </div>

      {/* Painel de 2 colunas */}
      <div className="card overflow-hidden flex" style={{ height: 'calc(100vh - 190px)', minHeight: 460 }}>

        {/* ── Lista de conversas ─────────────────────────────────── */}
        <aside data-tour-el="wa-lista" className="w-full max-w-[330px] border-r border-border flex flex-col shrink-0"
          style={{ display: sel && window.innerWidth < 768 ? 'none' : 'flex' }}>
          <div className="p-3 border-b border-border">
            <div className="flex items-center gap-2 bg-surface-2 rounded-pill px-3 py-1.5 border border-border">
              <IconSearch width={13} height={13} />
              <input className="bg-transparent outline-none text-[13px] placeholder:text-gray w-full"
                placeholder="Buscar conversa…" value={busca} onChange={e => setBusca(e.target.value)} />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {loadingConv ? (
              <div className="p-4 space-y-2">{[0,1,2,3].map(i => <div key={i} className="h-14 rounded-input bg-surface-2 animate-pulse" />)}</div>
            ) : conversasFiltradas.length === 0 ? (
              <div className="p-8 text-center text-gray text-[13px]">
                <div className="flex justify-center mb-2 text-gray/50"><IcInbox width={30} height={30} /></div>
                {conversas.length === 0 ? 'Nenhuma conversa ainda. As mensagens recebidas e enviadas aparecem aqui.' : 'Nada encontrado.'}
              </div>
            ) : conversasFiltradas.map(c => {
              const ativo = sel?.numero === c.numero
              return (
                <button key={c.numero} onClick={() => setSel(c)}
                  className={['w-full text-left px-3 py-2.5 flex items-center gap-3 border-b border-border/60 transition-colors',
                    ativo ? 'bg-blue/5' : 'hover:bg-surface-2'].join(' ')}>
                  <Avatar nome={c.nome} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[13px] truncate text-text-primary">{c.nome}</span>
                      <span className="text-[10px] text-gray shrink-0">{fmtHora(c.ultima_em)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] text-gray truncate">
                        {c.ultima_from_me && <span className="text-gray">Você: </span>}
                        <MediaIcon tipo={c.ultima_tipo} />{stripWa(c.ultima_msg)}
                      </span>
                      {c.lead_id && <span className="text-[9px] text-blue-light shrink-0">● lead</span>}
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </aside>

        {/* ── Thread da conversa ─────────────────────────────────── */}
        <section className="flex-1 flex flex-col min-w-0"
          style={{ background: 'repeating-linear-gradient(0deg,#f7f8fc,#f7f8fc 40px,#f4f6fc 40px,#f4f6fc 80px)' }}>
          {!sel ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center text-gray px-6">
              <div className="mb-3 text-gray/40"><IcChat width={48} height={48} /></div>
              <p className="text-[14px] font-medium text-text-primary">Selecione uma conversa</p>
              <p className="text-[12px] mt-1 max-w-xs">Escolha um contato à esquerda para ver o histórico e responder.</p>
            </div>
          ) : (
            <>
              {/* Header da thread */}
              <div className="flex items-center gap-3 px-4 py-2.5 bg-surface border-b border-border shrink-0">
                <button className="md:hidden text-gray hover:text-text-primary" onClick={() => setSel(null)}>←</button>
                <Avatar nome={sel.nome} size={36} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-[14px] truncate">{sel.nome}</div>
                  <div className="text-[11px] text-gray">{prettyNumero(sel.numero)}</div>
                </div>
                {sel.lead_id && (
                  <Link to="/crm" className="text-[12px] text-blue-light hover:underline shrink-0">Ver lead ↗</Link>
                )}
              </div>

              {/* Mensagens */}
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1.5">
                {loadingMsgs ? (
                  <div className="space-y-2">{[0,1,2].map(i => <div key={i} className="h-9 w-2/3 rounded-input bg-surface animate-pulse" />)}</div>
                ) : msgs.length === 0 ? (
                  <div className="flex flex-col items-center text-center text-gray text-[12px] py-10 gap-2">
                    <span className="text-gray/50"><IcInbox width={26} height={26} /></span>
                    Nenhuma mensagem ainda. Envie a primeira abaixo.
                  </div>
                ) : msgs.map(m => (
                  <div key={m.id} className={`flex ${m.from_me ? 'justify-end' : 'justify-start'}`}>
                    <div className={[
                      'max-w-[72%] rounded-2xl px-3 py-2 text-[13px] leading-snug shadow-sm',
                      m.from_me ? 'bg-[#d9fdd3] text-[#0f1f12] rounded-br-sm' : 'bg-surface text-text-primary rounded-bl-sm border border-border',
                    ].join(' ')}>
                      <MsgContent m={m} />
                      <div className={`text-[9px] mt-0.5 text-right flex items-center justify-end gap-1 ${m.status === 'erro' ? 'text-red' : 'opacity-50'}`}>
                        {fmtHoraCheia(m.timestamp_wa)} {m.from_me && <WaStatus status={m.status} />}
                      </div>
                    </div>
                  </div>
                ))}
                <div ref={fimRef} />
              </div>

              {/* Composer */}
              <div className="flex items-end gap-2 p-2.5 bg-surface border-t border-border shrink-0">
                <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) enviarMidia(f) }} />
                <button onClick={() => fileRef.current?.click()} disabled={sending}
                  className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-gray hover:text-text-primary hover:bg-surface-2 disabled:opacity-40 transition-colors"
                  title="Anexar imagem ou vídeo">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>
                </button>
                <textarea rows={1} className="input flex-1 resize-none max-h-28 text-[13px]"
                  placeholder="Escreva uma mensagem…" value={texto} onChange={e => setTexto(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar() } }} />
                <button onClick={enviar} disabled={sending || !texto.trim()}
                  className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-white disabled:opacity-40"
                  style={{ background: WA_GREEN }} title="Enviar (Enter)">
                  {sending ? '…' : <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>}
                </button>
              </div>
            </>
          )}
        </section>
      </div>

      <Modal open={configOpen} onClose={() => setConfigOpen(false)} title="Conexão do WhatsApp" size="md">
        <div className="text-center space-y-3 py-4">
          <p className="text-[13px] text-gray max-w-sm mx-auto">
            A conexão do WhatsApp agora fica em <b>Integrações</b>, junto com Google e Instagram —
            tudo o que é externo num lugar só.
          </p>
          <Link to="/perfil" className="btn-primary text-[13px] inline-flex" onClick={() => setConfigOpen(false)}>
            Ir para Integrações
          </Link>
        </div>
      </Modal>
    </div>
  )
}
