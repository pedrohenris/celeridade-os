import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'

const MENU_PERMISSIONS = {
  admin:               ['/dashboard','/tarefas','/crm','/projetos','/onboarding','/financeiro','/marketing','/celeridade-marketing','/memoria','/celeridade-boards','/prospeccao','/perfil','/config/usuarios','/ranking','/metas','/metas-tv'],
  socio:               ['/dashboard','/tarefas','/crm','/projetos','/onboarding','/financeiro','/marketing','/celeridade-marketing','/memoria','/celeridade-boards','/prospeccao','/perfil','/ranking','/metas','/metas-tv'],
  diretora_comercial:  ['/tarefas','/crm','/celeridade-boards','/prospeccao','/perfil','/ranking','/metas','/metas-tv'],
  vendedor:            ['/tarefas','/crm','/celeridade-boards','/prospeccao','/perfil','/metas','/metas-tv'],
  social_media:        ['/tarefas','/celeridade-marketing','/marketing','/celeridade-boards','/perfil'],
}

/**
 * Wrapper de rota que verifica role do usuário.
 * Se não tiver permissão → redireciona para /crm.
 * Props: path (string), children
 */
const SUPER_ROUTES = ['/admin/empresas']

export default function RoleRoute({ path, children }) {
  const { role, loading, isSuperAdmin } = useAuth()

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin w-6 h-6 border-2 border-blue border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!role) return <Navigate to="/login" replace />

  const allowed = MENU_PERMISSIONS[role] ?? []

  // Rotas exclusivas de super-admin (AI Start)
  if (SUPER_ROUTES.includes(path)) {
    return isSuperAdmin ? children : <Navigate to={allowed[0] ?? '/perfil'} replace />
  }

  if (!allowed.includes(path)) {
    // Redireciona para a 1ª rota permitida do role (evita loop p/ quem não tem /crm)
    const fallback = allowed[0] ?? '/perfil'
    return <Navigate to={fallback} replace />
  }

  return children
}

export { MENU_PERMISSIONS }
