/**
 * CelerBoardDetalhe.jsx — Visualização full-screen de um Celeridade Board
 */
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, useParams, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'

const ExcalidrawBoard = lazy(() => import('../components/miroBoard/ExcalidrawBoard.jsx'))

export default function CelerBoardDetalhe() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [board, setBoard]         = useState(null)
  const [projetos, setProjetos]   = useState([])
  const [loading, setLoading]     = useState(true)
  const [editTitulo, setEditTitulo] = useState(false)
  const [titulo, setTitulo]       = useState('')

  useEffect(() => { load() }, [id])

  async function load() {
    setLoading(true)
    const [{ data: b }, { data: ps }] = await Promise.all([
      supabase.from('miro_boards').select('*').eq('id', id).maybeSingle(),
      supabase.from('projetos').select('id, nome'),
    ])
    setBoard(b)
    setTitulo(b?.titulo ?? '')
    setProjetos(ps ?? [])
    setLoading(false)
  }

  async function salvarTitulo() {
    if (titulo.trim() === board.titulo) { setEditTitulo(false); return }
    await supabase.from('miro_boards').update({ titulo: titulo.trim() }).eq('id', id)
    setBoard((b) => ({ ...b, titulo: titulo.trim() }))
    setEditTitulo(false)
  }

  async function vincularProjeto(projetoId) {
    await supabase.from('miro_boards').update({ projeto_id: projetoId || null }).eq('id', id)
    setBoard((b) => ({ ...b, projeto_id: projetoId || null }))
  }

  async function excluirBoard() {
    if (!confirm('Excluir este quadro? Esta ação não pode ser desfeita.')) return
    await supabase.from('miro_boards').delete().eq('id', id)
    navigate('/celeridade-boards')
  }

  if (loading) return <div className="card p-10 text-center text-gray text-sm">Carregando…</div>
  if (!board) return (
    <div className="card p-10 text-center">
      <h3 className="font-display font-bold text-lg">Quadro não encontrado</h3>
      <Link to="/celeridade-boards" className="btn-secondary mt-4 inline-flex">Voltar para galeria</Link>
    </div>
  )

  const projetoNome = projetos.find((p) => p.id === board.projeto_id)?.nome

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <Link to="/celeridade-boards" className="text-[11px] text-gray hover:text-white uppercase tracking-widest">
          ← Celeridade Boards
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-2">
          <div className="flex-1 min-w-0">
            {editTitulo ? (
              <input
                autoFocus
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                onBlur={salvarTitulo}
                onKeyDown={(e) => e.key === 'Enter' && salvarTitulo()}
                className="input text-2xl font-display font-bold"
                style={{ padding: '6px 10px' }}
              />
            ) : (
              <h2
                onClick={() => setEditTitulo(true)}
                className="font-display font-bold text-2xl cursor-text hover:text-blue transition-colors"
                title="Clique para editar"
              >
                {board.titulo || 'Sem título'}
              </h2>
            )}
            <div className="flex items-center gap-3 mt-1 text-[12px] text-gray flex-wrap">
              <select
                value={board.projeto_id ?? ''}
                onChange={(e) => vincularProjeto(e.target.value)}
                className="bg-surface-2 border border-border rounded-pill px-3 py-0.5 text-[11px]"
                style={{ color: '#11121A' }}
              >
                <option value="">📌 Avulso</option>
                {projetos.map((p) => (
                  <option key={p.id} value={p.id}>📁 {p.nome}</option>
                ))}
              </select>
              <span>{board.canvas_data?.elements?.length ?? board.canvas_data?.objects?.length ?? 0} elementos</span>
              {board.updated_at && (
                <span>Atualizado em {new Date(board.updated_at).toLocaleString('pt-BR')}</span>
              )}
            </div>
          </div>
          <button
            onClick={excluirBoard}
            className="text-[12px] px-3 py-1.5 rounded-input border border-red/40 text-red hover:bg-red/10 font-semibold"
          >
            🗑 Excluir quadro
          </button>
        </div>
      </div>

      {/* Canvas */}
      <Suspense fallback={<div className="card p-10 text-center text-gray text-sm">Carregando canvas…</div>}>
        <ExcalidrawBoard boardId={id} />
      </Suspense>
    </div>
  )
}
