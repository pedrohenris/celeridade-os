import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-black p-6">
      <div className="max-w-md w-full text-center space-y-4">
        <div className="text-7xl font-extrabold text-blue/20">404</div>
        <h1 className="text-xl font-bold text-white">Página não encontrada</h1>
        <p className="text-sm text-gray leading-relaxed">
          A página que você está procurando não existe ou foi movida.
        </p>
        <Link to="/dashboard" className="btn-primary inline-flex mx-auto">
          Voltar ao Dashboard
        </Link>
      </div>
    </div>
  )
}
