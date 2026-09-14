/**
 * OnboardingWizard.jsx — tour de boas-vindas no 1º acesso de cada usuário.
 * Modo SPOTLIGHT: a cada passo escurece a tela com um "furo" iluminando o item real
 * da sidebar + um balão ao lado. Welcome/Final e mobile (sidebar em drawer) usam card central.
 * Filtra os passos por MENU_PERMISSIONS (só as abas que o usuário vê).
 * Aparece quando profiles.onboarding_visto = false; ao concluir/pular marca como visto.
 */
import { useEffect, useState } from 'react'
import { useAuth } from '../hooks/useAuth.jsx'
import { supabase } from '../lib/supabase'
import { rotasPermitidas } from './RoleRoute.jsx'
import {
  IconDashboard, IconTarefas, IconMetas, IconCRM, IconProspect,
  IconOnboarding, IconProjects, IconFinance, IconMarketing, IconContexto, IconRanking,
} from './Icons.jsx'

const IconWa = (p) => (<svg viewBox="0 0 24 24" fill="currentColor" {...p}><path d="M12 2a10 10 0 0 0-8.6 15l-1.3 4.7 4.8-1.26A10 10 0 1 0 12 2zm5.3 14c-.22.62-1.1 1.15-1.8 1.3-.48.1-1.1.18-3.24-.7-2.72-1.13-4.46-3.9-4.6-4.08-.13-.18-1.1-1.46-1.1-2.78 0-1.32.7-1.97.94-2.24a1 1 0 0 1 .72-.34c.18 0 .36 0 .52.01.17.01.4-.06.62.48.22.54.74 1.86.8 2 .07.13.11.29.02.46-.08.18-.12.29-.24.45l-.36.42c-.12.12-.24.25-.1.49.13.24.6.98 1.27 1.58.88.78 1.6 1.02 1.84 1.13.24.11.38.1.52-.06.14-.16.6-.7.76-.94.16-.24.32-.2.54-.12.22.08 1.4.66 1.64.78.24.12.4.18.46.28.06.1.06.55-.16 1.08z"/></svg>)
const IconCal = (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...p}><rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9h18M8 2.5v4M16 2.5v4"/></svg>)
const IconRh = (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="12" cy="6" r="2.6"/><path d="M12 8.6V12"/><circle cx="6" cy="18" r="2.6"/><circle cx="18" cy="18" r="2.6"/><path d="M12 12v2a2 2 0 0 1-2 2H8.6M12 12v2a2 2 0 0 0 2 2h1.4"/></svg>)
const IconCog = (p) => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...p}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.82 1.17V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 7.6 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 3 14.6a1.65 1.65 0 0 0-1.5-1H1a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 2.6 7.6a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 2.6a1.65 1.65 0 0 0 1-1.5V1a2 2 0 0 1 4 0v.09A1.65 1.65 0 0 0 15 2.6a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 21.4 9c.14.31.5.6 1 .6H22a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>)

const MODULES = [
  { to: '/dashboard', label: 'Dashboard', Icon: IconDashboard, desc: 'Sua central do dia: o que é urgente agora, próximas tarefas e o resumo da operação.' },
  { to: '/tarefas', label: 'Tarefas', Icon: IconTarefas, desc: 'Todas as suas tarefas em um lugar — com prazo, prioridade e status.' },
  { to: '/calendario', label: 'Calendário', Icon: IconCal, desc: 'Tarefas, conteúdos e sua agenda do Google reunidos numa visão só.' },
  { to: '/metas', label: 'Metas & KPIs', Icon: IconMetas, desc: 'Acompanhe metas da empresa e do time, com incentivos e o Modo TV.' },
  { to: '/crm', label: 'CRM / Vendas', Icon: IconCRM, desc: 'Seu funil de vendas: leads, etapas e negócios. Arraste para mover — ou use a visão Lista.' },
  { to: '/whatsapp', label: 'WhatsApp', Icon: IconWa, desc: 'Converse com os leads direto do CRM, sem sair do sistema.' },
  { to: '/prospeccao', label: 'Prospecção', Icon: IconProspect, desc: 'Sua base fria de prospects, alimentando o topo do funil.' },
  { to: '/onboarding', label: 'Onboarding', Icon: IconOnboarding, desc: 'Acompanhe a implantação de cada cliente fechado, etapa por etapa.' },
  { to: '/ranking', label: 'Ranking', Icon: IconRanking, desc: 'O placar do time comercial — quem está na frente.' },
  { to: '/projetos', label: 'Projetos', Icon: IconProjects, desc: 'Projetos, sprints e tarefas em quadros, roadmap (Gantt) e financeiro por projeto.' },
  { to: '/financeiro', label: 'Financeiro', Icon: IconFinance, desc: 'Entradas, saídas, contratos, DRE e a saúde financeira da empresa.' },
  { to: '/rh', label: 'RH / Pessoas', Icon: IconRh, desc: 'Gestão do time: colaboradores, cargos, carreira e documentos.' },
  { to: '/celeridade-marketing', label: 'Marketing', Icon: IconMarketing, desc: 'Planejamento e publicação de conteúdo, com métricas.' },
  { to: '/memoria', label: 'Memória', Icon: IconContexto, desc: 'A memória da empresa: decisões, eventos e contexto que nunca se perdem.' },
  { to: '/perfil', label: 'Integrações', Icon: IconCog, desc: 'Conecte Google, WhatsApp e Instagram — e gere a chave do conector de IA (Claude/ChatGPT).' },
]

const grad = 'linear-gradient(100deg,#7C3AED,#3B82F6)'

export default function OnboardingWizard() {
  const { profile, role, plano, refreshProfile } = useAuth()
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)
  const [rect, setRect] = useState(null)

  useEffect(() => {
    if (profile && profile.onboarding_visto === false) { setI(0); setOpen(true) }
  }, [profile?.onboarding_visto, profile?.id])

  // Mesma regra do menu: o tour não pode apresentar módulo que a empresa não comprou.
  const allowed = rotasPermitidas(role ?? 'vendedor', plano)
  const mods = MODULES.filter(m => allowed.includes(m.to))
  const steps = [{ type: 'welcome' }, ...mods.map(m => ({ type: 'mod', ...m })), { type: 'finish' }]
  const total = steps.length
  const step = steps[Math.min(i, total - 1)]

  // Mede o item da sidebar para o passo de módulo (só desktop)
  useEffect(() => {
    if (!open || step?.type !== 'mod' || typeof window === 'undefined' || window.innerWidth < 1024) { setRect(null); return }
    let raf
    const measure = () => {
      const el = document.querySelector(`[data-tour="${step.to}"]`)
      if (!el) { setRect(null); return }
      el.scrollIntoView({ block: 'nearest' })
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect()
        setRect({ top: r.top, left: r.left, width: r.width, height: r.height, right: r.right })
      })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => { window.removeEventListener('resize', measure); cancelAnimationFrame(raf) }
  }, [open, i, step?.type, step?.to])

  if (!open || !profile) return null

  const nome = profile.nome?.split(' ')[0] || ''
  const finalizar = async () => {
    setOpen(false)
    try { await supabase.rpc('marcar_onboarding_visto', { p_visto: true }); await refreshProfile?.() } catch { /* noop */ }
  }
  const next = () => (i < total - 1 ? setI(i + 1) : finalizar())
  const back = () => setI(v => Math.max(0, v - 1))

  const progressBar = (
    <div style={{ height: 4, background: '#EFEDF7' }}>
      <div style={{ height: '100%', width: `${((i + 1) / total) * 100}%`, background: grad, transition: 'width .3s ease' }} />
    </div>
  )

  const nav = (
    <div className="flex items-center justify-between" style={{ marginTop: 22 }}>
      {step.type !== 'finish'
        ? <button onClick={finalizar} className="text-[13px] font-semibold" style={{ color: '#9A95B0' }}>Pular tour</button>
        : <span />}
      <div className="flex items-center gap-2">
        {i > 0 && <button onClick={back} className="text-[14px] font-semibold px-4 py-2 rounded-xl" style={{ color: '#5A5478' }}>Voltar</button>}
        <button onClick={next} className="text-[14px] font-semibold px-5 py-2 rounded-xl text-white" style={{ background: grad, boxShadow: '0 12px 28px -12px rgba(99,70,220,.6)' }}>
          {step.type === 'finish' ? 'Começar' : step.type === 'welcome' ? 'Vamos lá' : 'Avançar'}
        </button>
      </div>
    </div>
  )

  const welcomeBody = (
    <div>
      <div className="text-xs font-bold tracking-widest uppercase" style={{ color: '#7C3AED' }}>Bem-vindo{nome ? `, ${nome}` : ''}</div>
      <h2 className="text-[24px] font-extrabold leading-tight mt-2">Este é o <span style={{ background: grad, WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>Celeridade OS</span></h2>
      <p className="text-[14.5px] mt-3" style={{ color: '#5A5478' }}>Vou te levar por cada aba do menu, mostrando o que faz. É rápido — e você pode pular quando quiser.</p>
    </div>
  )

  const modBody = (
    <div>
      <div className="flex items-center gap-3">
        <div className="rounded-2xl flex items-center justify-center text-white shrink-0" style={{ width: 44, height: 44, background: grad, boxShadow: '0 10px 24px -10px rgba(99,70,220,.6)' }}>
          <step.Icon width={22} height={22} />
        </div>
        <div>
          <div className="text-[11px] font-semibold" style={{ color: '#9A95B0' }}>Passo {i} de {mods.length}</div>
          <h3 className="text-[18px] font-bold leading-tight">{step.label}</h3>
        </div>
      </div>
      <p className="text-[14px] mt-3" style={{ color: '#5A5478' }}>{step.desc}</p>
    </div>
  )

  const finishBody = (
    <div className="text-center py-2">
      <div className="mx-auto rounded-2xl flex items-center justify-center text-white" style={{ width: 56, height: 56, background: grad, boxShadow: '0 12px 28px -10px rgba(99,70,220,.6)' }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
      </div>
      <h2 className="text-[22px] font-extrabold mt-4">Tudo pronto!</h2>
      <p className="text-[14.5px] mt-2" style={{ color: '#5A5478' }}>Você pode rever este tour quando quiser em <strong>Integrações</strong>. Bom trabalho!</p>
    </div>
  )

  const body = step.type === 'welcome' ? welcomeBody : step.type === 'finish' ? finishBody : modBody

  // ===== SPOTLIGHT (passo de módulo no desktop) =====
  if (step.type === 'mod' && rect) {
    const ttTop = Math.max(12, Math.min(rect.top - 8, window.innerHeight - 250))
    const ttLeft = Math.min(rect.right + 18, window.innerWidth - 320)
    return (
      <>
        <div onClick={(e) => e.stopPropagation()} style={{ position: 'fixed', inset: 0, zIndex: 120 }} />
        <div style={{ position: 'fixed', zIndex: 120, top: rect.top - 5, left: rect.left - 5, width: rect.width + 10, height: rect.height + 10, borderRadius: 10, boxShadow: '0 0 0 9999px rgba(14,10,28,.55)', outline: '2px solid #7C3AED', pointerEvents: 'none', transition: 'all .25s cubic-bezier(.4,0,.2,1)' }} />
        <div style={{ position: 'fixed', zIndex: 121, width: 300, top: ttTop, left: ttLeft, background: '#F4F6FA', backdropFilter: 'blur(38px) saturate(2)', WebkitBackdropFilter: 'blur(38px) saturate(2)', color: '#1C1638', borderRadius: 16, boxShadow: '0 24px 60px -16px rgba(20,10,60,.5)', overflow: 'hidden' }}>
          {progressBar}
          <div style={{ padding: 20 }}>{modBody}{nav}</div>
        </div>
      </>
    )
  }

  // ===== CARD CENTRAL (welcome, finish, ou fallback mobile) =====
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 120, background: 'rgba(14,10,28,.55)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ width: '100%', maxWidth: 460, background: '#F4F6FA', backdropFilter: 'blur(38px) saturate(2)', WebkitBackdropFilter: 'blur(38px) saturate(2)', color: '#1C1638', borderRadius: 16, boxShadow: '0 30px 80px -20px rgba(20,10,60,.5)', overflow: 'hidden' }}>
        {progressBar}
        <div style={{ padding: 24 }}>{body}{nav}</div>
      </div>
    </div>
  )
}
