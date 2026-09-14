/**
 * Ga4Panel.jsx — tráfego do site/blog via Google Analytics 4.
 * Seletor Tudo · Site · Blog (filtra por domínio no GA) + visão geral (30d)
 * + de onde vêm as visitas (por canal) + top páginas + quebra por domínio.
 */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ga4Report } from '../../lib/ga4.js'

const compact = v => v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1) + 'k' : String(v)
const labelCss = { fontSize: 12, fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em', color: 'var(--cm-muted,#8b8fa3)', margin: '0 0 10px' }
const ESCOPOS = [['todos', 'Tudo'], ['site', 'Site'], ['blog', 'Blog']]

export default function Ga4Panel() {
  const [escopo, setEscopo] = useState('todos')
  const [data, setData] = useState(null)
  const [erro, setErro] = useState(null)
  const [reconnect, setReconnect] = useState(false)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancel = false
    setLoading(true); setErro(null); setReconnect(false)
    ga4Report(escopo)
      .then(d => { if (!cancel) setData(d) })
      .catch(e => { if (!cancel) { setErro(e.message); setReconnect(!!e.needReconnect) } })
      .finally(() => { if (!cancel) setLoading(false) })
    return () => { cancel = true }
  }, [escopo])

  const { overview = {}, canais = [], paginas = [], dominios = [] } = data || {}
  const maxC = Math.max(1, ...canais.map(c => c.sessoes))
  // Blog vive em blog.aistart.com.br → conta por domínio (hostName). Sempre o total (report não filtrado).
  const blogViews = dominios.filter(d => /blog\./i.test(d.host)).reduce((s, d) => s + d.views, 0)

  return (
    <div className="cm-panel" style={{ marginBottom: 14 }}>
      <div className="cm-panel-header">
        <h3 className="cm-panel-title">Tráfego — últimos 30 dias</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ display: 'inline-flex', gap: 2, padding: 3, borderRadius: 8, background: '#F4F6FA', border: '1px solid var(--cm-line,rgba(255,255,255,.08))' }}>
            {ESCOPOS.map(([k, l]) => (
              <button key={k} type="button" onClick={() => setEscopo(k)} style={{
                fontSize: 12, fontWeight: 700, padding: '4px 12px', borderRadius: 6, cursor: 'pointer', border: 'none',
                background: escopo === k ? '#2222FF' : 'transparent',
                color: escopo === k ? '#fff' : 'var(--cm-muted,#8b8fa3)',
              }}>{l}</button>
            ))}
          </div>
          <span className="cm-status-pill approved">Google Analytics</span>
        </div>
      </div>

      <div className="cm-panel-body">
        {loading ? (
          <div className="cm-empty">Carregando Google Analytics…</div>
        ) : erro ? (
          <div className="cm-empty" style={{ textAlign: 'center' }}>
            <p style={{ marginBottom: reconnect ? 10 : 0 }}>{erro}</p>
            {reconnect && <Link to="/perfil" className="cm-btn yellow" style={{ textDecoration: 'none' }}>Reconectar Google em Integrações</Link>}
          </div>
        ) : (<>
          {/* KPIs */}
          <div className="cm-types" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(120px,1fr))', margin: '0 0 18px' }}>
            {[['Usuários', overview.usuarios], ['Sessões', overview.sessoes], ['Pageviews', overview.pageviews], ['Novos', overview.novos], ['Blog (views)', blogViews]].map(([l, v]) => (
              <article key={l} className="cm-type" style={{ alignItems: 'flex-start', textAlign: 'left' }}>
                <span style={{ fontSize: 11, color: 'var(--cm-muted,#8b8fa3)', fontWeight: 800 }}>{l}</span>
                <h3 style={{ margin: '4px 0 0', fontSize: 24 }}>{compact(v || 0)}</h3>
              </article>
            ))}
          </div>

          {/* Tráfego por domínio (site × blog) — sempre o total, independente do filtro acima */}
          {dominios.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, margin: '0 0 18px' }}>
              {dominios.slice(0, 6).map(d => {
                const isBlog = /blog\./i.test(d.host)
                return (
                  <span key={d.host} style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12,
                    padding: '5px 10px', borderRadius: 8,
                    background: isBlog ? 'rgba(34,34,255,.10)' : 'rgba(255,255,255,.05)',
                    border: `1px solid ${isBlog ? 'rgba(34,34,255,.35)' : 'var(--cm-line,rgba(255,255,255,.08))'}`,
                  }}>
                    <span style={{ opacity: .85 }}>{isBlog ? '📝' : '🌐'} {d.host}</span>
                    <strong>{compact(d.views)}</strong>
                    <span style={{ opacity: .6, fontSize: 11 }}>views</span>
                  </span>
                )
              })}
            </div>
          )}

          {escopo === 'blog' && (overview.pageviews || 0) === 0 && (
            <div className="cm-empty" style={{ marginBottom: 14 }}>
              Ainda sem visitas do blog processadas. A tag de medição foi instalada agora — no <strong>Tempo real</strong> do GA aparece na hora, mas no relatório de 30 dias o Google leva algumas horas pra consolidar.
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 }}>
            {/* De onde vêm */}
            <div>
              <p style={labelCss}>De onde vêm as visitas</p>
              {canais.length === 0 ? <div className="cm-empty">Sem dados.</div> : canais.map(c => (
                <div key={c.canal} style={{ marginBottom: 9 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 3 }}>
                    <span>{c.canal}</span><span style={{ fontWeight: 800 }}>{compact(c.sessoes)}</span>
                  </div>
                  <div style={{ height: 7, borderRadius: 6, background: '#F4F6FA', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${(c.sessoes / maxC) * 100}%`, background: '#2222FF', borderRadius: 6 }} />
                  </div>
                </div>
              ))}
            </div>
            {/* Top páginas */}
            <div>
              <p style={labelCss}>Páginas mais vistas</p>
              {paginas.length === 0 ? <div className="cm-empty">Sem dados.</div> : paginas.slice(0, 8).map(p => (
                <div key={p.path} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: 12.5, padding: '5px 0', borderBottom: '1px solid var(--cm-line,rgba(255,255,255,.07))' }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.path}</span>
                  <span style={{ fontWeight: 800, flexShrink: 0 }}>{compact(p.views)}</span>
                </div>
              ))}
            </div>
          </div>
        </>)}
      </div>
    </div>
  )
}
