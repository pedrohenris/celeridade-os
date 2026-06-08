import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { tenantPath } from '../lib/tenant'

const ROLE_LABEL  = { admin: 'Admin', socio: 'Sócio', vendedor: 'Vendedor' }
const ROLE_CLS    = { admin: 'bg-blue/20 text-blue-light', socio: 'bg-yellow/20 text-yellow', vendedor: 'bg-green/20 text-green' }

function ProgressBar({ label, atual, meta, unidade }) {
  const pct = meta ? Math.min(100, Math.round((atual / meta) * 100)) : 0
  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[12px] text-white">{label}</span>
        <span className="text-[11px] text-gray">{atual ?? 0}/{meta ?? '—'} {unidade}</span>
      </div>
      <div className="h-1.5 rounded-full bg-surface-2 border border-border overflow-hidden">
        <div className="h-full bg-blue rounded-full transition-all" style={{ width: `${pct}%` }} />
      </div>
      <div className="text-[10px] text-gray mt-0.5">{pct}% da meta</div>
    </div>
  )
}

export default function MeuPerfil() {
  const { user, profile, isAdmin, refreshProfile } = useAuth()
  const [form, setForm]     = useState({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved]   = useState(false)
  const [uploading, setUploading] = useState(false)
  const [stats, setStats]   = useState({ leads: 0, dealsAbertos: 0, ganhos: 0 })
  const fileRef = useRef(null)

  useEffect(() => {
    if (profile) {
      setForm({
        nome:        profile.nome ?? '',
        whatsapp:    profile.whatsapp ?? '',
        cargo:       profile.cargo ?? '',
        bio:         profile.bio ?? '',
        atribuicoes: profile.atribuicoes ?? '',
      })
    }
  }, [profile?.id])

  useEffect(() => {
    if (user) loadStats()
  }, [user?.id])

  async function loadStats() {
    const [leadsR, dealsR] = await Promise.all([
      supabase.from('leads').select('id', { count: 'exact', head: true }).eq('owner_id', user.id),
      supabase.from('deals').select('id, status'),
    ])
    const dealsAbertos = (dealsR.data ?? []).filter(d => d.status !== 'ganho' && d.status !== 'perdido').length
    const ganhos       = (dealsR.data ?? []).filter(d => d.status === 'ganho').length
    setStats({ leads: leadsR.count ?? 0, dealsAbertos, ganhos })
  }

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  async function handleSave(e) {
    e.preventDefault()
    setSaving(true)
    const payload = { nome: form.nome, whatsapp: form.whatsapp }
    if (isAdmin) {
      payload.cargo = form.cargo
      payload.bio   = form.bio
      payload.atribuicoes = form.atribuicoes
    }
    await supabase.from('profiles').update(payload).eq('id', user.id)
    setSaving(false)
    setSaved(true)
    refreshProfile()
    setTimeout(() => setSaved(false), 2500)
  }

  async function handleFoto(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    const path = tenantPath(user.id, `${Date.now()}-${file.name}`)
    const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true })
    if (!error) {
      const { data } = supabase.storage.from('avatars').getPublicUrl(path)
      await supabase.from('profiles').update({ avatar_url: data.publicUrl }).eq('id', user.id)
      refreshProfile()
    }
    setUploading(false)
  }

  async function handleRemoverFoto() {
    if (!profile?.avatar_url) return
    if (!confirm('Remover sua foto de perfil? Você voltará a exibir a inicial do seu nome.')) return
    setUploading(true)
    await supabase.from('profiles').update({ avatar_url: null }).eq('id', user.id)
    refreshProfile()
    setUploading(false)
  }

  const metas = profile?.metas ?? {}
  const metaKeys = Object.keys(metas).filter(k => k.endsWith('_meta'))

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="font-display font-bold text-xl">👤 Meu Perfil</h2>
        <p className="text-sm text-gray">Seus dados, atribuições e desempenho.</p>
      </div>

      {/* Card do perfil */}
      <div className="card p-6 flex items-center gap-5">
        <div className="relative shrink-0">
          {profile?.avatar_url ? (
            <img src={profile.avatar_url} alt={profile.nome}
              className="w-20 h-20 rounded-full object-cover border-2 border-border" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-yellow text-black flex items-center justify-center font-display font-bold text-2xl">
              {(profile?.nome ?? user?.email ?? 'U').slice(0, 1).toUpperCase()}
            </div>
          )}
          <button
            onClick={() => fileRef.current?.click()}
            className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full bg-blue text-white text-[10px] flex items-center justify-center hover:bg-blue/80 transition-colors"
            title="Trocar foto"
          >
            {uploading ? '…' : '✎'}
          </button>
          {profile?.avatar_url && (
            <button
              onClick={handleRemoverFoto}
              disabled={uploading}
              className="absolute -top-1 -right-1 h-6 w-6 rounded-full bg-red text-white text-[12px] leading-none flex items-center justify-center hover:bg-red/80 transition-colors"
              title="Remover foto"
            >
              ×
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFoto} />
        </div>

        <div className="flex-1 min-w-0">
          <h3 className="font-display font-bold text-lg">{profile?.nome ?? '—'}</h3>
          <div className="text-[13px] text-gray">{profile?.cargo ?? user?.email}</div>
          <div className="mt-1.5 flex items-center gap-2">
            <span className={`badge text-[11px] ${ROLE_CLS[profile?.role] ?? ''}`}>
              {ROLE_LABEL[profile?.role] ?? profile?.role}
            </span>
            {!profile?.ativo && (
              <span className="badge bg-red/15 text-red text-[11px]">Inativo</span>
            )}
          </div>
        </div>
      </div>

      {/* Formulário */}
      <form onSubmit={handleSave} className="card p-5 space-y-4">
        <div className="label-uppercase text-blue-light">Dados pessoais</div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label-uppercase block mb-2">Nome completo</label>
            <input className="input" value={form.nome ?? ''} onChange={set('nome')} />
          </div>
          <div>
            <label className="label-uppercase block mb-2">WhatsApp</label>
            <input className="input" value={form.whatsapp ?? ''} onChange={set('whatsapp')} placeholder="+55 11 99999-9999" />
          </div>
        </div>

        {/* Campos admin-only */}
        {isAdmin && (
          <>
            <div className="border-t border-border pt-4">
              <div className="label-uppercase text-blue-light mb-3">Perfil profissional</div>
            </div>
            <div>
              <label className="label-uppercase block mb-2">Cargo</label>
              <input className="input" value={form.cargo ?? ''} onChange={set('cargo')} />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Bio</label>
              <textarea className="input min-h-[60px]" value={form.bio ?? ''} onChange={set('bio')} />
            </div>
            <div>
              <label className="label-uppercase block mb-2">Atribuições e responsabilidades</label>
              <textarea className="input min-h-[80px]" value={form.atribuicoes ?? ''} onChange={set('atribuicoes')} />
            </div>
          </>
        )}

        {/* Se não admin — atribuições read-only */}
        {!isAdmin && profile?.atribuicoes && (
          <div className="border-t border-border pt-4">
            <div className="label-uppercase text-blue-light mb-2">Minhas atribuições</div>
            <p className="text-[13px] text-gray bg-surface-2 rounded-input px-3 py-2 border border-border">
              {profile.atribuicoes}
            </p>
          </div>
        )}

        <div className="flex items-center gap-3 pt-2">
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? 'Salvando…' : 'Salvar alterações'}
          </button>
          {saved && <span className="text-[12px] text-green">✓ Salvo</span>}
        </div>
      </form>

      {/* Metas */}
      {Object.keys(metas).length > 0 && (
        <div className="card p-5 space-y-3">
          <div className="label-uppercase text-blue-light">Minhas metas</div>
          {metaKeys.map(k => {
            const label  = k.replace('_meta', '').replace(/_/g, ' ')
            const atual  = metas[k.replace('_meta', '_atual')] ?? 0
            const meta   = metas[k]
            const unidade = metas[k.replace('_meta', '_unidade')] ?? ''
            return <ProgressBar key={k} label={label} atual={atual} meta={meta} unidade={unidade} />
          })}
        </div>
      )}

      {/* Desempenho */}
      <div className="card p-5 space-y-3">
        <div className="label-uppercase text-blue-light">Meu desempenho</div>
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Leads adquiridos', value: stats.leads },
            { label: 'Deals em aberto',  value: stats.dealsAbertos },
            { label: 'Deals ganhos',     value: stats.ganhos },
          ].map(({ label, value }) => (
            <div key={label} className="bg-surface-2 border border-border rounded-card p-3 text-center">
              <div className="font-display font-bold text-xl text-white">{value}</div>
              <div className="text-[11px] text-gray mt-0.5">{label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
