import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/**
 * Menu suspenso que NÃO fica preso no painel que o contém.
 *
 * Todo `.card` do design system tem `backdrop-filter`, e backdrop-filter cria
 * contexto de empilhamento. Um `z-40` declarado lá dentro só vale entre irmãos
 * do card — nunca acima do que vem depois na página. Era por isso que o menu de
 * filtros do CRM sumia atrás do kanban: não é z-index baixo, é z-index preso.
 *
 * Portal para o body resolve na raiz, e resolve para qualquer menu novo sem
 * ninguém precisar lembrar desse detalhe. Como o painel deixa de ser filho do
 * gatilho, a posição passa a ser calculada na mão — daí o `fixed` + medição.
 */
export default function Dropdown({
  gatilho,                 // (aberto) => ReactNode — o botão que abre
  children,                // conteúdo do painel
  alinhar = 'right',       // borda do gatilho onde o painel encosta
  largura,                 // px; sem isso o painel usa a largura natural
  painelClassName = 'glass-strong rounded-card shadow-card',
  onFechar,
  respiro = 6,             // distância entre gatilho e painel
  title,
  ...resto
}) {
  const [aberto, setAberto] = useState(false)
  const [pos, setPos] = useState(null)
  const gatilhoRef = useRef(null)
  const painelRef = useRef(null)

  const fechar = useCallback(() => { setAberto(false); setPos(null); onFechar?.() }, [onFechar])

  // Posiciona contra o gatilho e mantém dentro da janela. Vira para cima quando
  // não cabe embaixo — menu cortado no rodapé é o mesmo problema de novo.
  useLayoutEffect(() => {
    if (!aberto) return

    const medir = () => {
      const g = gatilhoRef.current?.getBoundingClientRect()
      if (!g) return
      const p = painelRef.current?.getBoundingClientRect()
      const w = largura ?? p?.width ?? 240
      const h = p?.height ?? 0

      let left = alinhar === 'right' ? g.right - w : g.left
      left = Math.min(Math.max(8, left), Math.max(8, window.innerWidth - w - 8))

      const abaixo = g.bottom + respiro
      const cabe = abaixo + h <= window.innerHeight - 8
      const top = cabe ? abaixo : Math.max(8, g.top - respiro - h)

      setPos({ left, top })
    }

    medir()
    // `true` para pegar scroll de qualquer container, não só o da janela.
    window.addEventListener('scroll', medir, true)
    window.addEventListener('resize', medir)
    return () => {
      window.removeEventListener('scroll', medir, true)
      window.removeEventListener('resize', medir)
    }
  }, [aberto, alinhar, largura, respiro, children])

  useEffect(() => {
    if (!aberto) return
    const onTecla = (e) => { if (e.key === 'Escape') fechar() }
    const onFora = (e) => {
      if (painelRef.current?.contains(e.target)) return
      if (gatilhoRef.current?.contains(e.target)) return
      fechar()
    }
    window.addEventListener('keydown', onTecla)
    // mousedown, não click: fecha antes que o clique vire ação em outro lugar.
    document.addEventListener('mousedown', onFora)
    return () => {
      window.removeEventListener('keydown', onTecla)
      document.removeEventListener('mousedown', onFora)
    }
  }, [aberto, fechar])

  return (
    <>
      <button
        ref={gatilhoRef}
        type="button"
        title={title}
        aria-expanded={aberto}
        aria-haspopup="menu"
        onClick={() => (aberto ? fechar() : setAberto(true))}
        {...resto}
      >
        {typeof gatilho === 'function' ? gatilho(aberto) : gatilho}
      </button>

      {aberto && createPortal(
        <div
          ref={painelRef}
          role="menu"
          className={painelClassName}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: pos?.top ?? -9999,
            left: pos?.left ?? -9999,
            width: largura,
            zIndex: 1000,
            // Só aparece depois de medido: sem isso pisca no canto por 1 quadro.
            visibility: pos ? 'visible' : 'hidden',
          }}
        >
          {typeof children === 'function' ? children({ fechar }) : children}
        </div>,
        document.body,
      )}
    </>
  )
}
