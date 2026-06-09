/**
 * ConcorrentesGrid.jsx
 * Grid visual de cards de concorrentes — inteligência competitiva.
 */
import { useState } from 'react'

const NIVEL_CONFIG = {
  baixo: { label: 'Baixo',  cor: '#10B981', bg: '#10B98115' },
  medio: { label: 'Médio',  cor: '#E6B800', bg: '#E6B80015' },
  alto:  { label: 'Alto',   cor: '#EF4444', bg: '#EF444415' },
}

function ServicoPill({ s }) {
  return (
    <span className="inline-block text-[10px] px-2 py-0.5 rounded-full bg-surface-2 border border-border text-gray mr-1 mb-1">
      {s}
    </span>
  )
}

function ConcorrenteCard({ c, onClick }) {
  const nivel = NIVEL_CONFIG[c.nivel_ameaca] ?? NIVEL_CONFIG.medio
  const servicos = c.servicos ?? []

  return (
    <div
      onClick={() => onClick(c)}
      className="card p-4 cursor-pointer hover:border-[#F97316]/40 transition-all hover:shadow-sm space-y-3 flex flex-col"
      style={{ borderLeft: `3px solid ${nivel.cor}` }}
    >
      {/* Cabeçalho */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-semibold text-[14px] truncate">{c.nome}</div>
          {c.segmento && (
            <div className="text-[11px] text-gray mt-0.5 truncate">{c.segmento}</div>
          )}
        </div>
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <span
            className="text-[10px] font-semibold px-2 py-0.5 rounded-full border"
            style={{ color: nivel.cor, background: nivel.bg, borderColor: `${nivel.cor}30` }}
          >
            ⚠ {nivel.label}
          </span>
          {!c.ativo && (
            <span className="text-[10px] text-gray border border-border rounded-full px-2 py-0.5">
              inativo
            </span>
          )}
        </div>
      </div>

      {/* Descrição */}
      {c.descricao && (
        <p className="text-[12px] text-gray leading-relaxed line-clamp-3">{c.descricao}</p>
      )}

      {/* Serviços */}
      {servicos.length > 0 && (
        <div className="flex-1">
          <div className="text-[10px] text-gray uppercase tracking-wider mb-1.5">Serviços</div>
          <div>
            {servicos.slice(0, 4).map((s) => <ServicoPill key={s} s={s} />)}
            {servicos.length > 4 && (
              <span className="text-[10px] text-gray">+{servicos.length - 4}</span>
            )}
          </div>
        </div>
      )}

      {/* Preço */}
      {(c.faixa_preco || c.ticket_medio) && (
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          {c.faixa_preco && (
            <div>
              <div className="text-gray text-[9px] uppercase tracking-wider">Faixa de preço</div>
              <div className="font-medium text-[12px]">{c.faixa_preco}</div>
            </div>
          )}
          {c.ticket_medio && (
            <div>
              <div className="text-gray text-[9px] uppercase tracking-wider">Ticket médio</div>
              <div className="font-medium text-[12px]">{c.ticket_medio}</div>
            </div>
          )}
        </div>
      )}

      {/* Fortes / Fracos resumidos */}
      {(c.pontos_fortes || c.pontos_fracos) && (
        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border">
          {c.pontos_fortes && (
            <div>
              <div className="text-[9px] text-green uppercase tracking-wider mb-1">✅ Forte</div>
              <p className="text-[11px] text-gray line-clamp-2">{c.pontos_fortes}</p>
            </div>
          )}
          {c.pontos_fracos && (
            <div>
              <div className="text-[9px] text-red uppercase tracking-wider mb-1">❌ Fraco</div>
              <p className="text-[11px] text-gray line-clamp-2">{c.pontos_fracos}</p>
            </div>
          )}
        </div>
      )}

      {/* Links */}
      {(c.website || c.linkedin || c.instagram) && (
        <div className="flex gap-2 pt-1">
          {c.website && (
            <a href={c.website} target="_blank" rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-[10px] text-gray hover:text-blue-light transition-colors">
              🌐 Site
            </a>
          )}
          {c.linkedin && (
            <a href={c.linkedin} target="_blank" rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-[10px] text-gray hover:text-blue-light transition-colors">
              💼 LinkedIn
            </a>
          )}
          {c.instagram && (
            <a
              href={c.instagram.startsWith('http') ? c.instagram : `https://instagram.com/${c.instagram.replace('@','')}`}
              target="_blank" rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-[10px] text-gray hover:text-blue-light transition-colors">
              📸 Instagram
            </a>
          )}
        </div>
      )}
    </div>
  )
}

export default function ConcorrentesGrid({ concorrentes, onConcorrenteClick }) {
  const [busca, setBusca]         = useState('')
  const [filtroNivel, setNivel]   = useState('todos')
  const [filtroAtivo, setAtivo]   = useState('ativos')

  const filtrados = concorrentes.filter((c) => {
    if (filtroAtivo === 'ativos'   && !c.ativo) return false
    if (filtroAtivo === 'inativos' &&  c.ativo) return false
    if (filtroNivel !== 'todos' && c.nivel_ameaca !== filtroNivel) return false
    if (busca.trim()) {
      const q = busca.toLowerCase()
      return (
        c.nome?.toLowerCase().includes(q) ||
        c.segmento?.toLowerCase().includes(q) ||
        c.descricao?.toLowerCase().includes(q) ||
        (c.servicos ?? []).some((s) => s.toLowerCase().includes(q)) ||
        c.principais_clientes?.toLowerCase().includes(q)
      )
    }
    return true
  })

  // Stats
  const altos  = concorrentes.filter((c) => c.ativo && c.nivel_ameaca === 'alto').length
  const medios = concorrentes.filter((c) => c.ativo && c.nivel_ameaca === 'medio').length
  const baixos = concorrentes.filter((c) => c.ativo && c.nivel_ameaca === 'baixo').length

  return (
    <div className="space-y-4">
      {/* KPI mini-row */}
      {concorrentes.length > 0 && (
        <div className="flex gap-3 flex-wrap">
          {[
            { l: 'Alto risco',  v: altos,  cor: '#EF4444' },
            { l: 'Médio risco', v: medios, cor: '#E6B800' },
            { l: 'Baixo risco', v: baixos, cor: '#10B981' },
          ].map(({ l, v, cor }) => (
            <div key={l} className="card px-4 py-2.5 flex items-center gap-2.5">
              <div className="w-2 h-2 rounded-full" style={{ background: cor }} />
              <span className="text-[12px] text-gray">{l}</span>
              <span className="font-bold text-[18px]" style={{ color: cor }}>{v}</span>
            </div>
          ))}
        </div>
      )}

      {/* Filtros */}
      <div className="card p-3 flex flex-wrap items-center gap-3">
        <input
          className="bg-surface-2 border border-border rounded-pill px-3 py-1.5 text-[13px] placeholder:text-gray outline-none flex-1 min-w-[180px]"
          placeholder="Buscar concorrente, serviço, cliente…"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <div className="flex gap-1.5">
          {[
            { v: 'todos',   l: 'Todos os níveis' },
            { v: 'alto',    l: '🔴 Alto' },
            { v: 'medio',   l: '🟡 Médio' },
            { v: 'baixo',   l: '🟢 Baixo' },
          ].map(({ v, l }) => (
            <button key={v} onClick={() => setNivel(v)}
              className={['text-[11px] px-2.5 py-1.5 rounded-full border transition-colors',
                filtroNivel === v ? 'bg-[#F97316] text-white border-[#F97316]' : 'bg-surface-2 text-gray border-border hover:text-white'
              ].join(' ')}>
              {l}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {[
            { v: 'ativos', l: 'Ativos' }, { v: 'todos', l: 'Todos' }, { v: 'inativos', l: 'Inativos' }
          ].map(({ v, l }) => (
            <button key={v} onClick={() => setAtivo(v)}
              className={['text-[11px] px-2.5 py-1.5 rounded-full border transition-colors',
                filtroAtivo === v ? 'bg-surface text-white border-blue' : 'bg-surface-2 text-gray border-border hover:text-white'
              ].join(' ')}>
              {l}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-gray ml-auto">{filtrados.length} concorrente{filtrados.length !== 1 ? 's' : ''}</span>
      </div>

      {/* Grid */}
      {filtrados.length === 0 ? (
        <div className="card p-10 text-center">
          <div className="text-3xl mb-3">🏴‍☠️</div>
          <p className="text-gray text-[13px]">
            {concorrentes.length === 0
              ? 'Nenhum concorrente cadastrado ainda.'
              : 'Nenhum concorrente encontrado com esses filtros.'}
          </p>
          {concorrentes.length === 0 && (
            <p className="text-gray text-[11px] mt-1">
              Clique em "+ Novo concorrente" para começar o mapeamento competitivo.
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtrados.map((c) => (
            <ConcorrenteCard key={c.id} c={c} onClick={onConcorrenteClick} />
          ))}
        </div>
      )}
    </div>
  )
}
