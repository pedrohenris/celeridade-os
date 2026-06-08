import { NavLink, useNavigate } from 'react-router-dom'
import {
  IconDashboard,
  IconCRM,
  IconProjects,
  IconOnboarding,
  IconFinance,
  IconMarketing,
  IconProspect,
  IconContexto,
  IconBoard,
  IconTarefas,
  IconLogout,
  IconRanking,
  IconMetas,
} from './Icons.jsx'
import { useAuth } from '../hooks/useAuth.jsx'
import { MENU_PERMISSIONS } from './RoleRoute.jsx'

// Logos Celeridade
const LOGO_CELERIDADE_TEXTO = 'https://magenta-panther-881806.hostingersite.com/hcgi/platform/api/files/pbc_1380797434/6tfyuqbiia81hob/logotipo_celeridade_jhek0afvbq.png'
const LOGO_AISTART = 'https://magenta-panther-881806.hostingersite.com/hcgi/platform/api/files/pbc_1380797434/zif407h0oz4u0tc/logo_i6vv2me98n.png'

const ROLE_BADGE = {
  admin:               { label: 'Admin',    bg: '#EFF6FF', color: '#2222FF' },
  socio:               { label: 'Sócio',   bg: '#F5F3FF', color: '#7C3CFF' },
  diretora_comercial:  { label: 'Diretora', bg: '#FFF7ED', color: '#EA580C' },
  vendedor:            { label: 'Vendedor', bg: '#F0FDFA', color: '#14B8A6' },
  social_media:        { label: 'Mídias Sociais', bg: '#FDF2F8', color: '#DB2777' },
}

function IconSettings({ width = 16, height = 16 }) {
  return (
    <svg width={width} height={height} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
    </svg>
  )
}

// Nav items com agrupamento semântico
const ALL_NAV = [
  { to: '/dashboard',         label: 'Dashboard',    icon: IconDashboard,  group: 'principal' },
  { to: '/tarefas',           label: 'Tarefas',      icon: IconTarefas,    group: 'principal' },
  { to: '/metas',             label: 'Metas & KPIs', icon: IconMetas,      group: 'principal' },
  { to: '/crm',               label: 'CRM / Vendas', icon: IconCRM,        group: 'clientes'  },
  { to: '/prospeccao',        label: 'Prospecção',   icon: IconProspect,   group: 'clientes'  },
  { to: '/onboarding',        label: 'Onboarding',   icon: IconOnboarding, group: 'clientes'  },
  { to: '/projetos',          label: 'Projetos',     icon: IconProjects,   group: 'operacoes' },
  { to: '/financeiro',        label: 'Financeiro',   icon: IconFinance,    group: 'operacoes' },
  { to: '/celeridade-marketing', label: 'Celeridade Marketing', icon: IconMarketing, group: 'conteudo', newTab: true },
  { to: '/celeridade-boards', label: 'Boards',       icon: IconBoard,      group: 'conteudo'  },
  { to: '/memoria',           label: 'Memória',      icon: IconContexto,   group: 'empresa'   },
  { to: '/ranking',           label: 'Ranking',      icon: IconRanking,    group: 'clientes'  },
  { to: '/config/usuarios',   label: 'Usuários',     icon: IconSettings,   group: 'admin'     },
  { to: '/admin/empresas',    label: 'Empresas',     icon: IconSettings,   group: 'admin', superOnly: true },
]

const GROUP_LABELS = {
  principal: 'Principal',
  clientes:  'Clientes',
  operacoes: 'Operações',
  conteudo:  'Marketing',
  empresa:   'Empresa',
  admin:     'Administração',
}

export default function Sidebar({ isMobile = false, mobileOpen = false, onClose }) {
  const { user, profile, role, signOut, isSuperAdmin } = useAuth()
  const navigate = useNavigate()

  const allowed   = MENU_PERMISSIONS[role ?? 'vendedor'] ?? []
  const nav       = ALL_NAV.filter(item => item.superOnly ? isSuperAdmin : allowed.includes(item.to))
  const roleBadge = ROLE_BADGE[role] ?? ROLE_BADGE.vendedor

  // Agrupar itens de nav por group, mantendo apenas grupos com ≥1 item visível
  const navGroups = Object.entries(GROUP_LABELS).reduce((acc, [groupKey, groupLabel]) => {
    const items = nav.filter(item => item.group === groupKey)
    if (items.length > 0) acc.push({ key: groupKey, label: groupLabel, items })
    return acc
  }, [])

  const initials = profile?.nome
    ? profile.nome.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase()
    : (user?.email ?? 'U').split('@')[0].slice(0, 2).toUpperCase()

  // Estilo do container — coluna fixa no desktop, drawer deslizante no mobile
  const asideStyle = isMobile
    ? {
        width: 270, minWidth: 270, height: '100vh',
        position: 'fixed', top: 0, left: 0, zIndex: 200,
        display: 'flex', flexDirection: 'column',
        backgroundColor: '#FFFFFF', borderRight: '1px solid #E8E9F2',
        fontFamily: 'Inter, sans-serif',
        transform: mobileOpen ? 'translateX(0)' : 'translateX(-100%)',
        transition: 'transform 0.25s ease', boxShadow: mobileOpen ? '4px 0 24px rgba(15,23,42,0.18)' : 'none',
      }
    : {
        width: 250, minWidth: 250, height: '100vh', position: 'sticky', top: 0,
        display: 'flex', flexDirection: 'column',
        backgroundColor: '#FFFFFF', borderRight: '1px solid #E8E9F2',
        fontFamily: 'Inter, sans-serif',
      }

  return (
    <>
      {/* Backdrop — só no mobile com drawer aberto */}
      {isMobile && mobileOpen && (
        <div
          onClick={onClose}
          style={{ position: 'fixed', inset: 0, zIndex: 199, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(2px)' }}
        />
      )}

    <aside style={asideStyle}>

      {/* Logo */}
      <div style={{ padding: '18px 20px 14px', borderBottom: '1px solid #F1F5F9', position: 'relative' }}>
        {/* Botão fechar — só no mobile */}
        {isMobile && (
          <button
            onClick={onClose}
            aria-label="Fechar menu"
            style={{
              position: 'absolute', top: 14, right: 14,
              width: 32, height: 32, borderRadius: 8, border: '1px solid #E8E9F2',
              background: '#fff', cursor: 'pointer', color: '#72758A',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, lineHeight: 1,
            }}
          >×</button>
        )}
        <img
          src={LOGO_CELERIDADE_TEXTO}
          alt="Celeridade OS"
          style={{ height: 30, width: 'auto', objectFit: 'contain', objectPosition: 'left' }}
          onError={e => {
            e.target.style.display = 'none'
            e.target.nextSibling.style.display = 'flex'
          }}
        />
        <div style={{ display: 'none', alignItems: 'center', gap: 8 }}>
          <div style={{ width: 28, height: 28, borderRadius: 8, background: 'linear-gradient(135deg,#2222FF,#7C3CFF)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span style={{ color: 'white', fontWeight: 800, fontSize: 13 }}>C</span>
          </div>
          <span style={{ fontWeight: 700, fontSize: 15, color: '#11121A' }}>Celeridade OS</span>
        </div>
        <div style={{ marginTop: 3, fontSize: 10, color: '#94A3B8', fontWeight: 500, letterSpacing: '0.04em' }}>
          Executive OS by AI Start
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '8px 8px', overflowY: 'auto' }}>
        {navGroups.map(({ key, label: groupLabel, items }, gi) => (
          <div key={key} style={{ marginTop: gi > 0 ? 4 : 0 }}>
            {/* Separador + label de grupo */}
            {gi > 0 && (
              <div style={{ height: 1, backgroundColor: '#F1F5F9', margin: '4px 12px 2px' }} />
            )}
            <div style={{
              fontSize: 10, fontWeight: 600, color: '#CBD5E1',
              letterSpacing: '0.08em', textTransform: 'uppercase',
              padding: '6px 12px 4px',
            }}>
              {groupLabel}
            </div>

            {items.map(({ to, label, icon: Icon, newTab }) => (
              newTab ? (
                // Item que abre em NOVA ABA (ex: Celeridade Marketing standalone)
                <a
                  key={to}
                  href={to}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => { if (isMobile) onClose?.() }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 9,
                    padding: '8px 12px', borderRadius: 8, marginBottom: 1,
                    fontSize: 13, fontWeight: 500, color: '#72758A',
                    backgroundColor: 'transparent', borderLeft: '3px solid transparent',
                    textDecoration: 'none', transition: 'all 0.12s ease',
                  }}
                  onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#FDF2F8'; e.currentTarget.style.color = '#DB2777' }}
                  onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#72758A' }}
                >
                  <span style={{ color: '#DB2777', display: 'flex', flexShrink: 0 }}>
                    <Icon width={16} height={16} />
                  </span>
                  <span style={{ flex: 1 }}>{label}</span>
                  <span style={{ fontSize: 11, color: '#CBD5E1' }}>↗</span>
                </a>
              ) : (
              <NavLink
                key={to}
                to={to}
                onClick={() => { if (isMobile) onClose?.() }}
                style={({ isActive }) => ({
                  display: 'flex', alignItems: 'center', gap: 9,
                  padding: '8px 12px', borderRadius: 8, marginBottom: 1,
                  fontSize: 13, fontWeight: isActive ? 600 : 500,
                  color: isActive ? '#2222FF' : '#72758A',
                  backgroundColor: isActive ? '#EFF6FF' : 'transparent',
                  borderLeft: isActive ? '3px solid #2222FF' : '3px solid transparent',
                  textDecoration: 'none', transition: 'all 0.12s ease',
                })}
                onMouseEnter={e => {
                  const active = e.currentTarget.getAttribute('aria-current') === 'page'
                  if (!active) {
                    e.currentTarget.style.backgroundColor = '#F6F7FB'
                    e.currentTarget.style.color = '#11121A'
                  }
                }}
                onMouseLeave={e => {
                  const active = e.currentTarget.getAttribute('aria-current') === 'page'
                  if (!active) {
                    e.currentTarget.style.backgroundColor = 'transparent'
                    e.currentTarget.style.color = '#72758A'
                  }
                }}
              >
                {({ isActive }) => (
                  <>
                    <span style={{ color: isActive ? '#2222FF' : '#94A3B8', display: 'flex', flexShrink: 0 }}>
                      <Icon width={16} height={16} />
                    </span>
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
              )
            ))}
          </div>
        ))}
      </nav>

      {/* Footer — perfil + logout inline */}
      <div style={{ borderTop: '1px solid #F1F5F9', padding: '8px 8px 6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>

          {/* Botão de perfil */}
          <button
            onClick={() => navigate('/perfil')}
            style={{
              flex: 1, display: 'flex', alignItems: 'center', gap: 9,
              padding: '7px 10px', borderRadius: 8, border: 'none',
              background: 'transparent', cursor: 'pointer', textAlign: 'left',
              transition: 'background 0.12s', minWidth: 0,
            }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F6F7FB'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.nome} style={{
                width: 30, height: 30, borderRadius: '50%', objectFit: 'cover',
                border: '2px solid #E8E9F2', flexShrink: 0,
              }} />
            ) : (
              <div style={{
                width: 30, height: 30, borderRadius: '50%', flexShrink: 0,
                background: 'linear-gradient(135deg, #2222FF, #7C3CFF)',
                color: 'white', display: 'flex', alignItems: 'center',
                justifyContent: 'center', fontSize: 12, fontWeight: 700,
              }}>
                {initials}
              </div>
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: '#11121A', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {profile?.nome ?? user?.email ?? 'Usuário'}
              </div>
              <div style={{
                display: 'inline-block', marginTop: 1,
                fontSize: 9, fontWeight: 600, padding: '1px 6px', borderRadius: 100,
                backgroundColor: roleBadge.bg, color: roleBadge.color,
              }}>
                {roleBadge.label}
              </div>
            </div>
          </button>

          {/* Sair — ícone compacto */}
          <button
            onClick={() => signOut()}
            title="Sair"
            aria-label="Sair"
            style={{
              minWidth: 36, minHeight: 36, borderRadius: 8, border: '1px solid #E8E9F2',
              background: 'transparent', cursor: 'pointer', color: '#94A3B8',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0, transition: 'all 0.12s',
            }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#FEF2F2'; e.currentTarget.style.color = '#FF4D6D'; e.currentTarget.style.borderColor = '#FCA5A5' }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = '#94A3B8'; e.currentTarget.style.borderColor = '#E8E9F2' }}
          >
            <IconLogout width={14} height={14} />
          </button>
        </div>

        {/* Powered by AI Start */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          gap: 5, padding: '8px 12px 2px', marginTop: 4,
          borderTop: '1px solid #F1F5F9',
        }}>
          <span style={{ fontSize: 9, color: '#CBD5E1', fontWeight: 500, letterSpacing: '0.05em', textTransform: 'uppercase' }}>powered by</span>
          <img
            src={LOGO_AISTART}
            alt="AI Start"
            style={{ height: 12, width: 'auto', opacity: 0.4, objectFit: 'contain' }}
            onError={e => { e.target.replaceWith(Object.assign(document.createElement('span'), { textContent: 'AI Start', style: 'font-size:9px;color:#CBD5E1;font-weight:600' })) }}
          />
        </div>
      </div>
    </aside>
    </>
  )
}
