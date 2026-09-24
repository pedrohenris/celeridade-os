/**
 * GlobalSearch.jsx — Modal de busca global (⌘K / Ctrl+K)
 * Busca simultânea em: Leads, Tasks, Projetos, Prospects, Conteúdos, Memória
 */
import { useEffect, useRef, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { IconCRM, IconTarefas, IconProjects, IconProspect, IconMarketing, IconContexto, IconSearch } from './Icons.jsx'

const MODULES = [
  {
    key: 'leads',
    label: 'Leads',
    Icon: IconCRM,
    color: '#2222FF',
    query: async (q) => {
      const { data } = await supabase.from('leads').select('id, nome, empresa, status')
        .or(`nome.ilike.%${q}%,empresa.ilike.%${q}%,email.ilike.%${q}%`)
        .limit(5)
      return (data ?? []).map(r => ({
        id: r.id, title: r.nome,
        sub: [r.empresa, r.status].filter(Boolean).join(' · '),
        link: '/crm', module: 'Leads',
      }))
    },
  },
  {
    key: 'tasks',
    label: 'Tarefas',
    Icon: IconTarefas,
    color: '#19C37D',
    query: async (q) => {
      const { data } = await supabase.from('tasks').select('id, titulo, status, tipo')
        .ilike('titulo', `%${q}%`).limit(5)
      return (data ?? []).map(r => ({
        id: r.id, title: r.titulo,
        sub: r.status,
        link: '/tarefas', module: 'Tarefas',
      }))
    },
  },
  {
    key: 'projetos',
    label: 'Projetos',
    Icon: IconProjects,
    color: '#7C3CFF',
    query: async (q) => {
      const { data } = await supabase.from('projetos').select('id, nome, cliente, status, categoria')
        .or(`nome.ilike.%${q}%,cliente.ilike.%${q}%`).limit(5)
      // A busca acha projetos e serviços juntos; o link leva para a aba certa.
      return (data ?? []).map(r => {
        const servico = r.categoria === 'servico'
        return {
          id: r.id, title: r.nome,
          sub: [r.cliente, r.status].filter(Boolean).join(' · '),
          link: `${servico ? '/servicos' : '/projetos'}/${r.id}`,
          module: servico ? 'Serviços' : 'Projetos',
        }
      })
    },
  },
  {
    key: 'prospects',
    label: 'Prospecção',
    Icon: IconProspect,
    color: '#FFD000',
    query: async (q) => {
      const { data } = await supabase.from('prospects').select('id, nome, empresa, segmento')
        .or(`nome.ilike.%${q}%,empresa.ilike.%${q}%`).limit(5)
      return (data ?? []).map(r => ({
        id: r.id, title: r.nome,
        sub: [r.empresa, r.segmento].filter(Boolean).join(' · '),
        link: '/prospeccao', module: 'Prospecção',
      }))
    },
  },
  {
    key: 'conteudos',
    label: 'Conteúdos',
    Icon: IconMarketing,
    color: '#14B8A6',
    query: async (q) => {
      const { data } = await supabase.from('conteudos').select('id, titulo, canal, status')
        .ilike('titulo', `%${q}%`).limit(5)
      return (data ?? []).map(r => ({
        id: r.id, title: r.titulo,
        sub: [r.canal, r.status].filter(Boolean).join(' · '),
        link: '/marketing', module: 'Marketing',
      }))
    },
  },
  {
    key: 'memoria',
    label: 'Memória',
    Icon: IconContexto,
    color: '#FF4D6D',
    query: async (q) => {
      const { data } = await supabase.from('eventos').select('id, titulo, tipo')
        .ilike('titulo', `%${q}%`).limit(4)
      return (data ?? []).map(r => ({
        id: r.id, title: r.titulo,
        sub: r.tipo, link: '/memoria', module: 'Memória',
      }))
    },
  },
]

export default function GlobalSearch({ open, onClose }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [activeIdx, setActiveIdx] = useState(0)
  const inputRef = useRef(null)
  const navigate = useNavigate()

  // Focus input quando abre
  useEffect(() => {
    if (open) {
      setQuery(''); setResults([]); setActiveIdx(0)
      setTimeout(() => inputRef.current?.focus(), 60)
    }
  }, [open])

  const search = useCallback(async (q) => {
    if (!q.trim()) { setResults([]); return }
    setLoading(true)
    const allResults = await Promise.all(MODULES.map(m => m.query(q).catch(() => [])))
    const flat = allResults.flat().filter(Boolean)
    setResults(flat)
    setActiveIdx(0)
    setLoading(false)
  }, [])

  useEffect(() => {
    const t = setTimeout(() => search(query), 250)
    return () => clearTimeout(t)
  }, [query, search])

  function go(item) {
    navigate(item.link)
    onClose()
  }

  function handleKey(e) {
    if (e.key === 'Escape') { onClose(); return }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, results.length - 1)); return }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx(i => Math.max(i - 1, 0)); return }
    if (e.key === 'Enter' && results[activeIdx]) { go(results[activeIdx]) }
  }

  if (!open) return null

  const grouped = MODULES.map(m => ({
    ...m,
    items: results.filter(r => r.module === m.label),
  })).filter(g => g.items.length > 0)

  return (
    <div
      className="fixed inset-0 z-[200] flex items-start justify-center pt-[12vh] px-4"
      style={{ background: 'rgba(20,27,46,0.50)', backdropFilter: 'blur(4px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl glass-strong rounded-2xl overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Input */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E3E9F3]">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Buscar leads, tarefas, projetos, prospects, conteúdos…"
            className="flex-1 outline-none text-[15px] bg-transparent text-[#11121A] placeholder:text-gray"
            style={{ color: '#11121A', WebkitTextFillColor: '#11121A' }}
          />
          {loading && (
            <div className="w-4 h-4 rounded-full border-2 border-blue border-t-transparent animate-spin" />
          )}
          <kbd className="text-[11px] px-2 py-0.5 rounded border border-[#E3E9F3] bg-[#F4F6FA] text-gray">Esc</kbd>
        </div>

        {/* Resultados */}
        <div className="max-h-[60vh] overflow-y-auto">
          {query.trim() === '' ? (
            <div className="py-12 text-center text-gray text-[13px]">
              <div className="flex justify-center mb-3 text-gray/40"><IconSearch width={30} height={30} /></div>
              <div>Digite para buscar em todos os módulos</div>
              <div className="text-[11px] mt-2 text-gray/70">Leads · Tarefas · Projetos · Prospecção · Marketing · Memória</div>
            </div>
          ) : grouped.length === 0 && !loading ? (
            <div className="py-10 text-center text-gray text-[13px]">
              Nenhum resultado para "<strong>{query}</strong>"
            </div>
          ) : (
            grouped.map(group => (
              <div key={group.key}>
                <div
                  className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-gray border-b border-[#E3E9F3] flex items-center gap-2"
                  style={{ background: `linear-gradient(140deg, ${group.color}1F, rgba(255,255,255,0.20) 62%)` }}
                >
                  <span style={{ color: group.color }}><group.Icon width={13} height={13} /></span>
                  <span style={{ color: group.color }}>{group.label}</span>
                </div>
                {group.items.map((item, i) => {
                  const globalIdx = results.indexOf(item)
                  const isActive = activeIdx === globalIdx
                  return (
                    <button
                      key={item.id}
                      onClick={() => go(item)}
                      className={[
                        'w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors border-b border-[#E3E9F3]',
                        isActive ? 'bg-blue/10' : 'hover:bg-[#EDF1F7]',
                      ].join(' ')}
                    >
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{ background: `${group.color}18`, color: group.color }}
                      ><group.Icon width={15} height={15} /></div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-medium text-[#11121A] truncate" style={{ color: '#11121A', WebkitTextFillColor: '#11121A' }}>{item.title}</div>
                        {item.sub && <div className="text-[11px] text-gray truncate">{item.sub}</div>}
                      </div>
                      <div
                        className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                        style={{ background: `${group.color}18`, color: group.color }}
                      >{group.label}</div>
                      {isActive && (
                        <kbd className="text-[10px] px-1.5 py-0.5 rounded border border-[#E3E9F3] bg-[#F4F6FA] text-gray ml-1">↵</kbd>
                      )}
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center gap-4 px-4 py-2 border-t border-[#E3E9F3] bg-[#F4F6FA] text-[10px] text-gray">
          <span><kbd className="border border-[#E3E9F3] bg-[#F4F6FA] rounded px-1">↑↓</kbd> navegar</span>
          <span><kbd className="border border-[#E3E9F3] bg-[#F4F6FA] rounded px-1">↵</kbd> abrir</span>
          <span><kbd className="border border-[#E3E9F3] bg-[#F4F6FA] rounded px-1">Esc</kbd> fechar</span>
        </div>
      </div>
    </div>
  )
}
