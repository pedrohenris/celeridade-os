import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'
import GlobalSearch from './GlobalSearch.jsx'
import OnboardingWizard from './OnboardingWizard.jsx'
import { useIsMobile } from '../lib/useIsMobile.js'

// Layout base — sidebar fixa (desktop) ou drawer (mobile) + topbar + conteúdo
export default function Layout() {
  const [searchOpen, setSearchOpen] = useState(false)
  const [drawerOpen, setDrawerOpen] = useState(false)
  const isMobile = useIsMobile()
  const location = useLocation()

  // Atalho ⌘K / Ctrl+K para abrir busca global
  useEffect(() => {
    function onKey(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        setSearchOpen(v => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Fecha o drawer ao trocar de rota (mobile)
  useEffect(() => { setDrawerOpen(false) }, [location.pathname])

  // Fecha o drawer ao voltar para desktop
  useEffect(() => { if (!isMobile) setDrawerOpen(false) }, [isMobile])

  return (
    <div className="flex min-h-screen bg-black" style={{ color: '#11121A' }}>
      <Sidebar isMobile={isMobile} mobileOpen={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onSearchOpen={() => setSearchOpen(true)} isMobile={isMobile} onMenuClick={() => setDrawerOpen(true)} />
        <main className="flex-1 p-4 lg:px-8 lg:py-5 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {/* Busca global — disponível em qualquer página */}
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Tour de boas-vindas — aparece no 1º acesso de cada usuário */}
      <OnboardingWizard />
    </div>
  )
}
