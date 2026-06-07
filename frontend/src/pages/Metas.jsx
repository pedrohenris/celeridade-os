/**
 * Metas.jsx — Gestão de Metas, premiações e incentivos (dentro do ERP).
 * Admin/sócio/diretora criam e editam; demais veem read-only.
 * Botão "Abrir Modo TV" lança o painel fullscreen /metas-tv em nova aba.
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import MetaModal from '../components/metas/MetaModal.jsx'
import IncentivoModal from '../components/metas/IncentivoModal.jsx'
import { calcularProgresso, pctMeta, corridaIncentivo, fmtValor, METRICA_LABEL } from '../lib/metas.js'

const TIPO_ALVO_LABEL = { empresa: 'Empresa', metrica: 'Empresa', setor: 'Setor', pessoa: 'Pessoa' }

function countdown(fimISO) {
  if (!fimISO) return null
  const ms = new Date(fimISO).getTime() - Date.now()
  if (ms <= 0) return 'Encerrado'
  const d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000)
  if (d > 0) return `Faltam ${d}d ${h}h`
  const m = Math.floor((ms % 3600000) / 60000)
  return `Faltam ${h}h ${m}min`
}

export default function Metas() {
  const { isAdmin, isSocio, isDiretora } = useAuth()
  const podeEditar = isAdmin || isSocio || isDiretora

  const [loading, setLoading] = useState(true)
  const [metas, setMetas] = useState([])
  const [premiacoes, setPremiacoes] = useState([])
  const [incentivos, setIncentivos] = useState([])
  const [premios, setPremios] = useState([])
  const [vencedores, setVencedores] = useState([])
  const [dados, setDados] = useState({ parcelas: [], movimentacoes: [], deals: [], leads: [], profiles: [], setores: [] })

  const [metaModal, setMetaModal] = useState({ open: false, meta: null })
  const [incModal, setIncModal] = useState({ open: false, incentivo: null })

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const [mQ, mpQ, iQ, ipQ, ivQ, parc, mov, deals, leads, profs, set] = await Promise.all([
      supabase.from('metas').select('*').eq('ativo', true).order('ordem').order('created_at'),
      supabase.from('meta_premiacoes').select('*'),
      supabase.from('incentivos').select('*').order('created_at', { ascending: false }),
      supabase.from('incentivo_premios').select('*').order('posicao'),
      supabase.from('incentivo_vencedores').select('*'),
      supabase.from('parcelas').select('valor, data_pagamento, status'),
      supabase.from('movimentacoes').select('tipo, valor, data'),
      supabase.from('deals').select('status, valor, lead_id, data_fechamento, created_at'),
      supabase.from('leads').select('id, owner_id, created_at'),
      supabase.from('profiles').select('id, nome, avatar_url, role, ativo').eq('ativo', true),
      supabase.from('setores').select('id, nome'),
    ])
    setMetas(mQ.data ?? []); setPremiacoes(mpQ.data ?? [])
    setIncentivos(iQ.data ?? []); setPremios(ipQ.data ?? []); setVencedores(ivQ.data ?? [])
    setDados({
      parcelas: parc.data ?? [], movimentacoes: mov.data ?? [], deals: deals.data ?? [],
      leads: leads.data ?? [], profiles: profs.data ?? [], setores: set.data ?? [],
    })
    setLoading(false)
  }

  const profileById = useMemo(() => Object.fromEntries(dados.profiles.map(p => [p.id, p])), [dados.profiles])
  const setorById = useMemo(() => Object.fromEntries(dados.setores.map(s => [s.id, s])), [dados.setores])

  async function excluirMeta(id) {
    if (!confirm('Excluir esta meta?')) return
    await supabase.from('metas').delete().eq('id', id); load()
  }
  async function excluirIncentivo(id) {
    if (!confirm('Excluir este incentivo?')) return
    await supabase.from('incentivos').delete().eq('id', id); load()
  }
  async function marcarVencedor(inc, posicao, profileId, premioId) {
    if (!profileId) return
    await supabase.from('incentivo_vencedores').insert({ incentivo_id: inc.id, posicao, profile_id: profileId, premio_id: premioId ?? null })
    toast.success('Vencedor registrado! 🏆'); load()
  }
  async function removerVencedor(id) { await supabase.from('incentivo_vencedores').delete().eq('id', id); load() }

  function alvoLabel(m) {
    if (m.tipo_alvo === 'pessoa') return profileById[m.alvo_id]?.nome ?? 'Pessoa'
    if (m.tipo_alvo === 'setor') return setorById[m.alvo_id]?.nome ?? 'Setor'
    return TIPO_ALVO_LABEL[m.tipo_alvo] ?? 'Empresa'
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl">🎯 Metas & KPIs</h2>
          <p className="text-sm text-gray">Metas por empresa, setor e pessoa, premiações e incentivos relâmpago.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button className="btn-secondary" onClick={() => window.open('/metas-tv', '_blank')}>📺 Abrir Modo TV</button>
          {podeEditar && (
            <>
              <button className="btn-secondary" onClick={() => setIncModal({ open: true, incentivo: null })}>⚡ Novo incentivo</button>
              <button className="btn-primary" onClick={() => setMetaModal({ open: true, meta: null })}>+ Nova meta</button>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div className="card h-48 animate-pulse" />
      ) : (
        <>
          {/* METAS */}
          <section className="space-y-3">
            <div className="label-uppercase">Metas ativas</div>
            {metas.length === 0 ? (
              <div className="card p-8 text-center text-gray text-sm">Nenhuma meta ainda.{podeEditar && ' Clique em "+ Nova meta".'}</div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {metas.map(m => {
                  const atual = calcularProgresso(m, dados)
                  const pct = pctMeta(atual, m.valor_meta)
                  const prem = premiacoes.filter(p => p.meta_id === m.id)
                  return (
                    <div key={m.id} className="card p-4 space-y-3" style={{ borderLeft: `4px solid ${m.cor}` }}>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-lg">{m.icone}</span>
                            <h3 className="font-display font-bold text-[15px] truncate">{m.titulo}</h3>
                            {m.destaque && <span className="badge bg-yellow/20 text-yellow text-[10px]">TV</span>}
                          </div>
                          <div className="text-[11px] text-gray mt-0.5">{alvoLabel(m)} · {METRICA_LABEL[m.metrica] ?? m.metrica}</div>
                        </div>
                        {podeEditar && (
                          <div className="flex gap-2 shrink-0">
                            <button onClick={() => setMetaModal({ open: true, meta: m })} className="text-[12px] text-blue hover:underline">Editar</button>
                            <button onClick={() => excluirMeta(m.id)} className="text-[12px] text-gray hover:text-red">✕</button>
                          </div>
                        )}
                      </div>

                      {/* Progresso */}
                      <div>
                        <div className="flex items-baseline justify-between mb-1">
                          <span className="font-display font-bold text-lg" style={{ color: m.cor }}>{fmtValor(atual, m.unidade)}</span>
                          <span className="text-[12px] text-gray">de {fmtValor(m.valor_meta, m.unidade)} · <strong style={{ color: m.cor }}>{pct}%</strong></span>
                        </div>
                        <div className="h-3 rounded-pill bg-surface-2 overflow-hidden">
                          <div className="h-full rounded-pill transition-all duration-700" style={{ width: `${pct}%`, background: m.cor }} />
                        </div>
                      </div>

                      {/* Premiações */}
                      {prem.length > 0 && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          {prem.map(p => (
                            <span key={p.id} className="badge bg-surface-2 border border-border text-[11px]">
                              🎁 {p.titulo}{p.valor ? ` · ${fmtValor(p.valor, 'R$')}` : ''}{p.beneficiario ? ` (${p.beneficiario})` : ''}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* INCENTIVOS */}
          <section className="space-y-3">
            <div className="label-uppercase">⚡ Incentivos relâmpago</div>
            {incentivos.length === 0 ? (
              <div className="card p-8 text-center text-gray text-sm">Nenhum incentivo.{podeEditar && ' Crie um para engajar o time.'}</div>
            ) : (
              <div className="space-y-4">
                {incentivos.map(inc => {
                  const corrida = corridaIncentivo(inc, dados).slice(0, 6)
                  const max = Math.max(inc.alvo_quantidade || 1, ...corrida.map(c => c.valor), 1)
                  const incPremios = premios.filter(p => p.incentivo_id === inc.id)
                  const incVenc = vencedores.filter(v => v.incentivo_id === inc.id)
                  const cd = countdown(inc.janela_fim)
                  const encerrado = inc.status === 'encerrado' || cd === 'Encerrado'
                  return (
                    <div key={inc.id} className="card p-4 space-y-3" style={{ borderLeft: '4px solid #7C3CFF' }}>
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="min-w-0">
                          <h3 className="font-display font-bold text-[15px]">⚡ {inc.titulo}</h3>
                          {inc.descricao && <p className="text-[12px] text-gray mt-0.5">{inc.descricao}</p>}
                          <div className="text-[11px] text-gray mt-1">
                            Meta: {inc.alvo_quantidade} {METRICA_LABEL[inc.metrica] ?? inc.metrica} ·{' '}
                            <span className={encerrado ? 'text-red font-semibold' : 'text-green font-semibold'}>{cd ?? 'sem prazo'}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {incPremios.map(p => (
                            <span key={p.id} className="badge bg-purple/10 text-purple text-[11px]">
                              {['🥇','🥈','🥉'][p.posicao - 1] ?? `${p.posicao}º`} {p.valor ? fmtValor(p.valor, 'R$') : p.titulo}
                            </span>
                          ))}
                          {podeEditar && (
                            <>
                              <button onClick={() => setIncModal({ open: true, incentivo: inc })} className="text-[12px] text-blue hover:underline">Editar</button>
                              <button onClick={() => excluirIncentivo(inc.id)} className="text-[12px] text-gray hover:text-red">✕</button>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Corrida ao vivo */}
                      <div className="space-y-1.5">
                        {corrida.map((c, i) => {
                          const pct = Math.round((c.valor / max) * 100)
                          return (
                            <div key={c.profile.id} className="flex items-center gap-2">
                              <span className="text-[13px] w-6 text-center">{['🥇','🥈','🥉'][i] ?? `${i + 1}`}</span>
                              <span className="text-[12px] w-28 truncate">{c.profile.nome}</span>
                              <div className="flex-1 h-5 rounded-pill bg-surface-2 overflow-hidden">
                                <div className="h-full rounded-pill flex items-center justify-end pr-2" style={{ width: `${Math.max(pct, 6)}%`, background: i === 0 ? '#7C3CFF' : '#c9b6ff' }}>
                                  <span className="text-[10px] font-bold text-white">{c.valor}</span>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                        {corrida.length === 0 && <div className="text-[12px] text-gray">Sem participantes na janela ainda.</div>}
                      </div>

                      {/* Vencedores / marcar */}
                      {podeEditar && (
                        <div className="border-t border-border pt-3 space-y-2">
                          {incPremios.map(p => {
                            const venc = incVenc.find(v => v.posicao === p.posicao)
                            return (
                              <div key={p.id} className="flex items-center gap-2 text-[12px]">
                                <span className="w-16">{['🥇','🥈','🥉'][p.posicao - 1] ?? `${p.posicao}º`} {p.valor ? fmtValor(p.valor, 'R$') : ''}</span>
                                {venc ? (
                                  <>
                                    <span className="font-semibold text-purple">🏆 {profileById[venc.profile_id]?.nome ?? 'Vencedor'}</span>
                                    <button onClick={() => removerVencedor(venc.id)} className="text-gray hover:text-red text-[11px]">desfazer</button>
                                  </>
                                ) : (
                                  <select className="input text-[12px] py-1 w-48" defaultValue=""
                                    onChange={e => { if (e.target.value) marcarVencedor(inc, p.posicao, e.target.value, p.id) }}>
                                    <option value="">Marcar vencedor…</option>
                                    {corrida.map(c => <option key={c.profile.id} value={c.profile.id}>{c.profile.nome} ({c.valor})</option>)}
                                  </select>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}

      <MetaModal open={metaModal.open} meta={metaModal.meta} setores={dados.setores}
        profiles={dados.profiles.filter(p => ['vendedor', 'diretora_comercial'].includes(p.role))}
        onClose={() => setMetaModal({ open: false, meta: null })} onSaved={load} />
      <IncentivoModal open={incModal.open} incentivo={incModal.incentivo}
        onClose={() => setIncModal({ open: false, incentivo: null })} onSaved={load} />
    </div>
  )
}
