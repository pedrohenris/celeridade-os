import { useLocation } from 'react-router-dom'
import { IconSearch, IconBell } from './Icons.jsx'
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
  const { user, profile, role } = useAuth()

  const title     = titleMap[location.pathname] ?? 'Celeridade OS'
  const roleStyle = ROLE_STYLE[role] ?? null

  const initials = profile?.nome
    ? profile.nome.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase()
    : (user?.email ?? 'U').split('@')[0].slice(0, 2).toUpperCase()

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

      {/* Busca */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 8,
        backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0',
        borderRadius: 8, padding: '7px 14px', width: 240,
      }}>
        <IconSearch width={14} height={14} style={{ color: '#94A3B8', flexShrink: 0 }} />
        <input
          placeholder="Buscar no sistema…"
          style={{
            background: 'transparent', border: 'none', outline: 'none',
            fontSize: 13, color: '#0F172A', width: '100%',
            fontFamily: 'Inter, sans-serif',
          }}
        />
      </div>

      {/* Notificações */}
      <button style={{
        position: 'relative', width: 36, height: 36, borderRadius: '50%',
        border: '1px solid #E2E8F0', backgroundColor: '#FFFFFF',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        cursor: 'pointer', transition: 'background 0.12s',
        color: '#64748B',
      }}
        onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F8FAFC'}
        onMouseLeave={e => e.currentTarget.style.backgroundColor = '#FFFFFF'}
      >
        <IconBell width={15} height={15} />
        <span style={{
          position: 'absolute', top: -2, right: -2,
          width: 16, height: 16, borderRadius: '50%',
          backgroundColor: '#E2445C', color: 'white',
          fontSize: 9, fontWeight: 700,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          border: '2px solid white',
        }}>3</span>
      </button>

      {/* Avatar */}
      {profile?.avatar_url ? (
        <img src={profile.avatar_url} alt={profile.nome} style={{
          width: 34, height: 34, borderRadius: '50%', objectFit: 'cover',
          border: '2px solid #E2E8F0', cursor: 'pointer',
        }} />
      ) : (
        <div style={{
          width: 34, height: 34, borderRadius: '50%',
          background: 'linear-gradient(135deg, #3B82F6, #7C3AED)',
          color: 'white', display: 'flex', alignItems: 'center',
          justifyContent: 'center', fontSize: 12, fontWeight: 700,
          cursor: 'pointer', flexShrink: 0,
        }}>
          {initials}
        </div>
      )}
    </header>
  )
}
