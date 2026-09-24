import { useState } from 'react'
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
  IconTarefas,
  IconLogout,
  IconRanking,
  IconMetas, IconNotas,
  IconEmpresas, IconUsuarios, IconIntegracoes, IconCanais } from './Icons.jsx'
import { useAuth } from '../hooks/useAuth.jsx'
import TrocarEmpresa from './TrocarEmpresa.jsx'
import { rotasPermitidas } from './RoleRoute.jsx'

// Logos Celeridade
// Servidas pelo próprio app (public/) — antes vinham de um host externo que caiu (503).
// Marca Celeridade OS. A arte é COLORIDA (gradiente roxo/azul), então precisa
// de chip branco atrás para não sumir no azul da sidebar. Não existe ícone
// quadrado da Celeridade: o menu recolhido usa o <MarcaC /> daqui de baixo.
const LOGO_CELERIDADE_OS = '/celeridade-logo.png'
const LOGO_AISTART = '/aistart.png'

const ROLE_BADGE = {
  admin:               { label: 'Admin',    bg: '#EFF6FF', color: '#2222FF' },
  socio:               { label: 'Sócio',   bg: '#F5F3FF', color: '#7C3CFF' },
  diretora_comercial:  { label: 'Diretora', bg: '#FFF7ED', color: '#EA580C' },
  vendedor:            { label: 'Vendedor', bg: '#F0FDFA', color: '#14B8A6' },
  social_media:        { label: 'Mídias Sociais', bg: '#FDF2F8', color: '#DB2777' },
  rh:                  { label: 'RH', bg: '#ECFDF5', color: '#059669' },
}

function IconWhatsApp({ width = 16, height = 16 }) {
  return (
    <svg width={width} height={height} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
      <path d="M12 0C5.373 0 0 5.373 0 12c0 2.123.549 4.118 1.51 5.853L.057 23.37a.75.75 0 00.927.928l5.517-1.454A11.95 11.95 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.75a9.727 9.727 0 01-4.963-1.362l-.353-.21-3.676.968.984-3.595-.23-.37A9.72 9.72 0 012.25 12C2.25 6.614 6.614 2.25 12 2.25S21.75 6.614 21.75 12 17.386 21.75 12 21.75z"/>
    </svg>
  )
}


function IconRH({ width = 16, height = 16 }) {
  return (
    <svg width={width} height={height} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  )
}

function IconCalendar({ width = 16, height = 16 }) {
  return (
    <svg width={width} height={height} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}

// Nav items com agrupamento semântico
const ALL_NAV = [
  { to: '/dashboard',         label: 'Dashboard',    icon: IconDashboard,  group: 'principal' },
  { to: '/tarefas',           label: 'Tarefas',      icon: IconTarefas,    group: 'principal' },
  { to: '/calendario',        label: 'Calendário',   icon: IconCalendar,   group: 'principal' },
  { to: '/metas',             label: 'Metas & KPIs', icon: IconMetas,      group: 'principal' },
  { to: '/crm',               label: 'CRM / Vendas', icon: IconCRM,        group: 'clientes'  },
  { to: '/whatsapp',          label: 'WhatsApp',     icon: IconWhatsApp,   group: 'clientes'  },
  { to: '/prospeccao',        label: 'Prospecção',   icon: IconProspect,   group: 'clientes'  },
  { to: '/canais',            label: 'Canais',       icon: IconCanais,     group: 'clientes', title: 'Canais de aquisição' },
  { to: '/onboarding',        label: 'Onboarding',   icon: IconOnboarding, group: 'clientes'  },
  { to: '/projetos',          label: 'Projetos',     icon: IconProjects,   group: 'operacoes' },
  { to: '/servicos',          label: 'Serviços',     icon: IconOnboarding, group: 'operacoes' },
  { to: '/financeiro',        label: 'Financeiro',   icon: IconFinance,    group: 'operacoes' },
  { to: '/rh',                label: 'RH / Pessoas', icon: IconRH,         group: 'operacoes' },
  { to: '/notas',             label: 'Notas',        icon: IconNotas,      group: 'operacoes' },
  { to: '/marketing',         label: 'Marketing',    icon: IconMarketing, group: 'conteudo' },
  { to: '/memoria',           label: 'Memória',      icon: IconContexto,   group: 'operacoes' },
  
  { to: '/ranking',           label: 'Ranking',      icon: IconRanking,    group: 'clientes'  },
  
  { to: '/perfil',            label: 'Integrações',  icon: IconIntegracoes, group: 'config'   },
  { to: '/config/usuarios',   label: 'Usuários',     icon: IconUsuarios,    group: 'config'   },
  { to: '/admin/empresas',    label: 'Empresas',     icon: IconEmpresas,    group: 'config', superOnly: true },
]

const GROUP_LABELS = {
  principal: 'Principal',
  clientes:  'Clientes',
  operacoes: 'Operações',
  conteudo:  'Marketing',
  config:    'Configurações',
}

export default function Sidebar({ isMobile = false, mobileOpen = false, onClose }) {
  const { user, profile, role, plano, signOut, isSuperAdmin } = useAuth()
  const navigate = useNavigate()

  // Retrair (só desktop) — mostra apenas ícones. Persiste a escolha.
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('sb_collapsed') === '1' } catch { return false } })
  const col = !isMobile && collapsed
  const toggleCollapsed = () => setCollapsed((v) => { const n = !v; try { localStorage.setItem('sb_collapsed', n ? '1' : '0') } catch { /* noop */ } return n })

  const allowed   = rotasPermitidas(role ?? 'vendedor', plano)
  const nav       = ALL_NAV.filter(item => item.superOnly ? isSuperAdmin : allowed.includes(item.to))
  const roleBadge = ROLE_BADGE[role] ?? ROLE_BADGE.vendedor

  const navGroups = Object.entries(GROUP_LABELS).reduce((acc, [groupKey, groupLabel]) => {
    const items = nav.filter(item => item.group === groupKey)
    if (items.length > 0) acc.push({ key: groupKey, label: groupLabel, items })
    return acc
  }, [])

  const initials = profile?.nome
    ? profile.nome.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase()
    : (user?.email ?? 'U').split('@')[0].slice(0, 2).toUpperCase()

  const width = col ? 68 : (isMobile ? 270 : 250)
  // Pílula flutuante — azul-bebê escuro, cantos arredondados, descolada das bordas
  const pilula = {
    background: 'var(--sb-bg)',
    borderRadius: 26,
    boxShadow: '0 18px 44px rgba(40,80,130,0.28)',
  }
  const asideStyle = isMobile
    ? {
        width: 270, minWidth: 270, height: 'calc(100vh - 16px)',
        position: 'fixed', top: 8, left: 8, zIndex: 200,
        display: 'flex', flexDirection: 'column',
        ...pilula,
        fontFamily: 'Poppins, Outfit, sans-serif',
        transform: mobileOpen ? 'translateX(0)' : 'translateX(calc(-100% - 16px))',
        transition: 'transform 0.25s ease',
      }
    : {
        width, minWidth: width, height: 'calc(100vh - 24px)',
        position: 'sticky', top: 12, margin: '12px 0 12px 12px',
        display: 'flex', flexDirection: 'column',
        ...pilula,
        fontFamily: 'Poppins, Outfit, sans-serif', transition: 'width 0.2s ease, min-width 0.2s ease',
      }

  const MarcaC = () => (
    <div style={{ width: 30, height: 30, borderRadius: 9, background: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ color: '#2222FF', fontWeight: 800, fontSize: 14 }}>C</span>
    </div>
  )

  return (
    <>
      {isMobile && mobileOpen && (
        <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 199, background: 'rgba(15,23,42,0.45)', backdropFilter: 'blur(2px)' }} />
      )}

    <aside style={asideStyle}>

      {/* Botão de recolher/expandir — só desktop, flutua na borda direita */}
      {!isMobile && (
        <button
          onClick={toggleCollapsed}
          title={col ? 'Expandir menu' : 'Recolher menu'}
          aria-label={col ? 'Expandir menu' : 'Recolher menu'}
          style={{
            position: 'absolute', top: 66, right: -13, zIndex: 210,
            width: 26, height: 26, borderRadius: '50%', border: '1px solid #E3E9F3',
            background: '#FFFFFF', color: '#4E8CBE', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 2px 8px rgba(15,23,42,0.12)', transition: 'color .12s',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#2222FF')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#4E8CBE')}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ transform: col ? 'rotate(180deg)' : 'none' }}>
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </button>
      )}

      {/* Logo */}
      <div style={{ padding: col ? '18px 0 14px' : '18px 20px 14px', borderBottom: '1px solid #E3E9F3', position: 'relative', display: 'flex', flexDirection: 'column', alignItems: col ? 'center' : 'flex-start' }}>
        {isMobile && (
          <button onClick={onClose} aria-label="Fechar menu" style={{ position: 'absolute', top: 14, right: 14, width: 32, height: 32, borderRadius: 8, border: 'none', background: '#F4F6FA', cursor: 'pointer', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, lineHeight: 1 }}>×</button>
        )}
        {/* Marca Celeridade OS. A logo é colorida, então vai dentro de um chip
            branco — é o mesmo motivo pelo qual o chip existia antes do cwide. */}
        {col ? (
          <MarcaC />
        ) : (
          <>
            <div style={{ background: '#FFFFFF', borderRadius: 9, padding: '7px 12px', display: 'inline-flex' }}>
              <img
                src={LOGO_CELERIDADE_OS}
                alt="Celeridade OS"
                style={{ height: 22, width: 'auto', objectFit: 'contain', objectPosition: 'left', display: 'block' }}
                onError={(e) => { e.target.parentNode.style.display = 'none'; e.target.parentNode.nextSibling.style.display = 'flex' }}
              />
            </div>
            <div style={{ display: 'none', alignItems: 'center', gap: 8 }}>
              <MarcaC />
              <span style={{ fontWeight: 700, fontSize: 15, color: '#FFFFFF' }}>Celeridade OS</span>
            </div>
            <div style={{ marginTop: 6, fontSize: 10, color: 'rgba(255,255,255,0.65)', fontWeight: 500, letterSpacing: '0.04em' }}>
              Executive OS by AI Start
            </div>
          </>
        )}
        {/* Fallback do modo recolhido (só aparece se a imagem falhar) */}
        {col && <div style={{ display: 'none' }}><MarcaC /></div>}
      </div>

      {/* Empresa ativa — sempre à vista. Operar no tenant errado sem perceber
          é o pior erro possível aqui, então o contexto fica fixo na tela.
          Não é mais exclusivo do super admin: quem recebeu acesso a mais de
          uma empresa também troca. O próprio componente se esconde quando só
          existe uma, então não precisa de condição aqui. */}
      <TrocarEmpresa col={col} />

      {/* Nav */}
      <nav style={{ flex: 1, padding: col ? '8px 6px' : '8px 8px', overflowY: 'auto', overflowX: 'hidden' }}>
        {navGroups.map(({ key, label: groupLabel, items }, gi) => (
          <div key={key} style={{ marginTop: gi > 0 ? 4 : 0 }}>
            {gi > 0 && <div style={{ height: 1, backgroundColor: '#F4F6FA', margin: col ? '6px 8px 4px' : '4px 12px 2px' }} />}
            {!col && (
              <div style={{ fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.55)', letterSpacing: '0.08em', textTransform: 'uppercase', padding: '6px 12px 4px' }}>
                {groupLabel}
              </div>
            )}

            {items.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                data-tour={to}
                to={to}
                title={col ? label : undefined}
                onClick={() => { if (isMobile) onClose?.() }}
                style={({ isActive }) => ({
                  display: 'flex', alignItems: 'center', justifyContent: col ? 'center' : 'flex-start', gap: col ? 0 : 9,
                  padding: col ? '10px 0' : '9px 12px', borderRadius: 13, marginBottom: 2,
                  fontSize: 13, fontWeight: isActive ? 600 : 500,
                  color: isActive ? '#1E6FB0' : 'rgba(255,255,255,0.85)',
                  backgroundColor: isActive ? '#FFFFFF' : 'transparent',
                  boxShadow: isActive ? '0 6px 16px rgba(20,50,90,0.20)' : 'none',
                  textDecoration: 'none', transition: 'all 0.12s ease',
                })}
                onMouseEnter={e => { const active = e.currentTarget.getAttribute('aria-current') === 'page'; if (!active) { e.currentTarget.style.backgroundColor = '#F4F6FA'; e.currentTarget.style.color = '#FFFFFF' } }}
                onMouseLeave={e => { const active = e.currentTarget.getAttribute('aria-current') === 'page'; if (!active) { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.85)' } }}
              >
                {({ isActive }) => (
                  <>
                    <span style={{ color: isActive ? '#1E6FB0' : 'rgba(255,255,255,0.75)', display: 'flex', flexShrink: 0 }}>
                      <Icon width={16} height={16} />
                    </span>
                    {!col && <span>{label}</span>}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      {/* Footer — perfil + logout */}
      <div style={{ borderTop: '1px solid #E3E9F3', padding: col ? '8px 6px 6px' : '8px 8px 6px' }}>
        <div style={{ display: 'flex', flexDirection: col ? 'column' : 'row', alignItems: 'center', gap: col ? 8 : 6 }}>
          <button
            onClick={() => navigate('/perfil')}
            title={col ? (profile?.nome ?? 'Perfil') : undefined}
            style={{ flex: col ? 'none' : 1, display: 'flex', alignItems: 'center', justifyContent: col ? 'center' : 'flex-start', gap: 9, padding: col ? '6px' : '7px 10px', borderRadius: 8, border: 'none', background: 'transparent', cursor: 'pointer', textAlign: 'left', transition: 'background 0.12s', minWidth: 0 }}
            onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F4F6FA'}
            onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            {profile?.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.nome} style={{ width: 30, height: 30, borderRadius: '50%', objectFit: 'cover', border: '2px solid #E3E9F3', flexShrink: 0 }} />
            ) : (
              <div style={{ width: 30, height: 30, borderRadius: '50%', flexShrink: 0, background: 'linear-gradient(135deg, #2222FF, #7C3CFF)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>
                {initials}
              </div>
            )}
            {!col && (
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: '#FFFFFF', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {profile?.nome ?? user?.email ?? 'Usuário'}
                </div>
                <div style={{ display: 'inline-block', marginTop: 1, fontSize: 9, fontWeight: 600, padding: '1px 6px', borderRadius: 100, backgroundColor: roleBadge.bg, color: roleBadge.color }}>
                  {roleBadge.label}
                </div>
              </div>
            )}
          </button>

          <button
            onClick={() => signOut()}
            title="Sair"
            aria-label="Sair"
            style={{ minWidth: 36, minHeight: 36, borderRadius: 8, border: '1px solid #E3E9F3', background: 'transparent', cursor: 'pointer', color: 'rgba(255,255,255,0.8)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, transition: 'all 0.12s' }}
            onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#FEF2F2'; e.currentTarget.style.color = '#FF4D6D'; e.currentTarget.style.borderColor = '#FCA5A5' }}
            onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'transparent'; e.currentTarget.style.color = 'rgba(255,255,255,0.8)'; e.currentTarget.style.borderColor = '#E3E9F3' }}
          >
            <IconLogout width={14} height={14} />
          </button>
        </div>

        {!col && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5, padding: '8px 12px 2px', marginTop: 4, borderTop: '1px solid #E3E9F3' }}>
            <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.6)', fontWeight: 500, letterSpacing: '0.05em', textTransform: 'uppercase' }}>powered by</span>
            <img
              src={LOGO_AISTART}
              alt="AI Start"
              style={{ height: 12, width: 'auto', opacity: 0.8, objectFit: 'contain' }}
              onError={e => { e.target.replaceWith(Object.assign(document.createElement('span'), { textContent: 'AI Start', style: 'font-size:9px;color:#CBD5E1;font-weight:600' })) }}
            />
          </div>
        )}
      </div>
    </aside>
    </>
  )
}
