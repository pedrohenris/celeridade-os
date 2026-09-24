import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import RoleRoute from './components/RoleRoute.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Login from './pages/Login.jsx'

// Lazy-loaded pages — reduz bundle inicial significativamente
const Comecar         = lazy(() => import('./pages/Comecar.jsx'))
const PrimeiroAcesso  = lazy(() => import('./pages/PrimeiroAcesso.jsx'))
const InicioCliente   = lazy(() => import('./pages/InicioCliente.jsx'))
const Dashboard       = lazy(() => import('./pages/Dashboard.jsx'))
const CRM             = lazy(() => import('./pages/CRM.jsx'))
const Projetos        = lazy(() => import('./pages/Projetos.jsx'))
const ProjetoDetalhe  = lazy(() => import('./pages/ProjetoDetalhe.jsx'))
const Onboarding      = lazy(() => import('./pages/Onboarding.jsx'))
const Financeiro      = lazy(() => import('./pages/Financeiro.jsx'))
const Marketing       = lazy(() => import('./pages/Marketing.jsx'))
const MarketingKanban     = lazy(() => import('./pages/marketing/views.jsx').then(m => ({ default: m.MarketingKanban })))
const MarketingCalendario = lazy(() => import('./pages/marketing/views.jsx').then(m => ({ default: m.MarketingCalendario })))
const MarketingBiblioteca = lazy(() => import('./pages/marketing/views.jsx').then(m => ({ default: m.MarketingBiblioteca })))
const MarketingBlog       = lazy(() => import('./pages/marketing/views.jsx').then(m => ({ default: m.MarketingBlog })))
const MarketingDesempenho = lazy(() => import('./pages/marketing/views.jsx').then(m => ({ default: m.MarketingDesempenho })))
const MarketingInstagram  = lazy(() => import('./pages/marketing/views.jsx').then(m => ({ default: m.MarketingInstagram })))
const MarketingCanais     = lazy(() => import('./pages/marketing/views.jsx').then(m => ({ default: m.MarketingCanais })))
const MarketingCriar      = lazy(() => import('./pages/marketing/Criar.jsx'))
const Memoria         = lazy(() => import('./pages/Memoria.jsx'))
const Prospeccao      = lazy(() => import('./pages/Prospeccao.jsx'))
const CanaisAquisicao = lazy(() => import('./pages/CanaisAquisicao.jsx'))
const Notas           = lazy(() => import('./pages/Notas.jsx'))
const WhatsAppInbox   = lazy(() => import('./pages/WhatsAppInbox.jsx'))
const Tarefas         = lazy(() => import('./pages/Tarefas.jsx'))
const Calendario      = lazy(() => import('./pages/Calendario.jsx'))
const CelerBoards     = lazy(() => import('./pages/CelerBoards.jsx'))
const CelerBoardDetalhe = lazy(() => import('./pages/CelerBoardDetalhe.jsx'))
const MeuPerfil       = lazy(() => import('./pages/MeuPerfil.jsx'))
const GerenciarUsuarios = lazy(() => import('./pages/GerenciarUsuarios.jsx'))
const RankingComercial  = lazy(() => import('./pages/Ranking.jsx'))
const Metas             = lazy(() => import('./pages/Metas.jsx'))
const MetasTV           = lazy(() => import('./pages/MetasTV.jsx'))
const RH                = lazy(() => import('./pages/RH.jsx'))
const EstrategiaJulho   = lazy(() => import('./pages/EstrategiaJulho2026.jsx'))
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

// Redireciona preservando a query string (ex.: /celeridade-marketing?conteudo=X → /marketing?conteudo=X)
function RedirectComSearch({ to }) {
  const { search } = useLocation()
  return <Navigate to={`${to}${search}`} replace />
}

// Rotas do aplicativo — tudo protegido exceto /login e /oauth
export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          {/* Públicas: quem chega aqui ainda não tem conta ou ainda não tem senha. */}
          <Route path="/comecar" element={<Comecar />} />
          <Route path="/primeiro-acesso" element={<PrimeiroAcesso />} />
          {/* Página de início do cliente: ele abre pelo link, sem conta nenhuma. */}
          <Route path="/inicio/:token" element={<InicioCliente />} />

          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard"       element={<RoleRoute path="/dashboard"><Dashboard /></RoleRoute>} />
            <Route path="/tarefas"         element={<RoleRoute path="/tarefas"><Tarefas /></RoleRoute>} />
            <Route path="/calendario"      element={<RoleRoute path="/calendario"><Calendario /></RoleRoute>} />
            <Route path="/crm"             element={<RoleRoute path="/crm"><CRM /></RoleRoute>} />
            <Route path="/projetos"        element={<RoleRoute path="/projetos"><Projetos categoria="projeto" key="projeto" /></RoleRoute>} />
            <Route path="/projetos/:id"    element={<RoleRoute path="/projetos"><ProjetoDetalhe /></RoleRoute>} />
            {/* Serviços é a mesma página de Projetos, recortada pela coluna categoria. */}
            <Route path="/servicos"        element={<RoleRoute path="/servicos"><Projetos categoria="servico" key="servico" /></RoleRoute>} />
            <Route path="/servicos/:id"    element={<RoleRoute path="/servicos"><ProjetoDetalhe /></RoleRoute>} />
            <Route path="/onboarding"      element={<RoleRoute path="/onboarding"><Onboarding /></RoleRoute>} />
            <Route path="/financeiro"      element={<RoleRoute path="/financeiro"><Financeiro /></RoleRoute>} />
            <Route path="/marketing" element={<RoleRoute path="/marketing"><Marketing /></RoleRoute>}>
              <Route index element={<MarketingKanban />} />
              <Route path="kanban"      element={<MarketingKanban />} />
              <Route path="calendario"  element={<MarketingCalendario />} />
              <Route path="biblioteca"  element={<MarketingBiblioteca />} />
              <Route path="criar"       element={<MarketingCriar />} />
              <Route path="criar/:id"   element={<MarketingCriar />} />
              <Route path="blog"        element={<MarketingBlog />} />
              <Route path="desempenho"  element={<MarketingDesempenho />} />
              <Route path="instagram"   element={<MarketingInstagram />} />
              <Route path="canais"      element={<MarketingCanais />} />
            </Route>
            {/* Unificado: a antiga Central de Conteúdo agora é o módulo /marketing (preserva ?conteudo=) */}
            <Route path="/celeridade-marketing" element={<RedirectComSearch to="/marketing" />} />
            <Route path="/memoria"         element={<RoleRoute path="/memoria"><Memoria /></RoleRoute>} />
            <Route path="/celeridade-boards"      element={<RoleRoute path="/celeridade-boards"><CelerBoards /></RoleRoute>} />
            <Route path="/celeridade-boards/:id"  element={<RoleRoute path="/celeridade-boards"><CelerBoardDetalhe /></RoleRoute>} />
            <Route path="/prospeccao"      element={<RoleRoute path="/prospeccao"><Prospeccao /></RoleRoute>} />
            <Route path="/canais"          element={<RoleRoute path="/canais"><CanaisAquisicao /></RoleRoute>} />
            <Route path="/notas"           element={<RoleRoute path="/notas"><Notas /></RoleRoute>} />
            <Route path="/estrategia-julho" element={<RoleRoute path="/estrategia-julho"><EstrategiaJulho /></RoleRoute>} />
            <Route path="/whatsapp"        element={<RoleRoute path="/whatsapp"><WhatsAppInbox /></RoleRoute>} />
            <Route path="/perfil"          element={<RoleRoute path="/perfil"><MeuPerfil /></RoleRoute>} />
            <Route path="/config"          element={<RoleRoute path="/perfil"><MeuPerfil /></RoleRoute>} />
            <Route path="/ranking"         element={<RoleRoute path="/ranking"><RankingComercial /></RoleRoute>} />
            <Route path="/metas"           element={<RoleRoute path="/metas"><Metas /></RoleRoute>} />
            <Route path="/rh"              element={<RoleRoute path="/rh"><RH /></RoleRoute>} />
            <Route path="/config/usuarios" element={<RoleRoute path="/config/usuarios"><GerenciarUsuarios /></RoleRoute>} />
            <Route path="/admin/empresas"  element={<RoleRoute path="/admin/empresas"><AdminEmpresas /></RoleRoute>} />
          </Route>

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
