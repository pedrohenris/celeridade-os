import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import RoleRoute from './components/RoleRoute.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Login from './pages/Login.jsx'

// Lazy-loaded pages — reduz bundle inicial significativamente
const Dashboard       = lazy(() => import('./pages/Dashboard.jsx'))
const CRM             = lazy(() => import('./pages/CRM.jsx'))
const Projetos        = lazy(() => import('./pages/Projetos.jsx'))
const ProjetoDetalhe  = lazy(() => import('./pages/ProjetoDetalhe.jsx'))
const Onboarding      = lazy(() => import('./pages/Onboarding.jsx'))
const Financeiro      = lazy(() => import('./pages/Financeiro.jsx'))
const Marketing       = lazy(() => import('./pages/Marketing.jsx'))
const Memoria         = lazy(() => import('./pages/Memoria.jsx'))
const Prospeccao      = lazy(() => import('./pages/Prospeccao.jsx'))
const Tarefas         = lazy(() => import('./pages/Tarefas.jsx'))
const CelerBoards     = lazy(() => import('./pages/CelerBoards.jsx'))
const CelerBoardDetalhe = lazy(() => import('./pages/CelerBoardDetalhe.jsx'))
const MeuPerfil       = lazy(() => import('./pages/MeuPerfil.jsx'))
const GerenciarUsuarios = lazy(() => import('./pages/GerenciarUsuarios.jsx'))
const RankingComercial  = lazy(() => import('./pages/Ranking.jsx'))
const CeleridadeMarketing = lazy(() => import('./pages/CeleridadeMarketing.jsx'))
const Metas             = lazy(() => import('./pages/Metas.jsx'))
const MetasTV           = lazy(() => import('./pages/MetasTV.jsx'))
const AdminEmpresas     = lazy(() => import('./pages/AdminEmpresas.jsx'))
const AceitarConvite    = lazy(() => import('./pages/AceitarConvite.jsx'))
const MetaOAuthCallback = lazy(() => import('./pages/MetaOAuthCallback.jsx'))
const Privacidade     = lazy(() => import('./pages/Privacidade.jsx'))
const NotFound        = lazy(() => import('./pages/NotFound.jsx'))

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin w-6 h-6 border-2 border-blue border-t-transparent rounded-full" />
    </div>
  )
}

// Rotas do aplicativo — tudo protegido exceto /login e /oauth
export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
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
            <Route path="/celeridade-boards"      element={<RoleRoute path="/celeridade-boards"><CelerBoards /></RoleRoute>} />
            <Route path="/celeridade-boards/:id"  element={<RoleRoute path="/celeridade-boards"><CelerBoardDetalhe /></RoleRoute>} />
            <Route path="/prospeccao"      element={<RoleRoute path="/prospeccao"><Prospeccao /></RoleRoute>} />
            <Route path="/perfil"          element={<RoleRoute path="/perfil"><MeuPerfil /></RoleRoute>} />
            <Route path="/ranking"         element={<RoleRoute path="/ranking"><RankingComercial /></RoleRoute>} />
            <Route path="/metas"           element={<RoleRoute path="/metas"><Metas /></RoleRoute>} />
            <Route path="/config/usuarios" element={<RoleRoute path="/config/usuarios"><GerenciarUsuarios /></RoleRoute>} />
            <Route path="/admin/empresas"  element={<RoleRoute path="/admin/empresas"><AdminEmpresas /></RoleRoute>} />
          </Route>

          {/* Celeridade Marketing — página standalone (abre em nova aba, sem o layout do ERP) */}
          <Route
            path="/celeridade-marketing"
            element={
              <ProtectedRoute>
                <RoleRoute path="/celeridade-marketing"><CeleridadeMarketing /></RoleRoute>
              </ProtectedRoute>
            }
          />

          {/* Metas — Modo TV (página standalone fullscreen, abre em nova aba) */}
          <Route
            path="/metas-tv"
            element={
              <ProtectedRoute>
                <RoleRoute path="/metas-tv"><MetasTV /></RoleRoute>
              </ProtectedRoute>
            }
          />

          {/* Callback OAuth Meta — rota pública, sem proteção */}
          <Route path="/oauth/meta" element={<MetaOAuthCallback />} />

          {/* Aceitar convite (define senha) — rota pública */}
          <Route path="/aceitar-convite" element={<AceitarConvite />} />

          {/* Política de privacidade — rota pública (exigida pelo ChatGPT Custom GPT) */}
          <Route path="/privacidade" element={<Privacidade />} />

          <Route path="/"  element={<Navigate to="/dashboard" replace />} />
          <Route path="*"  element={<NotFound />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
