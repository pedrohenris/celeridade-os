import { Component } from 'react'

/**
 * Error Boundary global — captura erros de render em qualquer componente filho.
 * Mostra fallback amigável ao invés de tela branca.
 *
 * Uso: envolver o <Layout /> ou <App /> no main.jsx
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-black p-6">
          <div className="max-w-md w-full text-center space-y-4">
            <div className="text-5xl">⚠️</div>
            <h1 className="text-xl font-bold text-white">
              Algo deu errado
            </h1>
            <p className="text-sm text-gray leading-relaxed">
              Ocorreu um erro inesperado na aplicação. Tente recarregar a página.
              Se o problema persistir, entre em contato com o suporte.
            </p>
            {this.state.error?.message && (
              <details className="text-left">
                <summary className="text-xs text-gray cursor-pointer hover:text-blue transition-colors">
                  Detalhes técnicos
                </summary>
                <pre className="mt-2 text-[11px] text-red bg-red/5 border border-red/20 rounded-input p-3 overflow-auto max-h-32">
                  {this.state.error.message}
                </pre>
              </details>
            )}
            <button
              onClick={() => window.location.reload()}
              className="btn-primary mx-auto"
            >
              Recarregar página
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
