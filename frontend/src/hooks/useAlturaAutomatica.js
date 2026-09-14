import { useLayoutEffect, useRef } from 'react'

/**
 * Faz um textarea crescer até caber o conteúdo inteiro, sem scroll interno
 * e sem teto de altura — usado em título e descrição de tarefa, onde o texto
 * É o dado principal e cortar ou esconder parte dele atrapalha a leitura.
 *
 * Diferente do textarea de comentário (que limita a 120px de propósito,
 * porque ali é caixa de digitar, não campo para reler depois).
 */
export default function useAlturaAutomatica(valor) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [valor])
  return ref
}
