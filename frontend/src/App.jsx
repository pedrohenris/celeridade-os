import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import RoleRoute from './components/RoleRoute.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import CRM from './pages/CRM.jsx'
import Projetos from './pages/Projetos.jsx'
import ProjetoDetalhe from './pages/ProjetoDetalhe.jsx'
import Onboarding from './pages/Onboarding.jsx'
import Financeiro from './pages/Financeiro.jsx'
import Marketing from './pages/Marketing.jsx'
import Memoria from './pages/Memoria.jsx'
import Prospeccao from './pages/Prospeccao.jsx'
import Tarefas from './pages/Tarefas.jsx'
import Contexto from './pages/Contexto.jsx'
import CelerBoards from './pages/CelerBoards.jsx'
import CelerBoardDetalhe from './pages/CelerBoardDetalhe.jsx'
import MeuPerfil from './pages/MeuPerfil.jsx'
import GerenciarUsuarios from './pages/GerenciarUsuarios.jsx'
import MetaOAuthCallback from './pages/MetaOAuthCallback.jsx'

// Rotas do aplicativo — tudo protegido exceto /login
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard"       element={<RoleRoute path="/dashboard"><Dashboard /></RoleRoute>} />
        <Route path="/tarefas"         element={<RoleRoute path="/tarefas"><Tarefas /></RoleRoute>} />
        <Route path="/crm"             element={<RoleRoute path="/crm"><CRM /></RoleRoute>} />
        <Route path="/projetos"        element={<RoleRoute path="/projetos"><Projetos /></RoleRoute>} />
        <Route path="/projetos/:id"    element={<RoleRoute path="/projetos"><ProjetoDetalhe /></RoleRoute>} />
        <Route path="/onboarding"      element={<RoleRoute path="/onboarding"><Onboarding /></RoleRoute>} />
        <Route path="/financeiro"      element={<RoleRoute path="/financeiro"><Financeiro /></RoleRoute>} />
        <Route path="/marketing"       element={<RoleRoute path="/marketing"><Marketing /></RoleRoute>} />
        <Route path="/memoria"         element={<RoleRoute path="/memoria"><Memoria /></RoleRoute>} />
        <Route path="/contexto"        element={<RoleRoute path="/contexto"><Contexto /></RoleRoute>} />
        <Route path="/celeridade-boards"      element={<RoleRoute path="/celeridade-boards"><CelerBoards /></RoleRoute>} />
        <Route path="/celeridade-boards/:id"  element={<RoleRoute path="/celeridade-boards"><CelerBoardDetalhe /></RoleRoute>} />
        <Route path="/prospeccao"      element={<RoleRoute path="/prospeccao"><Prospeccao /></RoleRoute>} />
        <Route path="/perfil"          element={<RoleRoute path="/perfil"><MeuPerfil /></RoleRoute>} />
        <Route path="/config/usuarios" element={<RoleRoute path="/config/usuarios"><GerenciarUsuarios /></RoleRoute>} />
      </Route>

      {/* Callback OAuth Meta — rota pública, sem proteção */}
      <Route path="/oauth/meta" element={<MetaOAuthCallback />} />

      <Route path="/"  element={<Navigate to="/dashboard" replace />} />
      <Route path="*"  element={<Navigate to="/dashboard" replace />} />
    </Routes>
  )
}
