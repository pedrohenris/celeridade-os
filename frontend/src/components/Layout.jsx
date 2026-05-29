import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'
import GlobalSearch from './GlobalSearch.jsx'

// Layout base — sidebar fixa + topbar + área de conteúdo
// Gerencia o estado global da Busca (⌘K) aqui para funcionar em qualquer página
export default function Layout() {
  const [searchOpen, setSearchOpen] = useState(false)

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

  return (
    <div className="flex min-h-screen bg-black" style={{ color: '#0F172A' }}>
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar onSearchOpen={() => setSearchOpen(true)} />
        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>

      {/* Busca global — disponível em qualquer página */}
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}
