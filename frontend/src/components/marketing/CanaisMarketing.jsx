/**
 * CanaisMarketing.jsx — central de canais de aquisição (Fase 1).
 * Grid de canais + estratégia editável por canal (objetivo, público, cadência, KPIs).
 * Métricas reais por canal entram nas próximas fases (GA4, YouTube).
 */
import { useEffect, useState } from 'react'
import { listarCanais, atualizarCanal } from '../../lib/canais.js'
import { toast } from '../../lib/toast'
import Ga4Panel from './Ga4Panel.jsx'

const HINT = {
  instagram: 'Conteúdo e métricas no dashboard acima',
  blog: 'Tráfego e SEO via Google Analytics (Fase 2)',
  paginas: 'Sessões e conversões via Google Analytics (Fase 2)',
  youtube: 'Inscritos, views e retenção (Fase 3)',
  linkedin: 'Planejado — espaço reservado',
}

const inp = {
  width: '100%', background: '#F4F6FA', border: '1px solid #E3E9F3',
  backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
  boxShadow: 'inset 0 1px 2px rgba(31,56,100,.06)',
  borderRadius: 12, padding: '10px 12px', color: 'inherit', fontSize: 13, fontFamily: 'inherit', outline: 'none',
}
const lbl = { display: 'block', fontSize: 11, fontWeight: 800, letterSpacing: '.04em', textTransform: 'uppercase', color: 'var(--cm-muted, #8b8fa3)', marginBottom: 6 }

export default function CanaisMarketing() {
  const [canais, setCanais] = useState([])
  const [sel, setSel] = useState(null)        // canal selecionado (obj)
  const [form, setForm] = useState({})
  const [salvando, setSalvando] = useState(false)

  useEffect(() => { listarCanais().then(setCanais) }, [])

  function abrir(c) {
    if (sel?.id === c.id) { setSel(null); return }
    setSel(c)
    setForm({ objetivo: c.objetivo ?? '', publico_alvo: c.publico_alvo ?? '', cadencia: c.cadencia ?? '', kpis_alvo: c.kpis_alvo ?? '', responsavel: c.responsavel ?? '', notas: c.notas ?? '' })
  }

  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }))

  async function salvar() {
    if (!sel) return
    setSalvando(true)
    try {
      await atualizarCanal(sel.id, form)
      setCanais(cs => cs.map(c => c.id === sel.id ? { ...c, ...form } : c))
      toast.success(`Estratégia de ${sel.nome} salva.`)
    } catch (e) { toast.error(e.message || 'Falha ao salvar.') }
    finally { setSalvando(false) }
  }

  const preenchido = c => [c.objetivo, c.publico_alvo, c.cadencia, c.kpis_alvo].some(Boolean)

  return (
    <section style={{ marginBottom: 22 }}>
      <div className="cm-panel-header" style={{ padding: 0, marginBottom: 14 }}>
        <h3 className="cm-panel-title">Canais de aquisição</h3>
        <span className="cm-status-pill">{canais.filter(c => c.status === 'ativo').length} ativos</span>
      </div>

      <Ga4Panel />

      <div className="cm-types" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', margin: 0 }}>
        {canais.map(c => (
          <article key={c.id} className="cm-type"
            onClick={() => c.status !== 'em_breve' && abrir(c)}
            style={{ cursor: c.status === 'em_breve' ? 'default' : 'pointer', opacity: c.status === 'em_breve' ? 0.6 : 1,
              textAlign: 'left', alignItems: 'flex-start', gap: 6,
              border: '1px solid #E3E9F3',
              background: sel?.id === c.id
                ? `linear-gradient(140deg, ${c.cor}3D, rgba(255,255,255,0.22) 62%)`
                : undefined,
              boxShadow: sel?.id === c.id ? '0 18px 48px rgba(31,56,100,.22)' : undefined }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
              <span style={{ width: 12, height: 12, borderRadius: 4, background: c.cor, flexShrink: 0 }} />
              <h3 style={{ margin: 0, flex: 1 }}>{c.nome}</h3>
              {c.status === 'em_breve'
                ? <span className="glass-chip" style={{ fontSize: 9, fontWeight: 800, color: '#44506A', borderRadius: 20, padding: '2px 7px' }}>EM BREVE</span>
                : preenchido(c) ? <span style={{ fontSize: 13, color: '#0FA968' }}>✓</span> : <span style={{ fontSize: 10, color: '#E08600', fontWeight: 800 }}>definir</span>}
            </div>
            <span style={{ fontSize: 11.5, lineHeight: 1.4 }}>{HINT[c.canal] ?? ''}</span>
          </article>
        ))}
      </div>

      {sel && (
        <div className="cm-panel" style={{ marginTop: 14, background: `linear-gradient(140deg, ${sel.cor}2E, rgba(255,255,255,0.30) 62%)` }}>
          <div className="cm-panel-header">
            <h3 className="cm-panel-title">Estratégia · {sel.nome}</h3>
            <button className="cm-btn ghost" onClick={() => setSel(null)} style={{ fontSize: 12 }}>Fechar</button>
          </div>
          <div className="cm-panel-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={lbl}>Objetivo do canal</label>
              <textarea style={{ ...inp, minHeight: 56 }} value={form.objetivo} onChange={set('objetivo')} placeholder="Ex.: gerar leads qualificados de clínicas via conteúdo educativo." />
            </div>
            <div>
              <label style={lbl}>Público-alvo</label>
              <textarea style={{ ...inp, minHeight: 56 }} value={form.publico_alvo} onChange={set('publico_alvo')} placeholder="Quem queremos alcançar neste canal" />
            </div>
            <div>
              <label style={lbl}>Cadência</label>
              <input style={inp} value={form.cadencia} onChange={set('cadencia')} placeholder="Ex.: 3 posts/semana + 1 reel" />
            </div>
            <div>
              <label style={lbl}>KPIs-alvo</label>
              <input style={inp} value={form.kpis_alvo} onChange={set('kpis_alvo')} placeholder="Ex.: 50k alcance/mês · 30 leads/mês" />
            </div>
            <div>
              <label style={lbl}>Responsável</label>
              <input style={inp} value={form.responsavel} onChange={set('responsavel')} placeholder="Quem cuida deste canal" />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={lbl}>Notas / playbook</label>
              <textarea style={{ ...inp, minHeight: 64 }} value={form.notas} onChange={set('notas')} placeholder="Tom de voz, formatos que funcionam, referências…" />
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <button className="cm-btn yellow" onClick={salvar} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar estratégia'}</button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
