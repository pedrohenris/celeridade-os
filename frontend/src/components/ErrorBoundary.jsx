// Rede de segurança de render.
//
// Sem ela, um erro em qualquer componente derruba a árvore inteira e o usuário
// fica com a tela BRANCA — sem mensagem, sem botão, sem pista. Foi assim até
// 26/08/2026. Agora o erro vira uma tela explicada e uma linha em app_erros.
import { Component } from 'react'
import { reportarErro } from '../lib/reportarErro'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { erro: null }
  }

  static getDerivedStateFromError(erro) {
    return { erro }
  }

  componentDidCatch(erro, info) {
    // O stack de componente diz QUAL parte da tela quebrou — é a informação que
    // falta no stack normal do JS e a que resolve o bug mais rápido.
    const comStack = Object.assign(erro ?? new Error('erro de render'), {
      stack: `${erro?.stack ?? ''}\n--- componentes ---${info?.componentStack ?? ''}`,
    })
    reportarErro(comStack, { tipo: 'render' })
  }

  render() {
    if (!this.state.erro) return this.props.children

    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md text-center">
          <div className="text-4xl mb-4">⚠️</div>
          <h2 className="font-semibold text-lg mb-2">Alguma coisa quebrou nesta tela</h2>
          <p className="text-gray text-sm mb-6">
            O erro já foi registrado e a equipe da AI Start consegue ver o que aconteceu.
            Recarregar costuma resolver.
          </p>
          <button
            className="btn-primary"
            onClick={() => { window.location.href = '/dashboard' }}
          >
            Voltar para o início
          </button>
          <p className="text-gray/70 text-[11px] mt-6 font-mono break-words">
            {String(this.state.erro?.message ?? this.state.erro).slice(0, 200)}
          </p>
        </div>
      </div>
    )
  }
}
