/**
 * Seletor de empresa do super admin.
 *
 * O super admin não vê tudo de uma vez: ele ENTRA numa empresa por vez.
 * Ver AI Start e Baby Bloom misturadas foi exatamente o bug do seletor de
 * pessoas — dado de um cliente aparecendo na tela de outro. Uma empresa ativa
 * de cada vez torna esse erro impossível, e não só improvável.
 *
 * A troca grava `profiles.empresa_ativa_id`, que é a fonte de `current_empresa_id()`
 * usada por toda a RLS. Depois disso recarrega a página inteira: existe estado em
 * memória (listas, contadores, caches de hook) que foi carregado sob a empresa
 * antiga, e não há como garantir que cada tela reaja à troca. Recarregar é a
 * única forma honesta de não deixar resíduo do tenant anterior na tela.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'

export function useEmpresas(ativo = true) {
  const [empresas, setEmpresas] = useState([])
  useEffect(() => {
    if (!ativo) return
    supabase.rpc('empresas_disponiveis').then(({ data, error }) => {
      if (error) { console.error('empresas_disponiveis', error); return }
      setEmpresas(data ?? [])
    })
  }, [ativo])
  return empresas
}

/**
 * Marca da empresa. A logo responde "onde eu estou?" mais rápido que o nome
 * escrito — mas as artes são coloridas e com fundo transparente, então vão
 * sobre um chip BRANCO. A da AI Start é azul e amarela: direto no azul da
 * sidebar, o "ai" praticamente sumiria.
 * Sem logo cadastrada, cai na inicial — nunca num espaço vazio.
 */
export function MarcaEmpresa({ empresa, altura = 22, soInicial = false }) {
  const [falhou, setFalhou] = useState(false)
  if (empresa?.logo_url && !falhou && !soInicial) {
    return (
      <span style={{
        height: altura, display: 'inline-flex', alignItems: 'center', flexShrink: 0,
        background: '#FFFFFF', borderRadius: 6, padding: `0 ${Math.round(altura * 0.3)}px`,
      }}>
        <img src={empresa.logo_url} alt={empresa.nome}
             onError={() => setFalhou(true)}
             style={{ height: altura * 0.52, width: 'auto', objectFit: 'contain', display: 'block' }} />
      </span>
    )
  }
  return (
    <span style={{
      width: altura, height: altura, borderRadius: 6, flexShrink: 0, background: '#FFFFFF',
      color: '#2222FF', fontSize: altura * 0.5, fontWeight: 800,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>{(empresa?.nome ?? '?').trim().charAt(0).toUpperCase()}</span>
  )
}

export async function trocarPara(id, nome) {
  const { error } = await supabase.rpc('trocar_empresa', { p_empresa: id })
  if (error) { toast.error('Não consegui trocar de empresa: ' + error.message); return }
  toast.success(`Entrando em ${nome}…`)
  // Recarrega tudo: ver nota no topo do arquivo.
  setTimeout(() => window.location.reload(), 350)
}

/** Versão compacta para a sidebar. `col` = menu recolhido (só a inicial). */
export default function TrocarEmpresa({ col = false }) {
  const empresas = useEmpresas()
  const [aberto, setAberto] = useState(false)
  const [pos, setPos] = useState(null)
  const gatilho = useRef(null)
  const painel = useRef(null)

  const ativa = empresas.find((e) => e.ativa)

  useEffect(() => {
    if (!aberto) return
    // O painel vive num PORTAL no body, então ele NÃO está dentro do gatilho.
    // Sem checar os dois, o mousedown em cima de uma empresa era lido como
    // clique fora: o painel desmontava entre o mousedown e o mouseup, e o
    // clique nunca chegava a acontecer. Parecia que o botão estava morto.
    const fora = (e) => {
      if (gatilho.current?.contains(e.target)) return
      if (painel.current?.contains(e.target)) return
      setAberto(false)
    }
    const esc = (e) => { if (e.key === 'Escape') setAberto(false) }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc) }
  }, [aberto])

  // Uma empresa só: não há o que trocar, e um seletor morto só ocupa espaço.
  if (empresas.length < 2) return null

  function abrir() {
    const r = gatilho.current.getBoundingClientRect()
    setPos({ left: col ? r.right + 8 : r.left, top: r.bottom + 6, width: col ? 240 : r.width })
    setAberto(true)
  }

  return (
    <div style={{ padding: col ? '10px 6px 0' : '10px 12px 0' }}>
      <button ref={gatilho} onClick={abrir} title={`Empresa ativa: ${ativa?.nome ?? '—'}`}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: col ? 0 : 8,
          justifyContent: col ? 'center' : 'space-between',
          padding: col ? '7px 0' : '7px 10px', borderRadius: 10, cursor: 'pointer',
          border: '1px solid rgba(255,255,255,0.22)', background: 'rgba(255,255,255,0.12)',
          color: '#FFFFFF', font: 'inherit', textAlign: 'left',
        }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          {/* Menu recolhido tem ~56px úteis: a logo da AI Start é um wordmark
              deitado e não cabe. Ali vale a inicial. */}
          <MarcaEmpresa empresa={ativa} altura={col ? 20 : 24} soInicial={col} />
          {/* Com logo, ela JÁ é o nome — repetir em texto ao lado é ruído. */}
          {!col && !ativa?.logo_url && (
            <span style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {ativa?.nome ?? 'escolher empresa'}
            </span>
          )}
        </span>
        {!col && (
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, opacity: .7 }}>
            <path d="M8 9l4-4 4 4M16 15l-4 4-4-4" />
          </svg>
        )}
      </button>

      {aberto && pos && createPortal(
        <div ref={painel} style={{
          position: 'fixed', left: pos.left, top: pos.top, width: pos.width, zIndex: 1000,
          background: '#FFFFFF', border: '1px solid #E3E9F3', borderRadius: 14, padding: 6,
          boxShadow: '0 18px 48px rgba(31,56,100,.26)', maxHeight: 320, overflowY: 'auto',
        }}>
          <div style={{ fontSize: 9.5, fontWeight: 700, letterSpacing: '.08em', textTransform: 'uppercase',
                        color: '#8895AC', padding: '6px 8px 4px' }}>
            ver os dados de
          </div>
          {empresas.map((e) => (
            <button key={e.id} onClick={() => { setAberto(false); if (!e.ativa) trocarPara(e.id, e.nome) }}
              style={{
                width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 8px',
                borderRadius: 9, border: 'none', cursor: e.ativa ? 'default' : 'pointer',
                background: e.ativa ? '#EEF2FF' : 'transparent', font: 'inherit', textAlign: 'left',
              }}
              onMouseEnter={(ev) => { if (!e.ativa) ev.currentTarget.style.background = '#F3F6FC' }}
              onMouseLeave={(ev) => { if (!e.ativa) ev.currentTarget.style.background = 'transparent' }}>
              <span style={{ border: '1px solid #E3E9F3', borderRadius: 7, display: 'inline-flex', flexShrink: 0 }}>
                <MarcaEmpresa empresa={e} altura={22} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: '#0F1B2D',
                               whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.nome}</span>
                <span style={{ fontSize: 11, color: '#8895AC' }}>
                  {e.usuarios} {e.usuarios === 1 ? 'usuário' : 'usuários'}
                </span>
              </span>
              {e.ativa && (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#2222FF"
                     strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
              )}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </div>
  )
}
