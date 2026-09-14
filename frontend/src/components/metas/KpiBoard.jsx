/**
 * KpiBoard.jsx — Quadro de KPIs semanal, editável inline, com categorias personalizáveis.
 * Espelha o quadro branco: por categoria, métricas com Agora/OK/Meta + acompanhamento diário.
 * "Agora" pode ser automático (vinculado aos filtros do CRM/Financeiro) ou manual.
 * Configuração rica (fonte + filtros) num drawer, no padrão de RH/CRM.
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../hooks/useAuth.jsx'
import { toast } from '../../lib/toast'
import { semanaDe, diasUteis, isoDate, agoraAuto, fonteLabelKpi } from '../../lib/metas.js'
import MetaKpiDrawer from './MetaKpiDrawer.jsx'

const CORES = ['#2222FF', '#19C37D', '#DB2777', '#7C3CFF', '#E67700', '#0EA5E9', '#14B8A6', '#FF9F1C']
const DIAS_LBL = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']

const parseMoney = (s) => { const n = parseFloat(String(s).replace(/[R$\s.]/g, '').replace(',', '.')); return isNaN(n) ? 0 : n }
const parseCount = (s) => { const n = parseFloat(String(s).replace(',', '.')); return isNaN(n) ? 0 : n }
const fmtMoney = (v) => 'R$' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: (Number(v) % 1 ? 2 : 0), maximumFractionDigits: 2 })
const fmtCell = (v, money) => (v === '' || v == null) ? '' : (money ? fmtMoney(v) : String(v))

function progColor(a, ok, meta) {
  if (meta > 0 && a >= meta) return '#2222FF'
  if (a >= ok && ok > 0) return '#19C37D'
  if (a > 0) return '#FF9F1C'
  return '#C9CEDC'
}

export default function KpiBoard({ dados, podeEditar }) {
  const { empresaId } = useAuth()
  const [categorias, setCategorias] = useState([])
  const [metas, setMetas] = useState([])
  const [diaMap, setDiaMap] = useState({})        // `${metaId}|${iso}` -> valor
  const [loading, setLoading] = useState(true)
  const [refDate, setRefDate] = useState(() => new Date())
  const [drawer, setDrawer] = useState(null)      // meta em edição no drawer

  const { inicio, fim } = useMemo(() => semanaDe(refDate), [refDate])
  const weekDays = useMemo(() => diasUteis(inicio), [inicio])

  useEffect(() => { load() /* eslint-disable-next-line */ }, [refDate])

  async function load() {
    setLoading(true)
    const [catQ, metQ] = await Promise.all([
      supabase.from('meta_categorias').select('*').eq('ativo', true).order('ordem').order('created_at'),
      supabase.from('metas').select('id,titulo,metrica,fonte,fonte_config,valor_ok,valor_meta,valor_atual_manual,unidade,cor,ordem,categoria_id')
        .eq('ativo', true).order('ordem').order('created_at'),
    ])
    const metasList = metQ.data ?? []
    const ids = metasList.map(m => m.id)
    let dias = []
    if (ids.length) {
      const { data } = await supabase.from('meta_dia').select('meta_id,data,valor')
        .in('meta_id', ids).gte('data', isoDate(inicio)).lte('data', isoDate(fim))
      dias = data ?? []
    }
    const dmap = {}
    for (const d of dias) dmap[`${d.meta_id}|${String(d.data).slice(0, 10)}`] = Number(d.valor)
    setCategorias(catQ.data ?? []); setMetas(metasList); setDiaMap(dmap); setLoading(false)
  }

  function agoraDe(m, cat) {
    if (m.metrica && m.metrica !== 'manual') {
      const v = agoraAuto(m, dados ?? {}, inicio, fim)
      return v == null ? 0 : v
    }
    if (cat?.tem_diario) {
      return weekDays.reduce((s, iso) => s + (Number(diaMap[`${m.id}|${iso}`]) || 0), 0)
    }
    return Number(m.valor_atual_manual || 0)
  }

  const patchMeta = (id, patch) => setMetas(prev => prev.map(m => m.id === id ? { ...m, ...patch } : m))

  async function salvarMeta(id, patch) {
    patchMeta(id, patch)
    const { error } = await supabase.from('metas').update(patch).eq('id', id)
    if (error) { toast.error('Falha ao salvar: ' + error.message); load() }
  }
  async function salvarDia(metaId, iso, raw) {
    const txt = String(raw).trim()
    const key = `${metaId}|${iso}`
    if (txt === '') {
      setDiaMap(prev => { const n = { ...prev }; delete n[key]; return n })
      await supabase.from('meta_dia').delete().eq('meta_id', metaId).eq('data', iso)
      return
    }
    const v = parseCount(txt)
    setDiaMap(prev => ({ ...prev, [key]: v }))
    const { error } = await supabase.from('meta_dia')
      .upsert({ meta_id: metaId, data: iso, valor: v, empresa_id: empresaId ?? undefined }, { onConflict: 'meta_id,data' })
    if (error) toast.error('Falha ao salvar dia: ' + error.message)
  }

  async function novaCategoria() {
    const ordem = Math.max(-1, ...categorias.map(c => c.ordem ?? 0)) + 1
    const { error } = await supabase.from('meta_categorias')
      .insert({ nome: 'Nova categoria', cor: CORES[categorias.length % CORES.length], tem_diario: false, e_moeda: false, ordem, empresa_id: empresaId ?? undefined })
    if (error) return toast.error(error.message)
    await load()
  }
  async function salvarCategoria(id, patch) {
    setCategorias(prev => prev.map(c => c.id === id ? { ...c, ...patch } : c))
    const { error } = await supabase.from('meta_categorias').update(patch).eq('id', id)
    if (error) { toast.error(error.message); load() }
  }
  async function removerCategoria(cat) {
    const n = metas.filter(m => m.categoria_id === cat.id).length
    if (!confirm(`Remover a categoria "${cat.nome}"${n ? ` e suas ${n} métrica(s)` : ''}?`)) return
    await supabase.from('metas').delete().eq('categoria_id', cat.id)
    await supabase.from('meta_categorias').delete().eq('id', cat.id)
    await load()
  }
  async function novaMetrica(cat) {
    const ordem = Math.max(-1, ...metas.filter(m => m.categoria_id === cat.id).map(m => m.ordem ?? 0)) + 1
    const { data, error } = await supabase.from('metas').insert({
      titulo: 'Nova métrica', metrica: 'manual', fonte: 'manual', tipo_alvo: 'empresa',
      categoria_id: cat.id, valor_ok: 0, valor_meta: 0, valor_atual_manual: 0,
      unidade: cat.e_moeda ? 'R$' : '', cor: cat.cor, ordem, ativo: true, empresa_id: empresaId ?? undefined,
    }).select().single()
    if (error) return toast.error(error.message)
    await load()
    if (data) setDrawer(data) // abre o drawer já pra configurar
  }
  async function removerMetrica(m) {
    if (!confirm(`Remover a métrica "${m.titulo}"?`)) return
    await supabase.from('metas').delete().eq('id', m.id)
    await load()
  }

  const semCategoria = metas.filter(m => !m.categoria_id)
  const grupos = [...categorias.map(c => ({ cat: c, itens: metas.filter(m => m.categoria_id === c.id) }))]
  if (semCategoria.length) grupos.push({ cat: { id: null, nome: 'Sem categoria', cor: '#94A3B8', tem_diario: false, e_moeda: false, _fixo: true }, itens: semCategoria })

  const rotuloSemana = `${inicio.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })} – ${fim.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}`
  const catDoDrawer = drawer && categorias.length ? categorias : []

  return (
    <div className="kpi">
      <style>{`
        .kpi .card2{background:linear-gradient(140deg,rgba(255,255,255,.52),rgba(255,255,255,.22));border:1px solid #E3E9F3;border-radius:16px;backdrop-filter:var(--glass-blur);-webkit-backdrop-filter:var(--glass-blur);box-shadow:var(--glass-shadow);margin-bottom:16px;overflow:hidden;}
        .kpi .chead{display:flex;align-items:center;gap:9px;padding:12px 12px 10px 14px;}
        .kpi .cdot{width:12px;height:12px;border-radius:50%;cursor:pointer;flex-shrink:0;box-shadow:0 0 0 3px rgba(0,0,0,.04);}
        .kpi .cdot:hover{transform:scale(1.15);}
        .kpi input.cn{font-size:15px;font-weight:750;letter-spacing:-.01em;border:none;background:transparent;outline:none;border-radius:6px;padding:2px 6px;color:#11121A;max-width:260px;}
        .kpi input.cn:focus{background:#F4F6FA;box-shadow:0 0 0 2px #2222FF;}
        .kpi .ccount{font-size:11.5px;color:#9AA0B4;font-weight:600;}
        .kpi .ctools{margin-left:auto;display:flex;align-items:center;gap:6px;}
        .kpi .tgl{font-size:11px;font-weight:700;border:1px solid #E3E9F3;background:#F4F6FA;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:#72758A;border-radius:7px;padding:5px 9px;cursor:pointer;}
        .kpi .tgl.on{background:rgba(34,34,255,.14);border-color:#E3E9F3;color:#2222FF;}
        .kpi .crm{width:28px;height:28px;border-radius:7px;border:1px solid #E3E9F3;background:#F4F6FA;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:#9AA0B4;cursor:pointer;font-size:13px;}
        .kpi .crm:hover{background:rgba(233,56,92,.18);border-color:#E3E9F3;color:#E9385C;}
        .kpi .tw{overflow-x:auto;}
        .kpi table{border-collapse:collapse;width:100%;min-width:560px;}
        .kpi thead th{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:#8A8FA5;text-align:center;padding:6px 8px;border-bottom:1px solid #E3E9F3;white-space:nowrap;background:#F4F6FA;}
        .kpi thead th.left{text-align:left;padding-left:16px;}
        .kpi thead th.day{width:40px;color:#72758A;}
        .kpi tbody td{padding:0 4px;border-bottom:1px solid #E3E9F3;height:48px;text-align:center;position:relative;}
        .kpi tbody tr:last-child td{border-bottom:none;}
        .kpi tbody tr:hover{background:#F4F6FA;}
        .kpi .metric{display:flex;align-items:center;gap:9px;padding:0 6px 0 12px;text-align:left;min-width:190px;}
        .kpi .mcolor{width:4px;height:22px;border-radius:3px;flex-shrink:0;}
        .kpi input.mn{font-weight:650;font-size:13.5px;border:none;background:transparent;outline:none;border-radius:5px;padding:3px 5px;flex:1;min-width:0;color:#11121A;}
        .kpi input.mn:hover{background:#F4F6FA;} .kpi input.mn:focus{background:#F4F6FA;box-shadow:0 0 0 2px #2222FF;}
        /* células editáveis com aparência de campo (padrão planilha) */
        .kpi input.ed{width:62px;border:1px solid #E3E9F3;background:#F4F6FA;text-align:center;font-size:13.5px;font-weight:600;font-variant-numeric:tabular-nums;border-radius:7px;padding:6px 2px;outline:none;color:#11121A;}
        .kpi input.ed:hover{border-color:#E3E9F3;background:#F4F6FA;} .kpi input.ed:focus{background:#F4F6FA;box-shadow:0 0 0 2px #2222FF;border-color:transparent;font-weight:700;}
        .kpi td.ok input.ed{color:#72758A;}
        .kpi input.day{width:40px;padding:6px 1px;}
        .kpi .agora{display:inline-flex;align-items:center;gap:6px;justify-content:center;flex-wrap:wrap;}
        .kpi .aval{font-weight:750;font-variant-numeric:tabular-nums;color:#11121A;}
        .kpi input.aval{width:74px;border:1px solid #E3E9F3;background:#F4F6FA;text-align:center;border-radius:7px;padding:5px 2px;outline:none;}
        .kpi input.aval:hover{border-color:#E3E9F3;background:#F4F6FA;} .kpi input.aval:focus{background:#F4F6FA;box-shadow:0 0 0 2px #2222FF;border-color:transparent;}
        .kpi .fbadge{font-size:9.5px;font-weight:800;letter-spacing:.02em;padding:3px 6px;border-radius:6px;cursor:pointer;user-select:none;border:1px solid transparent;white-space:nowrap;text-transform:capitalize;}
        .kpi .fbadge.auto{color:#19C37D;background:rgba(25,195,125,.12);} .kpi .fbadge.auto:hover{background:rgba(25,195,125,.2);}
        .kpi .fbadge.man{color:#72758A;background:#F4F6FA;border-color:#E3E9F3;} .kpi .fbadge.man:hover{color:#2222FF;border-color:rgba(34,34,255,.45);}
        .kpi .prog{width:150px;padding:0 14px;margin:0 auto;}
        .kpi .ptrack{height:7px;border-radius:99px;background:#F4F6FA;box-shadow:inset 0 1px 2px rgba(31,56,100,.08);overflow:hidden;position:relative;}
        .kpi .pfill{height:100%;border-radius:99px;transition:width .3s ease,background .3s;}
        .kpi .pok{position:absolute;top:-2px;width:2px;height:11px;background:#9AA0B4;opacity:.55;border-radius:2px;}
        .kpi .pcap{font-size:10.5px;color:#9AA0B4;font-weight:700;margin-top:4px;display:flex;justify-content:space-between;}
        .kpi .rowtools{position:absolute;right:4px;top:50%;transform:translateY(-50%);display:flex;gap:2px;opacity:0;transition:opacity .12s;}
        .kpi tr:hover .rowtools{opacity:1;}
        .kpi .rtb{width:24px;height:24px;border-radius:6px;border:none;background:transparent;color:#9AA0B4;cursor:pointer;font-size:12px;}
        .kpi .rtb:hover{background:rgba(34,34,255,.14);color:#2222FF;} .kpi .rtb.del:hover{background:rgba(233,56,92,.18);color:#E9385C;}
        .kpi .addrow{width:100%;text-align:left;padding:10px 16px;background:transparent;border:none;border-top:1px dashed #E3E9F3;color:#2222FF;font-size:12.5px;font-weight:700;cursor:pointer;}
        .kpi .addrow:hover{background:#F4F6FA;}
        .kpi .addcat{width:100%;display:flex;align-items:center;justify-content:center;gap:8px;padding:14px;background:#F4F6FA;border:1.5px dashed #E3E9F3;border-radius:14px;color:#72758A;font-size:13.5px;font-weight:700;cursor:pointer;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);}
        .kpi .addcat:hover{border-color:rgba(34,34,255,.4);color:#2222FF;background:rgba(34,34,255,.1);}
        .kpi .wknav{display:flex;align-items:center;gap:6px;background:linear-gradient(140deg,rgba(255,255,255,.55),rgba(255,255,255,.28));border:1px solid #E3E9F3;border-radius:999px;padding:4px 5px;backdrop-filter:blur(22px) saturate(1.8);-webkit-backdrop-filter:blur(22px) saturate(1.8);box-shadow:0 8px 24px rgba(26,52,96,.12),inset 0 1px 0 rgba(255,255,255,.85);}
        .kpi .wknav button{width:26px;height:26px;border-radius:50%;border:none;background:transparent;color:#72758A;cursor:pointer;font-size:15px;}
        .kpi .wknav button:hover{background:#F4F6FA;color:#2222FF;}
        .kpi .wknav .wk{font-size:12.5px;font-weight:700;padding:0 8px;min-width:120px;text-align:center;text-transform:capitalize;}
      `}</style>

      <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
        <div className="label-uppercase">Quadro de KPIs</div>
        <div className="wknav">
          <button onClick={() => setRefDate(d => { const n = new Date(d); n.setDate(n.getDate() - 7); return n })} aria-label="Semana anterior">‹</button>
          <span className="wk">{rotuloSemana}</span>
          <button onClick={() => setRefDate(d => { const n = new Date(d); n.setDate(n.getDate() + 7); return n })} aria-label="Próxima semana">›</button>
          <button className="wk" style={{ minWidth: 0, cursor: 'pointer' }} onClick={() => setRefDate(new Date())} title="Voltar para a semana atual">hoje</button>
        </div>
      </div>

      {loading ? (
        <div className="card h-40 animate-pulse" />
      ) : grupos.length === 0 ? (
        <div className="card p-8 text-center text-gray text-sm">Nenhuma categoria ainda.{podeEditar && ' Crie a primeira abaixo.'}</div>
      ) : grupos.map(({ cat, itens }, gi) => (
        <div className="card2 fade-up" style={{ animationDelay: `${gi * 60}ms` }} key={cat.id ?? 'sem'}>
          <div className="chead">
            <span className="cdot" style={{ background: cat.cor }} title={podeEditar && !cat._fixo ? 'Trocar cor' : ''}
              onClick={() => podeEditar && !cat._fixo && salvarCategoria(cat.id, { cor: CORES[(CORES.indexOf(cat.cor) + 1) % CORES.length] })} />
            {cat._fixo ? <span style={{ fontSize: 15, fontWeight: 750 }}>{cat.nome}</span> : (
              <input className="cn" defaultValue={cat.nome} disabled={!podeEditar}
                onBlur={e => { const v = e.target.value.trim() || 'Categoria'; if (v !== cat.nome) salvarCategoria(cat.id, { nome: v }) }}
                onKeyDown={e => e.key === 'Enter' && e.target.blur()} />
            )}
            <span className="ccount">{itens.length} métrica{itens.length === 1 ? '' : 's'}</span>
            {podeEditar && !cat._fixo && (
              <div className="ctools">
                <button className={`tgl ${cat.tem_diario ? 'on' : ''}`} title="Colunas de acompanhamento diário"
                  onClick={() => salvarCategoria(cat.id, { tem_diario: !cat.tem_diario })}>📅 Diário</button>
                <button className={`tgl ${cat.e_moeda ? 'on' : ''}`} title="Formatar valores em R$"
                  onClick={() => salvarCategoria(cat.id, { e_moeda: !cat.e_moeda })}>R$</button>
                <button className="crm" title="Remover categoria" onClick={() => removerCategoria(cat)}>✕</button>
              </div>
            )}
          </div>

          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th className="left">Métrica</th><th>Agora</th><th>OK</th><th>Meta</th>
                  {cat.tem_diario && DIAS_LBL.map(d => <th key={d} className="day">{d}</th>)}
                  <th>Progresso</th>
                </tr>
              </thead>
              <tbody>
                {itens.map(m => {
                  const money = !!cat.e_moeda
                  const auto = m.metrica && m.metrica !== 'manual'
                  const agora = agoraDe(m, cat)
                  const ok = Number(m.valor_ok || 0), meta = Number(m.valor_meta || 0)
                  const base = Math.max(meta, ok, agora, 1), col = progColor(agora, ok, meta)
                  const fl = fonteLabelKpi(m)
                  const agoraDireto = !auto && !cat.tem_diario
                  return (
                    <tr key={m.id}>
                      <td>
                        <div className="metric">
                          <span className="mcolor" style={{ background: cat.cor }} />
                          <input className="mn" defaultValue={m.titulo} disabled={!podeEditar}
                            onBlur={e => { const v = e.target.value.trim() || '—'; if (v !== m.titulo) salvarMeta(m.id, { titulo: v }) }}
                            onKeyDown={e => e.key === 'Enter' && e.target.blur()} />
                        </div>
                        {podeEditar && (
                          <div className="rowtools">
                            <button className="rtb" title="Configurar (fonte, filtros, meta)" onClick={() => setDrawer(m)}>⚙</button>
                            <button className="rtb del" title="Remover" onClick={() => removerMetrica(m)}>✕</button>
                          </div>
                        )}
                      </td>

                      <td>
                        <div className="agora">
                          {agoraDireto && podeEditar
                            ? <input className="aval" defaultValue={fmtCell(m.valor_atual_manual ?? 0, money)} onFocus={e => e.target.select()}
                                onBlur={e => salvarMeta(m.id, { valor_atual_manual: money ? parseMoney(e.target.value) : parseCount(e.target.value) })}
                                onKeyDown={e => e.key === 'Enter' && e.target.blur()} />
                            : <span className="aval">{fmtCell(agora, money)}</span>}
                          {podeEditar && (
                            <span className={`fbadge ${fl.auto ? 'auto' : 'man'}`} title="Configurar de onde vem o Agora" onClick={() => setDrawer(m)}>
                              {fl.auto ? '⚡ ' : '✎ '}{fl.texto}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="ok"><input className="ed" defaultValue={fmtCell(ok, money)} disabled={!podeEditar} onFocus={e => e.target.select()}
                        onBlur={e => salvarMeta(m.id, { valor_ok: money ? parseMoney(e.target.value) : parseCount(e.target.value) })}
                        onKeyDown={e => e.key === 'Enter' && e.target.blur()} /></td>
                      <td><input className="ed" defaultValue={fmtCell(meta, money)} disabled={!podeEditar} onFocus={e => e.target.select()}
                        onBlur={e => salvarMeta(m.id, { valor_meta: money ? parseMoney(e.target.value) : parseCount(e.target.value) })}
                        onKeyDown={e => e.key === 'Enter' && e.target.blur()} /></td>

                      {cat.tem_diario && weekDays.map((iso) => (
                        <td key={iso}><input className="ed day" defaultValue={fmtCell(diaMap[`${m.id}|${iso}`], false)} disabled={!podeEditar} onFocus={e => e.target.select()}
                          onBlur={e => salvarDia(m.id, iso, e.target.value)} onKeyDown={e => e.key === 'Enter' && e.target.blur()} /></td>
                      ))}

                      <td>
                        <div className="prog">
                          <div className="ptrack">
                            <div className="pfill" style={{ width: `${Math.min(100, Math.round(agora / base * 100))}%`, background: col }} />
                            <span className="pok" style={{ left: `${Math.min(100, Math.round(ok / base * 100))}%` }} />
                          </div>
                          <div className="pcap"><span style={{ color: col }}>{fmtCell(agora, money)}</span><span>meta {fmtCell(meta, money)}</span></div>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {itens.length === 0 && (
                  <tr><td colSpan={cat.tem_diario ? 11 : 5} style={{ padding: '18px', color: '#9AA0B4', fontSize: 12.5 }}>Nenhuma métrica nesta categoria ainda.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          {podeEditar && !cat._fixo && <button className="addrow" onClick={() => novaMetrica(cat)}>＋ Nova métrica</button>}
        </div>
      ))}

      {podeEditar && <button className="addcat" onClick={novaCategoria}>＋ Nova categoria</button>}

      {drawer && (
        <MetaKpiDrawer
          meta={drawer}
          categorias={catDoDrawer}
          profiles={dados?.profiles ?? []}
          onClose={() => setDrawer(null)}
          onSave={(patch) => salvarMeta(drawer.id, patch)}
          onDelete={() => { const m = drawer; setDrawer(null); removerMetrica(m) }}
        />
      )}
    </div>
  )
}
