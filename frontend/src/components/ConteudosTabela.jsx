import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import CanalIcon from './CanalIcon.jsx'
import { IconPlus, IconSearch } from './Icons.jsx'

const STATUS_CLS = {
  ideia:    'bg-white/10 text-gray',
  roteiro:  'bg-blue/15 text-blue-light',
  producao: 'bg-yellow/15 text-yellow',
  revisao:  'bg-orange-500/20 text-orange-400',
  agendado: 'bg-purple-500/20 text-purple-400',
  postado:  'bg-green/15 text-green',
}

const TIPO_CLS = {
  post:      'bg-blue/15 text-blue-light',
  video:     'bg-red/15 text-red',
  carrossel: 'bg-yellow/15 text-yellow',
  reel:      'bg-green/15 text-green',
  artigo:    'bg-white/10 text-gray',
}

const fmtData = (iso) => iso ? new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: '2-digit' }) : '—'

const CANAIS  = ['todos', 'instagram', 'linkedin', 'youtube', 'tiktok', 'blog']
const STATUSES = ['todos', 'ideia', 'roteiro', 'producao', 'revisao', 'agendado', 'postado']
const TIPOS   = ['todos', 'post', 'carrossel', 'reel', 'video', 'artigo']

export default function ConteudosTabela({ onRowClick, onNovoClick, refreshKey }) {
  const [conteudos, setConteudos] = useState([])
  const [loading, setLoading]     = useState(true)
  const [busca, setBusca]         = useState('')
  const [filtroCanal, setFiltroCanal]   = useState('todos')
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [filtroTipo, setFiltroTipo]     = useState('todos')
  const [sortField, setSortField]       = useState('created_at')
  const [sortDir, setSortDir]           = useState('desc')

  useEffect(() => { load() }, [refreshKey])

  async function load() {
    setLoading(true)
    const { data } = await supabase
      .from('conteudos')
      .select('id, titulo, tipo, canal, pilar, status, data_publicacao, kpi_alcance, kpi_engajamento, created_at')
      .order('created_at', { ascending: false })
    setLoading(false)
    setConteudos(data ?? [])
  }

  const filtered = useMemo(() => {
    let list = [...conteudos]
    const q = busca.trim().toLowerCase()
    if (q) list = list.filter(c => (c.titulo ?? '').toLowerCase().includes(q))
    if (filtroCanal  !== 'todos') list = list.filter(c => c.canal  === filtroCanal)
    if (filtroStatus !== 'todos') list = list.filter(c => c.status === filtroStatus)
    if (filtroTipo   !== 'todos') list = list.filter(c => c.tipo   === filtroTipo)

    list.sort((a, b) => {
      let va = a[sortField], vb = b[sortField]
      if (va == null) va = ''
      if (vb == null) vb = ''
      if (va < vb) return sortDir === 'asc' ? -1 : 1
      if (va > vb) return sortDir === 'asc' ? 1 : -1
      return 0
    })
    return list
  }, [conteudos, busca, filtroCanal, filtroStatus, filtroTipo, sortField, sortDir])

  function toggleSort(field) {
    if (sortField === field) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortField(field); setSortDir('asc') }
  }

  const SortIcon = ({ field }) => sortField === field
    ? <span className="text-blue-light">{sortDir === 'asc' ? '↑' : '↓'}</span>
    : <span className="text-gray/40">↕</span>

  return (
    <div className="space-y-3">
      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-2 bg-surface-2 rounded-pill px-3 py-1.5 border border-border flex-1 min-w-[200px]">
          <IconSearch width={13} height={13} />
          <input
            value={busca}
            onChange={e => setBusca(e.target.value)}
            placeholder="Buscar conteúdo…"
            className="bg-transparent outline-none text-[13px] placeholder:text-gray w-full"
          />
        </div>

        <select className="input py-1.5 text-[12px]" value={filtroCanal} onChange={e => setFiltroCanal(e.target.value)}>
          {CANAIS.map(c => <option key={c} value={c}>{c === 'todos' ? 'Canal: todos' : c}</option>)}
        </select>
        <select className="input py-1.5 text-[12px]" value={filtroStatus} onChange={e => setFiltroStatus(e.target.value)}>
          {STATUSES.map(s => <option key={s} value={s}>{s === 'todos' ? 'Status: todos' : s}</option>)}
        </select>
        <select className="input py-1.5 text-[12px]" value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}>
          {TIPOS.map(t => <option key={t} value={t}>{t === 'todos' ? 'Tipo: todos' : t}</option>)}
        </select>

        <button className="btn-primary py-1.5 text-[12px]" onClick={onNovoClick}>
          <IconPlus width={13} height={13} /> Novo
        </button>
      </div>

      {/* Tabela */}
      {loading ? (
        <div className="card h-60 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="card p-10 text-center text-sm text-gray">Nenhum conteúdo encontrado.</div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-[12px]">
            <thead className="bg-surface-2 text-gray">
              <tr>
                <th className="text-left px-4 py-2.5 label-uppercase font-normal cursor-pointer hover:text-white" onClick={() => toggleSort('titulo')}>
                  Título <SortIcon field="titulo" />
                </th>
                <th className="text-left px-3 py-2.5 label-uppercase font-normal">Canal</th>
                <th className="text-left px-3 py-2.5 label-uppercase font-normal">Tipo</th>
                <th className="text-left px-3 py-2.5 label-uppercase font-normal">Pilar</th>
                <th className="text-left px-3 py-2.5 label-uppercase font-normal cursor-pointer hover:text-white" onClick={() => toggleSort('status')}>
                  Status <SortIcon field="status" />
                </th>
                <th className="text-left px-3 py-2.5 label-uppercase font-normal cursor-pointer hover:text-white" onClick={() => toggleSort('data_publicacao')}>
                  Data <SortIcon field="data_publicacao" />
                </th>
                <th className="text-right px-3 py-2.5 label-uppercase font-normal cursor-pointer hover:text-white" onClick={() => toggleSort('kpi_alcance')}>
                  Alcance <SortIcon field="kpi_alcance" />
                </th>
                <th className="text-right px-3 py-2.5 label-uppercase font-normal cursor-pointer hover:text-white" onClick={() => toggleSort('kpi_engajamento')}>
                  Eng. <SortIcon field="kpi_engajamento" />
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(c => (
                <tr
                  key={c.id}
                  onClick={() => onRowClick?.(c)}
                  className="border-t border-border hover:bg-surface-2/60 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-2.5 text-white font-medium max-w-[240px] truncate">{c.titulo}</td>
                  <td className="px-3 py-2.5">
                    {c.canal ? <CanalIcon canal={c.canal} size={16} /> : <span className="text-gray">—</span>}
                  </td>
                  <td className="px-3 py-2.5">
                    {c.tipo
                      ? <span className={`badge text-[10px] capitalize ${TIPO_CLS[c.tipo] ?? 'bg-white/10 text-gray'}`}>{c.tipo}</span>
                      : <span className="text-gray">—</span>}
                  </td>
                  <td className="px-3 py-2.5 text-gray">{c.pilar ?? '—'}</td>
                  <td className="px-3 py-2.5">
                    <span className={`badge text-[10px] capitalize ${STATUS_CLS[c.status] ?? 'bg-white/10 text-gray'}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-gray whitespace-nowrap">{fmtData(c.data_publicacao)}</td>
                  <td className="px-3 py-2.5 text-right text-white">{c.kpi_alcance ? c.kpi_alcance.toLocaleString('pt-BR') : '—'}</td>
                  <td className="px-3 py-2.5 text-right text-white">{c.kpi_engajamento ? c.kpi_engajamento.toLocaleString('pt-BR') : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="px-4 py-2 bg-surface-2 border-t border-border text-[11px] text-gray">
            {filtered.length} de {conteudos.length} conteúdos
          </div>
        </div>
      )}
    </div>
  )
}
