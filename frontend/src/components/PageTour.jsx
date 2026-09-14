/**
 * PageTour.jsx — tour por PÁGINA. Botão minimalista "Iniciar tour no [aba]" +
 * spotlight nas principais funções daquela tela.
 * Uso: <PageTour pageName="Dashboard" steps={[{ el:'[data-tour-el="x"]', title, desc }, ...]} />
 * Os elementos-alvo precisam existir no DOM (marque com data-tour-el="...").
 */
import { useEffect, useState } from 'react'

const grad = 'linear-gradient(100deg,#7C3AED,#3B82F6)'

export default function PageTour({ pageName, steps = [] }) {
  const [open, setOpen] = useState(false)
  const [i, setI] = useState(0)
  const [rect, setRect] = useState(null)
  const step = steps[Math.min(i, Math.max(0, steps.length - 1))]

  useEffect(() => {
    if (!open) return
    const sel = step?.el
    const measure = () => {
      const el = sel ? document.querySelector(sel) : null
      if (!el) { setRect(null); return }
      const r = el.getBoundingClientRect()
      setRect({ top: r.top, left: r.left, width: r.width, height: r.height, bottom: r.bottom })
    }
    const el = sel ? document.querySelector(sel) : null
    if (el) el.scrollIntoView({ block: 'nearest' })
    const raf = requestAnimationFrame(measure)
    const t = setTimeout(measure, 220)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    // re-mede quando o layout muda (ex.: dados carregando deslocam os elementos)
    const ro = new ResizeObserver(measure)
    try { ro.observe(document.body) } catch { /* noop */ }
    return () => { cancelAnimationFrame(raf); clearTimeout(t); ro.disconnect(); window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true) }
  }, [open, i, step?.el])

  if (!open) {
    if (!steps.length) return null
    return (
      <button
        type="button"
        onClick={() => { setI(0); setOpen(true) }}
        className="inline-flex items-center gap-1.5 text-[12px] font-semibold rounded-full px-2.5 py-1.5 transition-colors hover:brightness-95"
        style={{ color: '#7C3AED', border: '1px solid rgba(124,58,237,.3)', background: 'rgba(124,58,237,.06)' }}
        title={`Conheça as principais funções de ${pageName}`}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3" /><path d="M12 17h.01" /></svg>
        Iniciar tour no {pageName}
      </button>
    )
  }

  const close = () => setOpen(false)
  const next = () => (i < steps.length - 1 ? setI(i + 1) : close())
  const back = () => setI(v => Math.max(0, v - 1))

  // posiciona o balão perto do elemento (abaixo; se não couber, acima); senão, centro
  let pos = { top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }
  if (rect) {
    const W = 300, H = 200
    const below = rect.bottom + 14
    const top = (below + H < window.innerHeight) ? below : Math.max(12, rect.top - H - 14)
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - W - 12))
    pos = { top, left, transform: 'none' }
  }

  return (
    <>
      <div onClick={(e) => e.stopPropagation()} style={{ position: 'fixed', inset: 0, zIndex: 130 }} />
      {rect
        ? <div style={{ position: 'fixed', zIndex: 130, top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12, borderRadius: 12, boxShadow: '0 0 0 9999px rgba(14,10,28,.5)', outline: '2px solid #7C3AED', pointerEvents: 'none', transition: 'all .25s cubic-bezier(.4,0,.2,1)' }} />
        : <div style={{ position: 'fixed', inset: 0, zIndex: 130, background: 'rgba(14,10,28,.5)', backdropFilter: 'blur(3px)' }} />}

      <div style={{ position: 'fixed', zIndex: 131, width: 300, ...pos, background: '#F4F6FA', backdropFilter: 'blur(38px) saturate(2)', WebkitBackdropFilter: 'blur(38px) saturate(2)', color: '#1C1638', borderRadius: 16, boxShadow: '0 24px 60px -16px rgba(20,10,60,.5)', overflow: 'hidden' }}>
        <div style={{ height: 4, background: '#EFEDF7' }}>
          <div style={{ height: '100%', width: `${((i + 1) / steps.length) * 100}%`, background: grad, transition: 'width .3s ease' }} />
        </div>
        <div style={{ padding: 18 }}>
          <div className="text-[11px] font-semibold" style={{ color: '#9A95B0' }}>Passo {i + 1} de {steps.length}</div>
          <h3 className="text-[16.5px] font-bold leading-tight" style={{ marginTop: 2 }}>{step.title}</h3>
          <p className="text-[13.5px]" style={{ marginTop: 8, color: '#5A5478' }}>{step.desc}</p>
          <div className="flex items-center justify-between" style={{ marginTop: 16 }}>
            <button onClick={close} className="text-[12.5px] font-semibold" style={{ color: '#9A95B0' }}>Fechar</button>
            <div className="flex items-center gap-2">
              {i > 0 && <button onClick={back} className="text-[13px] font-semibold rounded-lg" style={{ color: '#5A5478', padding: '6px 12px' }}>Voltar</button>}
              <button onClick={next} className="text-[13px] font-semibold rounded-lg text-white" style={{ background: grad, padding: '6px 16px', boxShadow: '0 10px 22px -10px rgba(99,70,220,.6)' }}>
                {i < steps.length - 1 ? 'Avançar' : 'Concluir'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
