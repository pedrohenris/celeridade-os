/**
 * CelerBoards.jsx — Galeria de Celeridade Boards (estilo Google Docs)
 * - Linha superior: templates / criar novo
 * - Lista de quadros recentes em grid
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { fmtData } from '../lib/formatters'
import { toast } from '../lib/toast'
import Modal from '../components/Modal.jsx'
import { IconPlus, IconSearch, IconBoard } from '../components/Icons.jsx'
import { useAuth } from '../hooks/useAuth.jsx'

const TEMPLATES = [
  { key: 'blank',      titulo: 'Em branco',         emoji: '＋',  bg: 'linear-gradient(135deg,#2222FF,#7C3CFF)', desc: 'Comece do zero' },
  { key: 'brainstorm', titulo: 'Brainstorm',        emoji: '💡',  bg: '#FEF08A', desc: 'Captura de ideias com sticky notes' },
  { key: 'kanban',     titulo: 'Kanban',            emoji: '📋',  bg: '#BAE6FD', desc: 'A fazer / Fazendo / Feito' },
  { key: 'mindmap',    titulo: 'Mapa mental',       emoji: '🧠',  bg: '#DDD6FE', desc: 'Conceito central + ramificações' },
  { key: 'roadmap',    titulo: 'Roadmap',           emoji: '🗺️',  bg: '#BBF7D0', desc: 'Linha do tempo de iniciativas' },
  { key: 'flow',       titulo: 'Fluxograma',        emoji: '🔀',  bg: '#FBCFE8', desc: 'Diagrama de processo' },
]

const TEMPLATE_OBJECTS = {
  blank: [],
  brainstorm: [
    { id: 'b1', type: 'text', x: 40, y: 40, text: '💡 Brainstorm', fontSize: 26, fill: '#11121A' },
    { id: 'b2', type: 'sticky', x: 60,  y: 110, w: 160, h: 120, fill: '#FEF08A', text: 'Ideia 1...' },
    { id: 'b3', type: 'sticky', x: 240, y: 110, w: 160, h: 120, fill: '#BAE6FD', text: 'Ideia 2...' },
    { id: 'b4', type: 'sticky', x: 420, y: 110, w: 160, h: 120, fill: '#BBF7D0', text: 'Ideia 3...' },
  ],
  kanban: [
    { id: 'k1', type: 'text', x: 40,  y: 30, text: 'A FAZER',  fontSize: 18, fill: '#72758A' },
    { id: 'k2', type: 'text', x: 240, y: 30, text: 'FAZENDO',  fontSize: 18, fill: '#2222FF' },
    { id: 'k3', type: 'text', x: 440, y: 30, text: 'FEITO',    fontSize: 18, fill: '#19C37D' },
    { id: 'k4', type: 'rect', x: 30,  y: 60, w: 190, h: 400, stroke: '#E8E9F2', strokeWidth: 2, fill: '#F6F7FB15' },
    { id: 'k5', type: 'rect', x: 230, y: 60, w: 190, h: 400, stroke: '#E8E9F2', strokeWidth: 2, fill: '#EFF6FF15' },
    { id: 'k6', type: 'rect', x: 430, y: 60, w: 190, h: 400, stroke: '#E8E9F2', strokeWidth: 2, fill: '#F0FDF415' },
  ],
  mindmap: [
    { id: 'm1', type: 'circle', x: 400, y: 250, r: 70, stroke: '#2222FF', strokeWidth: 3, fill: '#2222FF15' },
    { id: 'm2', type: 'text',   x: 365, y: 240, text: 'Tópico', fontSize: 18, fill: '#11121A' },
    { id: 'm3', type: 'circle', x: 200, y: 120, r: 45, stroke: '#7C3CFF', strokeWidth: 2, fill: '#7C3CFF15' },
    { id: 'm4', type: 'circle', x: 600, y: 120, r: 45, stroke: '#19C37D', strokeWidth: 2, fill: '#19C37D15' },
    { id: 'm5', type: 'circle', x: 200, y: 380, r: 45, stroke: '#FFD000', strokeWidth: 2, fill: '#FFD00015' },
    { id: 'm6', type: 'circle', x: 600, y: 380, r: 45, stroke: '#FF4D6D', strokeWidth: 2, fill: '#FF4D6D15' },
  ],
  roadmap: [
    { id: 'r1', type: 'text', x: 40, y: 30, text: '🗺️ Roadmap', fontSize: 22, fill: '#11121A' },
    { id: 'r2', type: 'rect', x: 40,  y: 80, w: 180, h: 60, stroke: '#2222FF', strokeWidth: 2, fill: '#EFF6FF', cornerRadius: 6 },
    { id: 'r3', type: 'rect', x: 230, y: 80, w: 180, h: 60, stroke: '#7C3CFF', strokeWidth: 2, fill: '#F5F3FF', cornerRadius: 6 },
    { id: 'r4', type: 'rect', x: 420, y: 80, w: 180, h: 60, stroke: '#19C37D', strokeWidth: 2, fill: '#F0FDF4', cornerRadius: 6 },
    { id: 'r5', type: 'text', x: 60,  y: 100, text: 'Q2', fontSize: 16, fill: '#2222FF' },
    { id: 'r6', type: 'text', x: 250, y: 100, text: 'Q3', fontSize: 16, fill: '#7C3CFF' },
    { id: 'r7', type: 'text', x: 440, y: 100, text: 'Q4', fontSize: 16, fill: '#19C37D' },
  ],
  flow: [
    { id: 'f1', type: 'rect',   x: 100, y: 60, w: 120, h: 50, stroke: '#19C37D', strokeWidth: 2, fill: '#F0FDF4' },
    { id: 'f2', type: 'text',   x: 130, y: 75, text: 'Início', fontSize: 14, fill: '#19C37D' },
    { id: 'f3', type: 'rect',   x: 100, y: 180, w: 120, h: 50, stroke: '#2222FF', strokeWidth: 2, fill: '#EFF6FF' },
    { id: 'f4', type: 'text',   x: 125, y: 195, text: 'Processo', fontSize: 14, fill: '#2222FF' },
    { id: 'f5', type: 'circle', x: 160, y: 320, r: 30, stroke: '#FF4D6D', strokeWidth: 2, fill: '#FEF2F2' },
    { id: 'f6', type: 'text',   x: 135, y: 312, text: 'Fim', fontSize: 14, fill: '#FF4D6D' },
  ],
}

export default function CelerBoards() {
  const navigate = useNavigate()
  const { user, isPrivileged } = useAuth()
  const [boards, setBoards]       = useState([])
  const [projetos, setProjetos]   = useState([])
  const [loading, setLoading]     = useState(true)
  const [busca, setBusca]         = useState('')
  const [filtroProj, setFiltroProj] = useState('todos')
  const [novoModal, setNovoModal] = useState({ open: false, templateKey: null })

  useEffect(() => { if (user) load() }, [user?.id])

  async function load() {
    setLoading(true)
    const [{ data: bs }, { data: ps }] = await Promise.all([
      supabase.from('miro_boards').select('*').order('updated_at', { ascending: false }),
      supabase.from('projetos').select('id, nome'),
    ])
    setBoards(bs ?? [])
    setProjetos(ps ?? [])
    setLoading(false)
  }

  async function criarBoard(template, titulo, projetoId) {
    const objects = TEMPLATE_OBJECTS[template] ?? []
    const { data, error } = await supabase
      .from('miro_boards')
      .insert({
        titulo: titulo || 'Quadro sem título',
        projeto_id: projetoId || null,
        canvas_data: { elements: [], appState: {}, files: {} },
        created_by: user?.id ?? null,
      })
      .select()
      .single()
    if (error) { toast.error('Erro ao criar quadro: ' + error.message); return }
    navigate(`/celeridade-boards/${data.id}`)
  }

  async function duplicarBoard(b) {
    const { data, error } = await supabase
      .from('miro_boards')
      .insert({
        titulo: `${b.titulo} (cópia)`,
        projeto_id: b.projeto_id,
        canvas_data: b.canvas_data,
      })
      .select().single()
    if (!error) load()
  }

  async function excluirBoard(id) {
    if (!confirm('Excluir este quadro? Esta ação não pode ser desfeita.')) return
    await supabase.from('miro_boards').delete().eq('id', id)
    setBoards((prev) => prev.filter((b) => b.id !== id))
  }

  const projetoNome = (id) => projetos.find((p) => p.id === id)?.nome

  const boardsFiltrados = boards.filter((b) => {
    if (filtroProj === 'standalone' && b.projeto_id) return false
    if (filtroProj !== 'todos' && filtroProj !== 'standalone' && b.projeto_id !== filtroProj) return false
    if (busca && !b.titulo?.toLowerCase().includes(busca.toLowerCase())) return false
    return true
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="font-display font-bold text-xl flex items-center gap-2"><span className="text-purple"><IconBoard width={20} height={20} /></span> Celeridade Boards</h2>
        <p className="text-sm text-gray mt-1">
          {isPrivileged
            ? 'Quadros visuais para brainstorm, planejamento e diagramas. Crie avulsos ou vincule a projetos.'
            : 'Seus quadros visuais pessoais. Crie brainstorms, kanbans e mapas mentais.'}
        </p>
      </div>

      {/* Templates */}
      <div className="card p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display font-bold text-[14px]">Iniciar um novo quadro</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {TEMPLATES.map((t) => (
            <button
              key={t.key}
              onClick={() => setNovoModal({ open: true, templateKey: t.key })}
              className="text-left hover:scale-[1.02] transition-transform"
            >
              <div
                className="rounded-card border border-border h-32 flex items-center justify-center text-4xl mb-2 transition-all hover:border-blue hover:shadow-card-hover"
                style={{ background: t.bg }}
              >
                {t.emoji}
              </div>
              <div className="font-display font-bold text-[13px] text-white">{t.titulo}</div>
              <div className="text-[11px] text-gray line-clamp-1">{t.desc}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Filtros */}
      <div className="card p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 bg-surface-2 rounded-pill px-3.5 py-1.5 border border-border flex-1 min-w-[220px]">
          <IconSearch width={14} height={14} />
          <input
            placeholder="Buscar quadros…"
            className="bg-transparent outline-none text-[13px] placeholder:text-gray w-full"
            style={{ color: '#11121A' }}
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="label-uppercase mr-1">Projeto:</span>
          <FilterPill label="Todos"    active={filtroProj === 'todos'}      onClick={() => setFiltroProj('todos')} />
          <FilterPill label="Avulsos"  active={filtroProj === 'standalone'} onClick={() => setFiltroProj('standalone')} />
          {projetos.map((p) => (
            <FilterPill
              key={p.id}
              label={p.nome}
              active={filtroProj === p.id}
              onClick={() => setFiltroProj(p.id)}
            />
          ))}
        </div>
      </div>

      {/* Lista de quadros */}
      <section>
        <h3 className="font-display font-bold text-[14px] mb-3">
          Quadros recentes
          <span className="text-gray font-normal ml-2 text-[12px]">({boardsFiltrados.length})</span>
        </h3>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {[0,1,2,3,4].map((i) => <div key={i} className="card h-44 animate-pulse" />)}
          </div>
        ) : boardsFiltrados.length === 0 ? (
          <div className="card p-10 text-center">
            <div className="text-4xl mb-2">🎨</div>
            <p className="text-sm text-gray">Nenhum quadro ainda. Escolha um template acima para começar.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {boardsFiltrados.map((b) => (
              <BoardCard
                key={b.id}
                board={b}
                projetoNome={projetoNome(b.projeto_id)}
                onOpen={() => navigate(`/celeridade-boards/${b.id}`)}
                onDuplicate={() => duplicarBoard(b)}
                onDelete={() => excluirBoard(b.id)}
              />
            ))}
          </div>
        )}
      </section>

      <NovoBoardModal
        open={novoModal.open}
        templateKey={novoModal.templateKey}
        projetos={projetos}
        onClose={() => setNovoModal({ open: false, templateKey: null })}
        onCriar={criarBoard}
      />
    </div>
  )
}

function FilterPill({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`badge transition-colors border ${
        active ? 'bg-blue text-surface border-blue' : 'bg-surface-2 text-gray border-border hover:text-white'
      }`}
    >{label}</button>
  )
}

function BoardCard({ board, projetoNome, onOpen, onDuplicate, onDelete }) {
  const objCount = board.canvas_data?.elements?.length ?? board.canvas_data?.objects?.length ?? 0
  const corHash = (board.id?.charCodeAt(0) ?? 0) % 6
  const bgs = ['#EFF6FF','#F5F3FF','#F0FDF4','#FFFBEB','#FEF2F2','#F0F9FF']
  const emojis = ['📋','💡','🧠','🗺️','🎨','✏️']

  return (
    <div className="card overflow-hidden group hover:border-blue/40 hover:shadow-card-hover transition-all">
      <button
        onClick={onOpen}
        className="block w-full h-32 flex items-center justify-center text-5xl border-b border-border"
        style={{ background: bgs[corHash] }}
      >
        {emojis[corHash]}
      </button>
      <div className="p-3">
        <div className="font-display font-bold text-[13px] text-white truncate" title={board.titulo}>
          {board.titulo || 'Sem título'}
        </div>
        <div className="flex items-center justify-between mt-1.5">
          <div className="text-[10px] text-gray truncate flex-1 min-w-0">
            {projetoNome ? (
              <span className="text-blue">📁 {projetoNome}</span>
            ) : (
              <span>Avulso</span>
            )} · {objCount} {objCount === 1 ? 'item' : 'itens'}
          </div>
          <div className="text-[10px] text-gray ml-2">{fmtData(board.updated_at)}</div>
        </div>
        {/* Ações */}
        <div className="flex gap-1 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <button
            onClick={onOpen}
            className="flex-1 text-[10px] py-1 rounded-input border border-border text-gray hover:text-blue hover:border-blue"
          >Abrir</button>
          <button
            onClick={onDuplicate}
            className="text-[10px] px-2 py-1 rounded-input border border-border text-gray hover:text-white"
            title="Duplicar"
          >⎘</button>
          <button
            onClick={onDelete}
            className="text-[10px] px-2 py-1 rounded-input border border-border text-gray hover:text-red"
            title="Excluir"
          >✕</button>
        </div>
      </div>
    </div>
  )
}

function NovoBoardModal({ open, templateKey, projetos, onClose, onCriar }) {
  const [titulo, setTitulo]     = useState('')
  const [projetoId, setProjeto] = useState('')

  useEffect(() => {
    if (open) { setTitulo(''); setProjeto('') }
  }, [open])

  const template = TEMPLATES.find((t) => t.key === templateKey)

  return (
    <Modal open={open} onClose={onClose} title={`Novo quadro · ${template?.titulo ?? ''}`} size="md">
      <div className="space-y-3">
        <div
          className="rounded-card border border-border h-24 flex items-center justify-center text-4xl"
          style={{ background: template?.bg }}
        >
          {template?.emoji}
        </div>

        <div>
          <label className="label-uppercase">Título do quadro</label>
          <input
            autoFocus
            className="input mt-1"
            placeholder="Ex: Planejamento Q3, Brainstorm IGNITE…"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
          />
        </div>

        <div>
          <label className="label-uppercase">Vincular a projeto (opcional)</label>
          <select className="input mt-1" value={projetoId} onChange={(e) => setProjeto(e.target.value)}>
            <option value="">— Avulso (sem projeto) —</option>
            {projetos.map((p) => (
              <option key={p.id} value={p.id}>{p.nome}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-2 justify-end pt-2">
          <button className="btn-secondary" onClick={onClose}>Cancelar</button>
          <button
            className="btn-primary"
            onClick={() => onCriar(templateKey, titulo, projetoId)}
            disabled={!titulo.trim()}
          >
            <IconPlus width={14} height={14} /> Criar quadro
          </button>
        </div>
      </div>
    </Modal>
  )
}
