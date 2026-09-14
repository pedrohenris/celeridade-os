/**
 * Propriedade Pessoas — múltipla, e só com usuários da própria empresa.
 *
 * A lista vem de `profiles` filtrada por ativo; a RLS já limita à empresa, então
 * não há como marcar alguém de fora. Avatares empilhados quando fechado,
 * porque é assim que se lê "quem está nisso" sem abrir nada.
 *
 * Vive num portal: o painel do módulo usa backdrop-filter, e qualquer z-index
 * dentro dele fica preso — foi o bug do dropdown do CRM.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../../lib/supabase'

export default function PessoasProp({ notaId, valor = [], onMudou }) {
  const [pessoas, setPessoas] = useState([])
  const [aberto, setAberto] = useState(false)
  const [busca, setBusca] = useState('')
  const [pos, setPos] = useState(null)
  const gatilho = useRef(null)

  useEffect(() => {
    supabase.from('profiles').select('id, nome, avatar_url, role')
      .eq('ativo', true).order('nome')
      .then(({ data }) => setPessoas(data ?? []))
  }, [])

  useEffect(() => {
    if (!aberto) return
    const fechar = (e) => { if (!gatilho.current?.contains(e.target)) setAberto(false) }
    const esc = (e) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', fechar)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fechar); document.removeEventListener('keydown', esc) }
  }, [aberto])

  function abrir() {
    const r = gatilho.current.getBoundingClientRect()
    const alturaPainel = 320
    // vira para cima quando não cabe embaixo
    const paraCima = r.bottom + alturaPainel > window.innerHeight && r.top > alturaPainel
    setPos({
      left: r.left,
      top: paraCima ? r.top - alturaPainel - 6 : r.bottom + 6,
      width: Math.max(260, r.width),
    })
    setAberto(true)
  }

  async function alternar(p) {
    const jaTem = valor.some((v) => v.id === p.id)
    if (jaTem) {
      await supabase.from('notas_pessoas').delete().eq('nota_id', notaId).eq('profile_id', p.id)
    } else {
      await supabase.from('notas_pessoas').insert({ nota_id: notaId, profile_id: p.id })
    }
    onMudou?.()
  }

  const filtradas = pessoas.filter((p) => p.nome?.toLowerCase().includes(busca.toLowerCase()))

  return (
    <>
      <button ref={gatilho} onClick={abrir} type="button"
        className="campo flex items-center gap-2 min-h-[38px] text-left w-full">
        {valor.length === 0 ? (
          <span className="text-gray text-[13.5px]">vazio</span>
        ) : (
          <div className="flex items-center gap-1.5 flex-wrap">
            {valor.map((p) => (
              <span key={p.id} className="flex items-center gap-1.5 bg-surface-2 rounded-pill pl-0.5 pr-2 py-0.5">
                <Avatar p={p} tamanho={20} />
                <span className="text-[12.5px]">{primeiroNome(p.nome)}</span>
              </span>
            ))}
          </div>
        )}
      </button>

      {aberto && pos && createPortal(
        <div style={{ position: 'fixed', left: pos.left, top: pos.top, width: pos.width, zIndex: 1000,
                     background: '#FFFFFF', boxShadow: '0 18px 48px rgba(31,56,100,.26)' }}
             className="p-1.5 max-h-[320px] flex flex-col rounded-[14px] border border-border"
             /* fundo OPACO e sombra forte: `card-solido` não existe neste app e o
                painel ficava transparente, com o texto de trás atravessando. */
             >
          <input autoFocus className="campo !min-h-[34px] !text-[13px] mb-1" placeholder="buscar pessoa…"
                 value={busca} onChange={(e) => setBusca(e.target.value)} />
          <div className="overflow-y-auto">
            {filtradas.length === 0 && (
              <div className="text-[12.5px] text-gray px-2 py-3">ninguém com esse nome</div>
            )}
            {filtradas.map((p) => {
              const marcado = valor.some((v) => v.id === p.id)
              return (
                <button key={p.id} type="button" onClick={() => alternar(p)}
                  className="w-full flex items-center gap-2.5 px-2 py-2 rounded-lg hover:bg-[#F3F6FC] text-left">
                  <Avatar p={p} tamanho={24} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px] truncate">{p.nome}</div>
                    {p.role && <div className="text-[11px] text-gray">{p.role}</div>}
                  </div>
                  {marcado && (
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#2222FF"
                         strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                  )}
                </button>
              )
            })}
          </div>
        </div>,
        document.body,
      )}
    </>
  )
}

export function Avatar({ p, tamanho = 24 }) {
  if (p.avatar_url) {
    return <img src={p.avatar_url} alt="" width={tamanho} height={tamanho}
                className="rounded-full object-cover shrink-0" style={{ width: tamanho, height: tamanho }} />
  }
  return (
    <span className="rounded-full grid place-items-center shrink-0 text-white font-semibold"
          style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.42, background: corDoNome(p.nome) }}>
      {(p.nome ?? '?').trim().charAt(0).toUpperCase()}
    </span>
  )
}

function primeiroNome(n) { return (n ?? '').trim().split(' ')[0] }

/** Cor estável por nome — a mesma pessoa tem sempre o mesmo tom. */
function corDoNome(nome) {
  const cores = ['#2222FF', '#7C3CFF', '#0FA968', '#E0A100', '#E9385C', '#14B8A6']
  let h = 0
  for (const c of (nome ?? '')) h = (h * 31 + c.charCodeAt(0)) % 997
  return cores[h % cores.length]
}
