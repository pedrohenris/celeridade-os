/**
 * ComentarioThread.jsx — Thread de comentários com @mentions.
 * Props: entidadeTipo ('task' | 'lead'), entidadeId (UUID)
 */
import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { getProfiles } from '../lib/profilesCache'
import { useAuth } from '../hooks/useAuth.jsx'

function fmtDateTime(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  })
}

function Avatar({ nome, size = 28 }) {
  const initials = nome
    ? nome.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase()
    : '?'
  return (
    <div
      style={{
        width: size, height: size, borderRadius: '50%', flexShrink: 0,
        background: 'linear-gradient(135deg, #2222FF, #7C3CFF)',
        color: '#fff', display: 'flex', alignItems: 'center',
        justifyContent: 'center', fontSize: size * 0.38, fontWeight: 700,
        fontFamily: 'Inter, sans-serif',
      }}
    >{initials}</div>
  )
}

// Renderiza texto com @mentions destacados
function RenderTexto({ texto, profilesMap }) {
  const partes = texto.split(/(@\w+)/g)
  return (
    <span>
      {partes.map((p, i) => {
        if (p.startsWith('@')) {
          const handle = p.slice(1).toLowerCase()
          const match = Object.values(profilesMap).find(
            prof => prof.nome?.toLowerCase().split(' ')[0] === handle
          )
          return (
            <span
              key={i}
              style={{
                background: 'linear-gradient(140deg, rgba(34,34,255,0.20), rgba(255,255,255,0.22) 62%)',
                color: '#2222FF', border: '1px solid #E3E9F3',
                borderRadius: 6, padding: '0 4px', fontWeight: 600,
              }}
            >{p}</span>
          )
        }
        return <span key={i}>{p}</span>
      })}
    </span>
  )
}

export default function ComentarioThread({ entidadeTipo, entidadeId }) {
  const { user, profile } = useAuth()
  const inputRef = useRef(null)

  const [comentarios, setComentarios] = useState([])
  const [profilesMap, setProfilesMap] = useState({}) // id → profile
  const [profiles, setProfiles] = useState([]) // para autocomplete
  const [texto, setTexto] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  // Autocomplete @mention
  const [mentionQuery, setMentionQuery] = useState(null) // string ou null
  const [mentionIdx, setMentionIdx] = useState(0)
  const mentionFiltered = mentionQuery !== null
    ? profiles.filter(p => p.nome?.toLowerCase().includes(mentionQuery.toLowerCase())).slice(0, 5)
    : []

  useEffect(() => {
    if (!entidadeId) return
    load()
  }, [entidadeId, entidadeTipo])

  async function load() {
    setLoading(true)
    const [comQ, listaProfiles] = await Promise.all([
      supabase.from('comentarios')
        .select('*')
        .eq('entidade_tipo', entidadeTipo)
        .eq('entidade_id', entidadeId)
        .order('created_at', { ascending: true })
        .limit(50),
      getProfiles().catch(() => []),   // resolve para um ARRAY, não { data }
    ])
    setComentarios(comQ.data ?? [])
    const map = {}
    for (const p of listaProfiles) map[p.id] = p
    setProfilesMap(map)
    setProfiles(listaProfiles)
    setLoading(false)
  }

  // Detecta @mention enquanto digita
  function handleInput(e) {
    const val = e.target.value
    setTexto(val)

    const cursor = e.target.selectionStart
    const before = val.slice(0, cursor)
    const match = before.match(/@(\w*)$/)
    if (match) {
      setMentionQuery(match[1])
      setMentionIdx(0)
    } else {
      setMentionQuery(null)
    }
  }

  function insertMention(prof) {
    const cursor = inputRef.current?.selectionStart ?? texto.length
    const before = texto.slice(0, cursor)
    const after = texto.slice(cursor)
    const replaced = before.replace(/@\w*$/, `@${prof.nome.split(' ')[0]} `)
    setTexto(replaced + after)
    setMentionQuery(null)
    inputRef.current?.focus()
  }

  function handleKeyDown(e) {
    if (mentionQuery !== null && mentionFiltered.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setMentionIdx(i => Math.min(i + 1, mentionFiltered.length - 1)); return }
      if (e.key === 'ArrowUp') { e.preventDefault(); setMentionIdx(i => Math.max(i - 1, 0)); return }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); insertMention(mentionFiltered[mentionIdx]); return }
      if (e.key === 'Escape') { setMentionQuery(null); return }
    }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmit() }
  }

  async function handleSubmit() {
    if (!texto.trim() || !user?.id || !entidadeId) return
    setSaving(true)

    // Detectar mencionados
    const handles = [...texto.matchAll(/@(\w+)/g)].map(m => m[1].toLowerCase())
    const mencionados = profiles
      .filter(p => handles.some(h => p.nome?.toLowerCase().split(' ')[0] === h))
      .map(p => p.id)

    const { data, error } = await supabase.from('comentarios').insert({
      entidade_tipo: entidadeTipo,
      entidade_id: entidadeId,
      texto: texto.trim(),
      autor_id: user.id,
      mencionados,
    }).select().single()

    if (!error && data) {
      setComentarios(prev => [...prev, data])
      // Enviar notificações para mencionados
      if (mencionados.length > 0) {
        await supabase.from('notificacoes').insert(
          mencionados.filter(id => id !== user.id).map(uid => ({
            user_id: uid,
            tipo: 'mencao',
            titulo: `${profile?.nome ?? 'Alguém'} mencionou você`,
            descricao: texto.trim().slice(0, 80),
            link: entidadeTipo === 'task' ? '/tarefas' : '/crm',
            entidade_tipo: entidadeTipo,
            entidade_id: entidadeId,
          }))
        )
      }
    }

    setTexto('')
    setMentionQuery(null)
    setSaving(false)
  }

  return (
    <div className="space-y-3">
      {/* Lista de comentários */}
      {loading ? (
        <div className="space-y-2">
          {[0,1].map(i => <div key={i} className="h-14 rounded-input bg-[#F4F6FA] animate-pulse" />)}
        </div>
      ) : comentarios.length === 0 ? (
        <div className="text-center py-5 text-gray text-[12px]">
          <div className="text-2xl mb-1">💬</div>
          Nenhum comentário ainda. Seja o primeiro!
        </div>
      ) : (
        <div className="space-y-3">
          {comentarios.map(c => {
            const autor = profilesMap[c.autor_id]
            return (
              <div key={c.id} className="flex gap-2.5">
                <Avatar nome={autor?.nome ?? '?'} size={28} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 mb-0.5">
                    <span className="text-[12px] font-semibold text-[#11121A]">
                      {autor?.nome ?? 'Usuário'}
                    </span>
                    <span className="text-[10px] text-gray">{fmtDateTime(c.created_at)}</span>
                  </div>
                  <div className="text-[12px] text-[#334155] px-2.5 py-2 leading-relaxed"
                    style={{ background: '#F4F6FA', border: '1px solid #E3E9F3', borderRadius: 14 }}>
                    <RenderTexto texto={c.texto} profilesMap={profilesMap} />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Input */}
      <div className="relative">
        <div className="flex gap-2 items-end">
          <Avatar nome={profile?.nome ?? '?'} size={28} />
          <div className="flex-1 relative">
            <textarea
              ref={inputRef}
              value={texto}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder="Comentar… use @nome para mencionar"
              className="input w-full resize-none text-[12px] pr-10"
              style={{ minHeight: 36, maxHeight: 120 }}
              onInput={e => {
                e.target.style.height = 'auto'
                e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`
              }}
            />
            <button
              onClick={handleSubmit}
              disabled={saving || !texto.trim()}
              className="absolute right-2 bottom-2 text-[11px] font-semibold text-blue disabled:text-gray disabled:cursor-not-allowed"
              title="Enviar (Enter)"
            >
              {saving ? '…' : '↵'}
            </button>
          </div>
        </div>

        {/* Autocomplete dropdown @mention */}
        {mentionQuery !== null && mentionFiltered.length > 0 && (
          <div className="absolute left-10 bottom-full mb-1 z-50 glass-strong rounded-card w-52 overflow-hidden">
            {mentionFiltered.map((p, i) => (
              <button
                key={p.id}
                onClick={() => insertMention(p)}
                className={[
                  'w-full flex items-center gap-2 px-3 py-1.5 text-left text-[12px] transition-colors',
                  mentionIdx === i ? 'bg-blue/10 text-blue' : 'hover:bg-[#EDF1F7]',
                ].join(' ')}
              >
                <Avatar nome={p.nome} size={20} />
                <div>
                  <div className="font-medium">{p.nome}</div>
                  {p.cargo && <div className="text-[10px] text-gray">{p.cargo}</div>}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="text-[10px] text-gray">↵ para enviar · Shift+↵ nova linha · @nome para mencionar</div>
    </div>
  )
}
