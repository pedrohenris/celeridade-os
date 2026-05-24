import { useLocation } from 'react-router-dom'
import { IconBell } from './Icons.jsx'
import { useAuth } from '../hooks/useAuth.jsx'

const titleMap = {
  '/dashboard':       'Dashboard',
  '/crm':             'CRM / Vendas',
  '/projetos':        'Projetos',
  '/onboarding':      'Onboarding',
  '/financeiro':      'Financeiro',
  '/marketing':       'Marketing / Conteúdo',
  '/prospeccao':      'Prospecção',
  '/perfil':          'Meu Perfil',
  '/config/usuarios': 'Gerenciar Usuários',
  '/memoria':         'Memória',
  '/contexto':        'Contexto da Empresa',
}

const ROLE_STYLE = {
  admin:    { label: 'Admin',    bg: '#EFF6FF', color: '#3B82F6' },
  socio:    { label: 'Sócio',   bg: '#F5F3FF', color: '#7C3AED' },
  vendedor: { label: 'Vendedor', bg: '#F0FDFA', color: '#14B8A6' },
}

export default function Topbar() {
  const location = useLocation()
  const { profile, role } = useAuth()

  const title     = titleMap[location.pathname] ?? 'Celeridade OS'
  const roleStyle = ROLE_STYLE[role] ?? null

  return (
    <header style={{
      height: 56,
      backgroundColor: '#FFFFFF',
      borderBottom: '1px solid #E2E8F0',
      display: 'flex',
      alignItems: 'center',
      padding: '0 24px',
      gap: 16,
      position: 'sticky',
      top: 0,
      zIndex: 10,
      fontFamily: 'Inter, sans-serif',
    }}>
      {/* Título + badge de role */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <h1 style={{ fontSize: 16, fontWeight: 700, color: '#0F172A', margin: 0, whiteSpace: 'nowrap' }}>
          {title}
        </h1>
        {roleStyle && (
          <span style={{
            fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 100,
            backgroundColor: roleStyle.bg, color: roleStyle.color,
            letterSpacing: '0.04em', textTransform: 'uppercase',
          }}>
            {roleStyle.label}
          </span>
        )}
      </div>

      <div style={{ flex: 1 }} />

      {/* Busca — visual placeholder (funcionalidade por módulo) */}
      <div
        title="Use a busca dentro de cada módulo"
        style={{
          display: 'flex', alignItems: 'center', gap: 8,
          backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0',
          borderRadius: 8, padding: '7px 14px', width: 220,
          opacity: 0.65, cursor: 'default', userSelect: 'none',
        }}
      >
        <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
          <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <span style={{ fontSize: 13, color: '#94A3B8', fontFamily: 'Inter, sans-serif' }}>
          Buscar…
        </span>
        <span style={{
          marginLeft: 'auto', fontSize: 10, color: '#CBD5E1',
          border: '1px solid #E2E8F0', borderRadius: 4,
          padding: '1px 5px', fontWeight: 500,
        }}>⌘K</span>
      </div>

      {/* Notificações — sem badge até termos sistema real */}
      <button
        aria-label="Notificações"
        title="Notificações (em breve)"
        style={{
          minWidth: 44, minHeight: 44, borderRadius: '50%',
          border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          cursor: 'default', transition: 'background 0.12s',
          color: '#CBD5E1', opacity: 0.6,
        }}
      >
        <IconBell width={15} height={15} />
      </button>
    </header>
  )
}
