import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'

// Rota protegida — redireciona para /login se não autenticado
export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-black">
        <div className="label-uppercase">Carregando…</div>
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />

  return children
}
