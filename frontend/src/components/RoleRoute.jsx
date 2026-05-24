import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'

const MENU_PERMISSIONS = {
  admin:               ['/dashboard','/tarefas','/crm','/projetos','/onboarding','/financeiro','/marketing','/memoria','/contexto','/celeridade-boards','/prospeccao','/perfil','/config/usuarios','/ranking'],
  socio:               ['/dashboard','/tarefas','/crm','/projetos','/onboarding','/financeiro','/marketing','/memoria','/contexto','/celeridade-boards','/prospeccao','/perfil','/ranking'],
  diretora_comercial:  ['/tarefas','/crm','/celeridade-boards','/prospeccao','/perfil','/ranking'],
  vendedor:            ['/tarefas','/crm','/celeridade-boards','/prospeccao','/perfil'],
}

/**
 * Wrapper de rota que verifica role do usuário.
 * Se não tiver permissão → redireciona para /crm.
 * Props: path (string), children
 */
export default function RoleRoute({ path, children }) {
  const { role, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin w-6 h-6 border-2 border-blue border-t-transparent rounded-full" />
      </div>
    )
  }

  if (!role) return <Navigate to="/login" replace />

  const allowed = MENU_PERMISSIONS[role] ?? []
  if (!allowed.includes(path)) {
    return <Navigate to="/crm" replace />
  }

  return children
}

export { MENU_PERMISSIONS }
