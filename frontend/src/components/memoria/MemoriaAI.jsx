/**
 * MemoriaAI.jsx
 * Chat flutuante que conversa com o banco de memória da empresa via Groq (Llama 3.3 70B).
 * Chama a Edge Function `memoria-ai` no Supabase — nenhuma chave de API fica no frontend.
 */

import { useEffect, useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'

// Sugestões rápidas de perguntas
const SUGESTOES = [
  'Quais foram os principais acontecimentos do último mês?',
  'O que aprendemos com nossos clientes até agora?',
  'Que padrões você vê nas nossas reuniões comerciais?',
  'Quais são os marcos mais importantes da empresa em 2026?',
  'Resuma nossas parcerias e relações estratégicas',
]

function IconSparkle() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
      <path d="M5 3l.9 2.1L8 6l-2.1.9L5 9l-.9-2.1L2 6l2.1-.9z" />
      <path d="M19 17l.9 2.1L22 20l-2.1.9L19 23l-.9-2.1L16 20l2.1-.9z" />
    </svg>
  )
}

function IconSend() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  )
}

function IconClose() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  )
}

// Formata texto markdown básico em JSX (negrito, itálico, listas, parágrafos)
function MarkdownText({ text }) {
  const lines = text.split('\n')
  return (
    <div style={{ fontSize: 13, lineHeight: 1.7, color: '#1E293B' }}>
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} style={{ height: 8 }} />

        // Lista com bullet
        if (/^[-•*]\s/.test(line)) {
          const content = line.replace(/^[-•*]\s/, '')
          return (
            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 2 }}>
              <span style={{ color: '#2222FF', fontWeight: 700, flexShrink: 0 }}>·</span>
              <span dangerouslySetInnerHTML={{ __html: formatInline(content) }} />
            </div>
          )
        }

        // Lista numerada
        if (/^\d+\.\s/.test(line)) {
          const num = line.match(/^(\d+)\./)[1]
          const content = line.replace(/^\d+\.\s/, '')
          return (
            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 2 }}>
              <span style={{ color: '#2222FF', fontWeight: 700, flexShrink: 0, minWidth: 16 }}>{num}.</span>
              <span dangerouslySetInnerHTML={{ __html: formatInline(content) }} />
            </div>
          )
        }

        // Título com ###
        if (/^###\s/.test(line)) {
          return <div key={i} style={{ fontWeight: 700, fontSize: 13, color: '#11121A', marginTop: 10, marginBottom: 4 }}>{line.replace(/^###\s/, '')}</div>
        }
        if (/^##\s/.test(line)) {
          return <div key={i} style={{ fontWeight: 700, fontSize: 14, color: '#11121A', marginTop: 12, marginBottom: 4 }}>{line.replace(/^##\s/, '')}</div>
        }

        return (
          <p key={i} style={{ margin: '0 0 4px' }}
            dangerouslySetInnerHTML={{ __html: formatInline(line) }} />
        )
      })}
    </div>
  )
}

// Escapa HTML para evitar XSS — o texto vem do LLM sobre dados da memória (inseridos por usuários)
function escHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function formatInline(text) {
  // Escapa PRIMEIRO; os marcadores **/*/` continuam literais e o markdown é aplicado depois.
  return escHtml(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code style="background:#F1F5F9;padding:1px 5px;border-radius:4px;font-size:12px">$1</code>')
}

export default function MemoriaAI() {
  const [open, setOpen]         = useState(false)
  const [input, setInput]       = useState('')
  const [loading, setLoading]   = useState(false)
  const [historico, setHistorico] = useState([]) // [{role, content}]
  const [erro, setErro]         = useState('')
  const endRef = useRef(null)
  const inputRef = useRef(null)

  // Scroll automático para o final das mensagens
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [historico, loading])

  // Foco no input ao abrir
  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 100)
  }, [open])

  async function enviar(pergunta) {
    const q = (pergunta ?? input).trim()
    if (!q || loading) return

    setInput('')
    setErro('')
    const novaMsg = { role: 'user', content: q }
    const historicoAtualizado = [...historico, novaMsg]
    setHistorico(historicoAtualizado)
    setLoading(true)

    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!session) throw new Error('Sessão expirada. Faça login novamente.')

      const res = await supabase.functions.invoke('memoria-ai', {
        body: {
          pergunta: q,
          historico: historicoAtualizado.slice(-8), // envia últimas 4 trocas como contexto
        },
      })

      if (res.error) throw new Error(res.error.message)
      const { resposta, error: apiErr } = res.data ?? {}
      if (apiErr) throw new Error(apiErr)

      setHistorico(prev => [...prev, { role: 'assistant', content: resposta }])
    } catch (e) {
      setErro(e.message ?? 'Erro ao consultar IA')
    } finally {
      setLoading(false)
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      enviar()
    }
  }

  function limpar() {
    setHistorico([])
    setErro('')
    setInput('')
  }

  const temHistorico = historico.length > 0

  return (
    <>
      {/* Botão flutuante */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          title="Perguntar para a IA sobre a memória da empresa"
          style={{
            position: 'fixed', bottom: 28, right: 28,
            width: 52, height: 52, borderRadius: '50%',
            background: 'linear-gradient(135deg, #2222FF, #7C3CFF)',
            border: 'none', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'white', boxShadow: '0 4px 20px rgba(34,34,255,0.45)',
            transition: 'all 0.2s', zIndex: 1000,
          }}
          onMouseEnter={e => { e.currentTarget.style.transform = 'scale(1.08)'; e.currentTarget.style.boxShadow = '0 6px 28px rgba(34,34,255,0.55)' }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'scale(1)'; e.currentTarget.style.boxShadow = '0 4px 20px rgba(34,34,255,0.45)' }}
        >
          <IconSparkle />
        </button>
      )}

      {/* Painel de chat */}
      {open && (
        <div style={{
          position: 'fixed', bottom: 16, right: 12, left: 'auto',
          width: 'min(420px, calc(100vw - 24px))',
          height: 'min(580px, calc(100dvh - 90px))',
          maxWidth: '100vw',
          background: '#F4F6FA', backdropFilter: 'blur(38px) saturate(2)', WebkitBackdropFilter: 'blur(38px) saturate(2)',
          borderRadius: 16,
          border: '1px solid #E8E9F2',
          boxShadow: '0 20px 60px rgba(0,0,0,0.15), 0 4px 16px rgba(0,0,0,0.08)',
          display: 'flex', flexDirection: 'column',
          zIndex: 1000,
          animation: 'fadeIn 0.18s ease',
          fontFamily: 'Inter, sans-serif',
        }}>

          {/* Header */}
          <div style={{
            padding: '14px 16px',
            borderBottom: '1px solid #F1F5F9',
            display: 'flex', alignItems: 'center', gap: 10,
          }}>
            <div style={{
              width: 34, height: 34, borderRadius: 10,
              background: 'linear-gradient(135deg, #2222FF, #7C3CFF)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'white', flexShrink: 0,
            }}>
              <IconSparkle />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#11121A' }}>Assistente de Memória</div>
              <div style={{ fontSize: 11, color: '#94A3B8' }}>Baseado em {temHistorico ? 'seus eventos registrados' : '54 eventos · Llama 3.3 70B'}</div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {temHistorico && (
                <button
                  onClick={limpar}
                  title="Limpar conversa"
                  style={{
                    padding: '4px 8px', borderRadius: 6, border: '1px solid #E8E9F2',
                    background: 'transparent', cursor: 'pointer', fontSize: 11,
                    color: '#94A3B8', transition: 'all 0.12s',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#F6F7FB'; e.currentTarget.style.color = '#72758A' }}
                  onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#94A3B8' }}
                >
                  Limpar
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                style={{
                  width: 28, height: 28, borderRadius: 8,
                  border: '1px solid #E8E9F2', background: 'transparent',
                  cursor: 'pointer', color: '#94A3B8',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  transition: 'all 0.12s',
                }}
                onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#FEF2F2'; e.currentTarget.style.color = '#FF4D6D' }}
                onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#94A3B8' }}
              >
                <IconClose />
              </button>
            </div>
          </div>

          {/* Área de mensagens */}
          <div style={{
            flex: 1, overflowY: 'auto', padding: '16px 16px 8px',
            display: 'flex', flexDirection: 'column', gap: 12,
          }}>

            {/* Estado inicial — sugestões */}
            {!temHistorico && !loading && (
              <div>
                <div style={{ fontSize: 12, color: '#94A3B8', marginBottom: 12, textAlign: 'center' }}>
                  Pergunte qualquer coisa sobre a história e os acontecimentos da empresa
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {SUGESTOES.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => enviar(s)}
                      style={{
                        textAlign: 'left', padding: '9px 12px', borderRadius: 10,
                        border: '1px solid #E3E9F3', background: '#F4F6FA',
                        cursor: 'pointer', fontSize: 12, color: '#475569',
                        transition: 'all 0.12s', lineHeight: 1.4,
                      }}
                      onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#EFF6FF'; e.currentTarget.style.borderColor = '#BFDBFE'; e.currentTarget.style.color = '#1D4ED8' }}
                      onMouseLeave={e => { e.currentTarget.style.backgroundColor = '#F6F7FB'; e.currentTarget.style.borderColor = '#E8E9F2'; e.currentTarget.style.color = '#475569' }}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Mensagens do histórico */}
            {historico.map((msg, i) => (
              <div
                key={i}
                style={{
                  display: 'flex',
                  justifyContent: msg.role === 'user' ? 'flex-end' : 'flex-start',
                }}
              >
                {msg.role === 'assistant' && (
                  <div style={{
                    width: 24, height: 24, borderRadius: 8, flexShrink: 0,
                    background: 'linear-gradient(135deg, #2222FF, #7C3CFF)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    marginRight: 8, marginTop: 2, color: 'white',
                  }}>
                    <IconSparkle />
                  </div>
                )}
                <div style={{
                  maxWidth: '82%',
                  padding: '10px 13px',
                  borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                  background: msg.role === 'user'
                    ? 'linear-gradient(135deg, #2222FF, #6366F1)'
                    : '#F6F7FB',
                  border: msg.role === 'user' ? 'none' : '1px solid #E8E9F2',
                }}>
                  {msg.role === 'user' ? (
                    <p style={{ margin: 0, fontSize: 13, color: 'white', lineHeight: 1.5 }}>{msg.content}</p>
                  ) : (
                    <MarkdownText text={msg.content} />
                  )}
                </div>
              </div>
            ))}

            {/* Indicador de carregamento */}
            {loading && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <div style={{
                  width: 24, height: 24, borderRadius: 8, flexShrink: 0,
                  background: 'linear-gradient(135deg, #2222FF, #7C3CFF)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: 'white',
                }}>
                  <IconSparkle />
                </div>
                <div style={{
                  padding: '12px 14px', borderRadius: '16px 16px 16px 4px',
                  background: '#F4F6FA', border: '1px solid #E3E9F3',
                  display: 'flex', gap: 5, alignItems: 'center',
                }}>
                  {[0, 1, 2].map(d => (
                    <div key={d} style={{
                      width: 7, height: 7, borderRadius: '50%',
                      background: '#2222FF',
                      animation: 'pulse-dot 1.2s ease-in-out infinite',
                      animationDelay: `${d * 0.2}s`,
                    }} />
                  ))}
                </div>
              </div>
            )}

            {/* Erro */}
            {erro && (
              <div style={{
                padding: '10px 13px', borderRadius: 10,
                background: '#FEF2F2', border: '1px solid #FCA5A5',
                fontSize: 12, color: '#DC2626',
              }}>
                ⚠️ {erro}
              </div>
            )}

            <div ref={endRef} />
          </div>

          {/* Input */}
          <div style={{
            padding: '10px 12px 14px',
            borderTop: '1px solid #E3E9F3',
          }}>
            <div style={{
              display: 'flex', gap: 8, alignItems: 'flex-end',
              background: '#F4F6FA', borderRadius: 12,
              border: '1.5px solid #E8E9F2',
              padding: '8px 8px 8px 12px',
              transition: 'border-color 0.12s',
            }}
              onFocusCapture={e => e.currentTarget.style.borderColor = '#2222FF'}
              onBlurCapture={e => e.currentTarget.style.borderColor = '#E8E9F2'}
            >
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={e => {
                  setInput(e.target.value)
                  // Auto-resize
                  e.target.style.height = 'auto'
                  e.target.style.height = Math.min(e.target.scrollHeight, 100) + 'px'
                }}
                onKeyDown={handleKeyDown}
                placeholder="Pergunte sobre a história da empresa…"
                disabled={loading}
                style={{
                  flex: 1, background: 'transparent', border: 'none', outline: 'none',
                  fontSize: 13, color: '#11121A', resize: 'none',
                  fontFamily: 'Inter, sans-serif', lineHeight: 1.5,
                  maxHeight: 100, overflowY: 'auto',
                }}
              />
              <button
                onClick={() => enviar()}
                disabled={!input.trim() || loading}
                style={{
                  width: 34, height: 34, borderRadius: 9,
                  background: input.trim() && !loading
                    ? 'linear-gradient(135deg, #2222FF, #6366F1)'
                    : '#E8E9F2',
                  border: 'none', cursor: input.trim() && !loading ? 'pointer' : 'default',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: input.trim() && !loading ? 'white' : '#94A3B8',
                  flexShrink: 0, transition: 'all 0.15s',
                  transform: 'translateY(1px)',
                }}
              >
                <IconSend />
              </button>
            </div>
            <div style={{ fontSize: 10, color: '#CBD5E1', marginTop: 6, textAlign: 'center' }}>
              Enter para enviar · Shift+Enter para nova linha · Llama 3.3 70B via Groq
            </div>
          </div>
        </div>
      )}
    </>
  )
}
