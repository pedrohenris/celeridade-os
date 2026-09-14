/**
 * EquipeProjeto.jsx — Gestão de membros de um projeto (tabela projeto_membros).
 * Adicionar/remover pessoas e definir papel.
 */
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'
import { getEmpresaId } from '../lib/tenant'

const PAPEIS = ['Responsável', 'Colaborador', 'Revisor', 'Observador']

function Avatar({ nome, url, size = 36 }) {
  const initials = nome ? nome.split(' ').map(p => p[0]).slice(0, 2).join('').toUpperCase() : '?'
  if (url) return <img src={url} alt={nome} style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover' }} />
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: 'linear-gradient(135deg, #2222FF, #7C3CFF)', color: '#fff',
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.36, fontWeight: 700,
    }}>{initials}</div>
  )
}

export default function EquipeProjeto({ projetoId }) {
  const [membros, setMembros] = useState([])
  const [profiles, setProfiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [addProfile, setAddProfile] = useState('')
  const [addPapel, setAddPapel] = useState('Colaborador')
  const [saving, setSaving] = useState(false)

  useEffect(() => { if (projetoId) load() }, [projetoId])

  async function load() {
    setLoading(true)
    const [mQ, pQ] = await Promise.all([
      supabase.from('projeto_membros').select('*').eq('projeto_id', projetoId),
      supabase.from('profiles').select('id, nome, cargo, avatar_url, role').eq('ativo', true).eq('empresa_id', getEmpresaId() || '00000000-0000-0000-0000-000000000000').order('nome'),
    ])
    setMembros(mQ.data ?? [])
    setProfiles(pQ.data ?? [])
    setLoading(false)
  }

  const profilesById = Object.fromEntries(profiles.map(p => [p.id, p]))
  const idsNoProjeto = new Set(membros.map(m => m.perfil_id))
  const disponiveis = profiles.filter(p => !idsNoProjeto.has(p.id))

  async function adicionar() {
    if (!addProfile) return
    setSaving(true)
    const { data, error } = await supabase.from('projeto_membros')
      .insert({ projeto_id: projetoId, perfil_id: addProfile, papel: (addPapel || '').trim() || null })
      .select().single()
    setSaving(false)
    if (error) { toast.error(`Falha: ${error.message}`); return }
    setMembros(prev => [...prev, data])
    setAddProfile('')
    toast.success('Membro adicionado')
  }

  async function remover(membroId) {
    const prev = membros
    setMembros(m => m.filter(x => x.id !== membroId))
    const { error } = await supabase.from('projeto_membros').delete().eq('id', membroId)
    if (error) { toast.error(`Falha: ${error.message}`); setMembros(prev) }
  }

  async function mudarPapel(membroId, papel) {
    setMembros(m => m.map(x => x.id === membroId ? { ...x, papel } : x))
    await supabase.from('projeto_membros').update({ papel }).eq('id', membroId)
  }

  if (loading) return <div className="card h-48 animate-pulse" />

  return (
    <div className="space-y-4">
      <datalist id="papeis-sugestoes">{PAPEIS.map(p => <option key={p} value={p} />)}</datalist>
      {/* Adicionar membro */}
      <div className="card p-4">
        <div className="label-uppercase mb-3">Adicionar membro</div>
        <div className="flex flex-wrap gap-2">
          <select className="input flex-1 min-w-[180px]" value={addProfile} onChange={e => setAddProfile(e.target.value)}>
            <option value="">— selecione uma pessoa —</option>
            {disponiveis.map(p => (
              <option key={p.id} value={p.id}>{p.nome}{p.cargo ? ` · ${p.cargo}` : ''}</option>
            ))}
          </select>
          <input className="input w-44" list="papeis-sugestoes" placeholder="Função (ex.: Comercial)"
            value={addPapel} onChange={e => setAddPapel(e.target.value)} />
          <button className="btn-primary" onClick={adicionar} disabled={!addProfile || saving}>
            {saving ? 'Adicionando…' : '+ Adicionar'}
          </button>
        </div>
        {disponiveis.length === 0 && (
          <p className="text-[11px] text-gray mt-2">Todas as pessoas ativas já estão no projeto.</p>
        )}
      </div>

      {/* Lista de membros */}
      <div className="card p-4">
        <div className="label-uppercase mb-3">Equipe do projeto ({membros.length})</div>
        {membros.length === 0 ? (
          <div className="text-center py-8 text-gray text-[13px]">
            <div className="text-2xl mb-2">👥</div>
            Nenhum membro ainda. Adicione pessoas acima.
          </div>
        ) : (
          <div className="space-y-2">
            {membros.map(m => {
              const p = profilesById[m.perfil_id]
              return (
                <div key={m.id} className="flex items-center gap-3 p-2.5 rounded-card border border-border bg-surface-2">
                  <Avatar nome={p?.nome} url={p?.avatar_url} />
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-medium text-[#11121A] truncate">{p?.nome ?? 'Pessoa removida'}</div>
                    {p?.cargo && <div className="text-[11px] text-gray truncate">{p.cargo}</div>}
                  </div>
                  <input
                    className="input w-40 text-[12px] py-1"
                    list="papeis-sugestoes"
                    placeholder="Função"
                    defaultValue={m.papel ?? ''}
                    onBlur={e => { const v = e.target.value.trim(); if (v !== (m.papel ?? '')) mudarPapel(m.id, v || null) }}
                  />
                  <button onClick={() => remover(m.id)} className="text-[12px] text-gray hover:text-red px-2" title="Remover">✕</button>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
