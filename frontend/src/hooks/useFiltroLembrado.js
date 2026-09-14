/**
 * useState que lembra a escolha entre visitas.
 *
 * Filtro que reseta ao sair da página obriga a refazer a mesma escolha o dia
 * inteiro: você filtra o CRM pelos seus leads, abre um lead, volta, e está
 * vendo tudo de novo. Some as suas contas na aba Tarefas do mesmo jeito.
 *
 * Usar como o useState normal:
 *   const [temp, setTemp] = useFiltroLembrado('crm_temp', 'todos')
 *
 * Fica no localStorage e não no banco de propósito: é preferência de tela,
 * muda a toda hora, e não vale um round-trip nem uma coluna nova.
 */
import { useCallback, useEffect, useRef, useState } from 'react'

const PREFIXO = 'flt:'

function ler(chave, inicial) {
  try {
    const bruto = localStorage.getItem(PREFIXO + chave)
    if (bruto === null) return inicial
    const v = JSON.parse(bruto)
    // Um filtro salvo com formato antigo (era string, virou array) devolveria
    // um valor que a página não sabe usar e quebraria a tela. Na dúvida, volta
    // para o inicial.
    if (typeof v !== typeof inicial) return inicial
    if (Array.isArray(v) !== Array.isArray(inicial)) return inicial
    return v
  } catch {
    return inicial
  }
}

export function useFiltroLembrado(chave, inicial) {
  const [valor, setValor] = useState(() => ler(chave, inicial))

  // Só grava depois da primeira renderização: sem isso, montar o componente
  // reescreve o que já estava salvo com o valor inicial.
  const montou = useRef(false)
  useEffect(() => {
    if (!montou.current) { montou.current = true; return }
    try {
      if (valor === inicial || valor === null || valor === undefined) {
        localStorage.removeItem(PREFIXO + chave)
      } else {
        localStorage.setItem(PREFIXO + chave, JSON.stringify(valor))
      }
    } catch { /* modo privado do navegador: seguir sem lembrar */ }
  }, [chave, valor])   // `inicial` fora das deps: é constante por chamada

  return [valor, setValor]
}

/** Limpa tudo que foi lembrado. Útil se algum filtro salvo travar uma tela. */
export function esquecerFiltros() {
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(PREFIXO)) localStorage.removeItem(k)
    }
  } catch { /* noop */ }
}
