import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'
import NotificacoesPanel from './NotificacoesPanel.jsx'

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
  '/tarefas':         'Tarefas',
  '/ranking':         'Ranking Comercial',
  '/celeridade-boards': 'Celeridade Boards',
}

const ROLE_STYLE = {
  admin:              { label: 'Admin',             bg: '#EFF6FF', color: '#3B82F6' },
  socio:              { label: 'Sócio',             bg: '#F5F3FF', color: '#7C3AED' },
  vendedor:           { label: 'Vendedor',           bg: '#F0FDFA', color: '#14B8A6' },
  diretora_comercial: { label: 'Diretora Comercial', bg: '#FFF7ED', color: '#EA580C' },
  social_media:       { label: 'Mídias Sociais',     bg: '#FDF2F8', color: '#DB2777' },
}

export default function Topbar({ onSearchOpen, isMobile = false, onMenuClick }) {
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
      padding: isMobile ? '0 12px' : '0 24px',
      gap: isMobile ? 8 : 16,
      position: 'sticky',
      top: 0,
      zIndex: 10,
      fontFamily: 'Inter, sans-serif',
    }}>
      {/* Hambúrguer — só no mobile */}
      {isMobile && (
        <button
          onClick={onMenuClick}
          aria-label="Abrir menu"
          style={{
            width: 40, height: 40, borderRadius: 8, border: '1px solid #E2E8F0',
            background: '#fff', cursor: 'pointer', color: '#0F172A', flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
      )}

      {/* Título + badge de role */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <h1 style={{ fontSize: isMobile ? 15 : 16, fontWeight: 700, color: '#0F172A', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {title}
        </h1>
        {roleStyle && !isMobile && (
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

      {/* Busca Global — caixa completa no desktop, ícone compacto no mobile */}
      {isMobile ? (
        <button
          onClick={onSearchOpen}
          aria-label="Buscar"
          style={{
            width: 40, height: 40, borderRadius: 8, border: '1px solid #E2E8F0',
            background: '#F8FAFC', cursor: 'pointer', flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </button>
      ) : (
        <button
          onClick={onSearchOpen}
          title="Busca global (⌘K)"
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            backgroundColor: '#F8FAFC', border: '1px solid #E2E8F0',
            borderRadius: 8, padding: '7px 14px', width: 220,
            cursor: 'pointer', transition: 'all 0.12s',
            fontFamily: 'Inter, sans-serif',
          }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = '#3B82F6'; e.currentTarget.style.backgroundColor = '#EFF6FF' }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = '#E2E8F0'; e.currentTarget.style.backgroundColor = '#F8FAFC' }}
        >
          <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span style={{ fontSize: 13, color: '#94A3B8', flex: 1, textAlign: 'left' }}>Buscar…</span>
          <span style={{
            fontSize: 10, color: '#CBD5E1',
            border: '1px solid #E2E8F0', borderRadius: 4,
            padding: '1px 5px', fontWeight: 500,
          }}>⌘K</span>
        </button>
      )}

      {/* Notificações — painel real */}
      <NotificacoesPanel />
    </header>
  )
}
