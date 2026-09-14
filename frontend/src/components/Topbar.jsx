import NotificacoesPanel from './NotificacoesPanel.jsx'
import PinButton from './PinButton.jsx'

export default function Topbar({ onSearchOpen, isMobile = false, onMenuClick }) {
  return (
    <header style={{
      height: 56,
      backgroundColor: 'transparent',
      display: 'flex',
      alignItems: 'center',
      padding: isMobile ? '0 12px' : '0 24px',
      gap: isMobile ? 8 : 16,
      position: 'sticky',
      top: 0,
      zIndex: 10,
      fontFamily: 'Poppins, Outfit, sans-serif',
    }}>
      {/* Hambúrguer — só no mobile */}
      {isMobile && (
        <button
          onClick={onMenuClick}
          aria-label="Abrir menu"
          style={{
            width: 40, height: 40, borderRadius: 8, border: '1px solid #E3E9F3', backdropFilter: 'blur(20px) saturate(1.8)',
            background: '#F4F6FA', cursor: 'pointer', color: '#0F1B2D', flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
          </svg>
        </button>
      )}

      <div style={{ flex: 1 }} />

      {/* Busca Global — caixa completa no desktop, ícone compacto no mobile */}
      {isMobile ? (
        <button
          onClick={onSearchOpen}
          aria-label="Buscar"
          style={{
            width: 40, height: 40, borderRadius: 8, border: '1px solid #E3E9F3', backdropFilter: 'blur(20px) saturate(1.8)',
            background: '#F4F6FA', cursor: 'pointer', flexShrink: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="#72758A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </button>
      ) : (
        <button
          onClick={onSearchOpen}
          title="Busca global (⌘K)"
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            backgroundColor: '#F4F6FA', border: '1px solid #E3E9F3',
            backdropFilter: 'blur(20px) saturate(1.8)', WebkitBackdropFilter: 'blur(20px) saturate(1.8)',
            borderRadius: 100, padding: '8px 16px', width: 230,
            cursor: 'pointer', transition: 'all 0.12s',
            fontFamily: 'Poppins, Outfit, sans-serif',
          }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = '#E3E9F3'; e.currentTarget.style.backgroundColor = '#F4F6FA' }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = '#E3E9F3'; e.currentTarget.style.backgroundColor = '#F4F6FA' }}
        >
          <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="#44506A" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <span style={{ fontSize: 13, color: '#44506A', flex: 1, textAlign: 'left' }}>Buscar…</span>
          <span style={{
            fontSize: 10, color: '#8A8FA5',
            border: '1px solid #E3E9F3', borderRadius: 6,
            padding: '1px 5px', fontWeight: 500,
          }}>⌘K</span>
        </button>
      )}

      {/* Fixar a página atual no Dashboard */}
      <PinButton />

      {/* Notificações — painel real */}
      <NotificacoesPanel />
    </header>
  )
}
