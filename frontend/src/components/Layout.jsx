import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'

// Layout base — sidebar fixa + topbar + área de conteúdo
export default function Layout() {
  return (
    <div className="flex min-h-screen bg-black" style={{ color: '#0F172A' }}>
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
