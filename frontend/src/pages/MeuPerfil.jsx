import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import { invalidarProfiles } from '../lib/profilesCache'
import { dealsAbertos } from '../lib/pipeline.js'
import { useAuth } from '../hooks/useAuth.jsx'
import { tenantPath } from '../lib/tenant'
import { conectarGoogle, statusGoogle, desconectarGoogle } from '../lib/googleVault.js'
import { toast } from '../lib/toast'
import MetaAccountsManager from '../components/MetaAccountsManager.jsx'
import WhatsAppConfig from '../components/WhatsAppConfig.jsx'
import McpConector from '../components/McpConector.jsx'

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
      <div className="h-1.5 rounded-full overflow-hidden" style={{ background: '#F4F6FA' }}>
        <div className="h-full bg-blue rounded-full transition-all" style={{ width: `${pct}%` }} />
      </div>
      <div className="text-[10px] text-gray mt-0.5">{pct}% da meta</div>
    </div>
  )
}

export default function MeuPerfil() {
  const { user, profile, isAdmin, isSocio, role, refreshProfile } = useAuth()
  const canIG    = isAdmin || isSocio || role === 'social_media'   // conexão da empresa
  const canWhats = isAdmin || isSocio
  const [form, setForm]     = useState({})
  const [saving, setSaving] = useState(false)
  const [saved, setSaved]   = useState(false)
  const [uploading, setUploading] = useState(false)
  const [stats, setStats]   = useState({ leads: 0, dealsAbertos: 0, ganhos: 0 })
  const [googleConn, setGoogleConn] = useState(null)
  const [conectandoG, setConectandoG] = useState(false)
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

  // Conexão Google (cofre) + retorno do consentimento (?oauth=…)
  useEffect(() => {
    if (!user) return
    statusGoogle(user.id).then(setGoogleConn)
    const p = new URLSearchParams(window.location.search)
    if (p.get('oauth')) {
      if (p.get('status') === 'success') toast.success('Google conectado!')
      else if (p.get('oauth') === 'error') toast.error('Falha ao conectar: ' + (p.get('msg') || ''))
      window.history.replaceState({}, '', '/perfil')
      setTimeout(() => statusGoogle(user.id).then(setGoogleConn), 600)
    }
  }, [user?.id])

  async function handleConectarGoogle() {
    setConectandoG(true)
    try { await conectarGoogle() } // redireciona p/ o Google; não retorna
    catch (e) { toast.error(e.message); setConectandoG(false) }
  }
  async function handleDesconectarGoogle() {
    if (!googleConn || !confirm('Desconectar a conta Google?')) return
    try { await desconectarGoogle(googleConn.id); setGoogleConn(null); toast.success('Google desconectado.') }
    catch (e) { toast.error(e.message) }
  }

  async function loadStats() {
    const [leadsR, dealsR, leadsStatusR] = await Promise.all([
      supabase.from('leads').select('id', { count: 'exact', head: true }).eq('owner_id', user.id),
      supabase.from('deals').select('id, status, lead_id'),
      supabase.from('leads').select('id, status'),
    ])
    // Aberto pelo status do LEAD. Ver lib/pipeline.js.
    const abertos = dealsAbertos(dealsR.data ?? [], leadsStatusR.data ?? []).length
    const ganhos  = (dealsR.data ?? []).filter(d => d.status === 'ganho').length
    setStats({ leads: leadsR.count ?? 0, dealsAbertos: abertos, ganhos })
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
    invalidarProfiles()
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
        <h2 className="font-display font-bold text-xl flex items-center gap-2"><span className="text-blue"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" /></svg></span> Meu Perfil</h2>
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

      {/* Integrações — tudo que é conexão externa num lugar só */}
      <div>
        <button
          type="button"
          onClick={async () => { try { await supabase.rpc('marcar_onboarding_visto', { p_visto: false }); await refreshProfile?.() } catch (e) { /* noop */ } }}
          className="text-[12px] font-semibold text-blue-light hover:underline mb-3 inline-flex items-center gap-1.5"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></svg>
          Refazer o tour de boas-vindas
        </button>
        <div className="label-uppercase text-blue-light mb-3">Integrações</div>
        <div className="card p-5 space-y-4">
          {/* Google (por usuário) */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: '#F4F6FA', border: '1px solid #E3E9F3' }}>
                <svg width="18" height="18" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z"/></svg>
              </span>
              <div className="min-w-0">
                <div className="text-[13px] font-medium text-text-primary">Google — Calendar, Gmail e Drive</div>
                {googleConn
                  ? <div className="text-[11px] text-green">Conectado{googleConn.display_name ? ` · ${googleConn.display_name}` : ''}</div>
                  : <div className="text-[11px] text-gray">Conecte a conta Google da empresa para agenda, e-mail e arquivos.</div>}
              </div>
            </div>
            {googleConn
              ? <button type="button" className="btn-secondary text-[12px]" onClick={handleDesconectarGoogle}>Desconectar</button>
              : <button type="button" className="btn-primary text-[12px]" onClick={handleConectarGoogle} disabled={conectandoG}>{conectandoG ? 'Abrindo…' : 'Conectar Google'}</button>}
          </div>

          {/* Instagram (conta da empresa) */}
          {canIG && (
            <div className="border-t border-border pt-4">
              <div className="flex items-center gap-3 min-w-0 mb-3">
                <span className="w-9 h-9 rounded-full flex items-center justify-center shrink-0" style={{ background: '#F4F6FA', border: '1px solid #E3E9F3' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <defs><linearGradient id="ig-perfil" x1="0%" y1="100%" x2="100%" y2="0%"><stop offset="0%" stopColor="#F58529"/><stop offset="50%" stopColor="#DD2A7B"/><stop offset="100%" stopColor="#8134AF"/></linearGradient></defs>
                    <rect x="2" y="2" width="20" height="20" rx="5" stroke="url(#ig-perfil)" strokeWidth="2"/>
                    <circle cx="12" cy="12" r="4" stroke="url(#ig-perfil)" strokeWidth="2"/>
                    <circle cx="17.5" cy="6.5" r="1.2" fill="#DD2A7B"/>
                  </svg>
                </span>
                <div className="min-w-0">
                  <div className="text-[13px] font-medium text-text-primary">Instagram — contas conectadas</div>
                  <div className="text-[11px] text-gray">Conecte as contas de Instagram da empresa. Cada conteúdo escolhe em qual publicar.</div>
                </div>
              </div>
              <MetaAccountsManager />
            </div>
          )}
        </div>

        {/* WhatsApp (conexão da empresa via Evolution) */}
        {canWhats && (
          <div className="mt-4">
            <WhatsAppConfig />
          </div>
        )}

        {/* Conector MCP (Claude / ChatGPT) — admin e sócio */}
        {canWhats && <McpConector />}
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
            <div key={label} className="card p-3 text-center">
              <div className="font-display font-bold text-xl text-white">{value}</div>
              <div className="text-[11px] text-gray mt-0.5">{label}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
