/**
 * NotificacoesPanel.jsx — Painel de notificações persistentes com badge no Topbar.
 * Lê da tabela `notificacoes` em tempo real via Supabase Realtime.
 */
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { IconBell, IconX, IconMarketing, IconCRM } from './Icons.jsx'
import { IcClipboard, IcAlarm, IcPhone, IcComment, IcCheckCircle } from './ui/UiIcons.jsx'

function fmtRel(iso) {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const min = Math.floor(diff / 60_000)
  if (min < 1)  return 'agora'
  if (min < 60) return `${min}m`
  const h = Math.floor(min / 60)
  if (h < 24)   return `${h}h`
  return `${Math.floor(h / 24)}d`
}

const TIPO_ICON = {
  tarefa_atribuida:  { Icon: IcClipboard,   color: '#7C3CFF' },
  tarefa_vencendo:   { Icon: IcAlarm,       color: '#FF4D6D' },
  followup_vencendo: { Icon: IcPhone,       color: '#FFD000' },
  lead_transferido:  { Icon: IconCRM,       color: '#2222FF' },
  mencao:            { Icon: IcComment,     color: '#14B8A6' },
  deal_fechado:      { Icon: IcCheckCircle, color: '#19C37D' },
  deal_perdido:      { Icon: IconX,         color: '#FF4D6D' },
  aprovacao_conteudo:{ Icon: IconMarketing, color: '#7C3CFF' },
  default:           { Icon: IconBell,      color: '#94A3B8' },
}

export default function NotificacoesPanel() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const panelRef = useRef(null)

  const [open, setOpen] = useState(false)
  const [notifs, setNotifs] = useState([])
  const [loading, setLoading] = useState(true)

  const naoLidas = notifs.filter(n => !n.lida).length

  // Carrega notificações
  async function load() {
    if (!user?.id) return
    setLoading(true)
    const { data } = await supabase
      .from('notificacoes')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(40)
    setNotifs(data ?? [])
    setLoading(false)
  }

  useEffect(() => { load() }, [user?.id])

  // Realtime — ouve novas notificações do usuário atual
  useEffect(() => {
    if (!user?.id) return
    const channel = supabase
      .channel(`notifs:${user.id}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notificacoes',
        filter: `user_id=eq.${user.id}`,
      }, payload => {
        setNotifs(prev => [payload.new, ...prev])
      })
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [user?.id])

  // Fecha ao clicar fora
  useEffect(() => {
    if (!open) return
    function handleClick(e) {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false)
    }
    window.addEventListener('mousedown', handleClick)
    return () => window.removeEventListener('mousedown', handleClick)
  }, [open])

  async function marcarTodasLidas() {
    if (!user?.id) return
    await supabase.from('notificacoes').update({ lida: true })
      .eq('user_id', user.id).eq('lida', false)
    setNotifs(prev => prev.map(n => ({ ...n, lida: true })))
  }

  async function handleClick(notif) {
    // Marca como lida
    if (!notif.lida) {
      await supabase.from('notificacoes').update({ lida: true }).eq('id', notif.id)
      setNotifs(prev => prev.map(n => n.id === notif.id ? { ...n, lida: true } : n))
    }
    // Navega
    if (notif.link) { navigate(notif.link); setOpen(false) }
  }

  const info = (tipo) => TIPO_ICON[tipo] ?? TIPO_ICON.default

  return (
    <div ref={panelRef} style={{ position: 'relative' }}>
      {/* Botão sino */}
      <button
        onClick={() => setOpen(v => !v)}
        aria-label="Notificações"
        style={{
          position: 'relative',
          minWidth: 44, minHeight: 44, borderRadius: '50%',
          border: `1px solid ${open ? '#2222FF' : '#E8E9F2'}`,
          backgroundColor: open ? '#EFF6FF' : '#FFFFFF',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'pointer', transition: 'all 0.12s',
          color: open ? '#2222FF' : '#94A3B8',
        }}
      >
        <IconBell width={15} height={15} />
        {naoLidas > 0 && (
          <span style={{
            position: 'absolute', top: 6, right: 6,
            minWidth: 16, height: 16, borderRadius: 100,
            background: '#FF4D6D', color: '#fff',
            fontSize: 10, fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: '0 4px', border: '2px solid #fff',
          }}>
            {naoLidas > 99 ? '99+' : naoLidas}
          </span>
        )}
      </button>

      {/* Painel dropdown */}
      {open && (
        <div style={{
          position: 'absolute', top: 52, right: 0, zIndex: 300,
          width: 'min(360px, calc(100vw - 24px))', maxHeight: '80vh',
          background: '#F4F6FA', backdropFilter: 'blur(38px) saturate(2)', WebkitBackdropFilter: 'blur(38px) saturate(2)', border: '1px solid #E3E9F3',
          borderRadius: 16, boxShadow: '0 8px 32px rgba(15,23,42,0.12)',
          overflow: 'hidden', display: 'flex', flexDirection: 'column',
          fontFamily: 'Inter, sans-serif',
        }}>
          {/* Header */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '14px 16px 10px', borderBottom: '1px solid #F1F5F9',
          }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#11121A' }}>
              Notificações
              {naoLidas > 0 && (
                <span style={{
                  marginLeft: 8, fontSize: 11, fontWeight: 700,
                  background: '#EFF6FF', color: '#2222FF',
                  borderRadius: 100, padding: '1px 7px',
                }}>{naoLidas} novas</span>
              )}
            </div>
            {naoLidas > 0 && (
              <button
                onClick={marcarTodasLidas}
                style={{ fontSize: 11, color: '#2222FF', cursor: 'pointer', border: 'none', background: 'none', padding: 0 }}
              >
                Marcar todas como lidas
              </button>
            )}
          </div>

          {/* Lista */}
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {loading ? (
              <div style={{ padding: '24px 16px', textAlign: 'center', color: '#94A3B8', fontSize: 13 }}>
                Carregando…
              </div>
            ) : notifs.length === 0 ? (
              <div style={{ padding: '40px 16px', textAlign: 'center' }}>
                <div style={{ marginBottom: 8, color: '#CBD5E1', display: 'flex', justifyContent: 'center' }}><IconBell width={30} height={30} /></div>
                <div style={{ color: '#94A3B8', fontSize: 13 }}>Sem notificações por enquanto.</div>
              </div>
            ) : (
              notifs.map(n => {
                const { Icon, color } = info(n.tipo)
                return (
                  <button
                    key={n.id}
                    onClick={() => handleClick(n)}
                    style={{
                      width: '100%', display: 'flex', gap: 12, padding: '10px 16px',
                      textAlign: 'left', cursor: 'pointer', border: 'none',
                      background: n.lida ? 'transparent' : '#F0F7FF',
                      borderBottom: '1px solid #F1F5F9',
                      transition: 'background 0.12s',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = '#F6F7FB' }}
                    onMouseLeave={e => { e.currentTarget.style.background = n.lida ? 'transparent' : '#F0F7FF' }}
                  >
                    <div style={{
                      width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                      background: `${color}18`, color,
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}><Icon width={16} height={16} /></div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: 12, fontWeight: n.lida ? 500 : 700,
                        color: '#11121A', marginBottom: 2,
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                      }}>{n.titulo}</div>
                      {n.descricao && (
                        <div style={{
                          fontSize: 11, color: '#72758A',
                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>{n.descricao}</div>
                      )}
                      <div style={{ fontSize: 10, color: '#94A3B8', marginTop: 2 }}>
                        {fmtRel(n.created_at)}
                      </div>
                    </div>
                    {!n.lida && (
                      <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#2222FF', marginTop: 6, flexShrink: 0 }} />
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
