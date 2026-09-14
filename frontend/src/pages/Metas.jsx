/**
 * Metas.jsx — Gestão de Metas, premiações e incentivos (dentro do ERP).
 * Admin/sócio/diretora criam e editam; demais veem read-only.
 * Botão "Abrir Modo TV" lança o painel fullscreen /metas-tv em nova aba.
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import PageTour from '../components/PageTour.jsx'

const METAS_TOUR = [
  { el: '[data-tour-el="metas-tv"]', title: 'Modo TV', desc: 'Abra o painel em tela cheia para exibir metas e ranking para o time.' },
  { el: '[data-tour-el="metas-novo"]', title: 'Metas e incentivos', desc: 'Crie metas (empresa, setor, pessoa) e incentivos relâmpago premiados.' },
]
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import MetaModal from '../components/metas/MetaModal.jsx'
import IncentivoModal from '../components/metas/IncentivoModal.jsx'
import { calcularProgresso, pctMeta, corridaIncentivo, fmtValor, METRICA_LABEL } from '../lib/metas.js'
import { IconMetas } from '../components/Icons.jsx'
import KpiBoard from '../components/metas/KpiBoard.jsx'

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
    const [mQ, mpQ, iQ, ipQ, ivQ, progQ, parc, mov, deals, leads, profs, set] = await Promise.all([
      supabase.from('metas').select('*').eq('ativo', true).order('ordem').order('created_at'),
      supabase.from('meta_premiacoes').select('*'),
      supabase.from('incentivos').select('*').order('created_at', { ascending: false }),
      supabase.from('incentivo_premios').select('*').order('posicao'),
      supabase.from('incentivo_vencedores').select('*'),
      supabase.from('incentivo_progresso').select('incentivo_id, profile_id, valor'),
      // Estes selects alimentam lib/financeiro.js. Ele decide o que é receita e o
      // que saiu do caixa lendo status/pago_por/forma_pagamento/reembolsado — e um
      // campo AUSENTE chega como undefined, que passa nos testes de `== null`.
      // Faltando `status`, TODA entrada virava recebida e TODA saída virava efetiva:
      // o caixa aparecia como R$32.307 em vez de R$0. Não reduza esta lista.
      supabase.from('parcelas').select('valor, data_pagamento, data_vencimento, status'),
      supabase.from('movimentacoes')
        .select('tipo, valor, data, status, pago_por, forma_pagamento, reembolsado, data_reembolso'),
      supabase.from('deals').select('status, valor, lead_id, produto, data_fechamento, created_at'),
      supabase.from('leads').select('id, owner_id, responsavel, temperatura, status, adquirido_em, created_at'),
      supabase.from('profiles').select('id, nome, avatar_url, role, ativo').eq('ativo', true),
      supabase.from('setores').select('id, nome'),
    ])
    setMetas(mQ.data ?? []); setPremiacoes(mpQ.data ?? [])
    setIncentivos(iQ.data ?? []); setPremios(ipQ.data ?? []); setVencedores(ivQ.data ?? [])
    const progresso = {}
    for (const r of (progQ.data ?? [])) progresso[`${r.incentivo_id}:${r.profile_id}`] = Number(r.valor || 0)
    setDados({
      parcelas: parc.data ?? [], movimentacoes: mov.data ?? [], deals: deals.data ?? [],
      leads: leads.data ?? [], profiles: profs.data ?? [], setores: set.data ?? [], progresso,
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

  // Lança/atualiza o valor manual de uma pessoa num incentivo de métrica 'manual'
  async function salvarProgresso(incentivoId, profileId, valor) {
    const v = Number(valor) || 0
    setDados(d => ({ ...d, progresso: { ...d.progresso, [`${incentivoId}:${profileId}`]: v } }))
    const { error } = await supabase.from('incentivo_progresso')
      .upsert({ incentivo_id: incentivoId, profile_id: profileId, valor: v, updated_at: new Date().toISOString() },
        { onConflict: 'incentivo_id,profile_id' })
    if (error) toast.error('Falha ao salvar: ' + error.message)
  }

  // Atualiza rápido o valor atual de uma meta manual (sem abrir o modal)
  async function atualizarMetaManual(metaId, valor) {
    const v = Number(valor) || 0
    setMetas(prev => prev.map(m => m.id === metaId ? { ...m, valor_atual_manual: v } : m))
    const { error } = await supabase.from('metas').update({ valor_atual_manual: v }).eq('id', metaId)
    if (error) toast.error('Falha ao salvar: ' + error.message)
  }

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
          <h2 className="font-display font-bold text-xl flex items-center gap-2"><span className="text-blue"><IconMetas width={20} height={20} /></span> Metas & KPIs</h2>
          <p className="text-sm text-gray">Metas por empresa, setor e pessoa, premiações e incentivos relâmpago.</p>
          <div className="mt-2"><PageTour pageName="Metas" steps={METAS_TOUR} /></div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button data-tour-el="metas-tv" className="btn-secondary flex items-center gap-1.5" onClick={() => window.open('/metas-tv', '_blank')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="14" rx="2" /><path d="M8 21h8M12 17v4" /></svg>
            Abrir Modo TV
          </button>
          {podeEditar && (
            <>
              <button className="btn-secondary" onClick={() => setIncModal({ open: true, incentivo: null })}>⚡ Novo incentivo</button>
              <button data-tour-el="metas-novo" className="btn-primary" onClick={() => setMetaModal({ open: true, meta: null })}>+ Nova meta</button>
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div className="card h-48 animate-pulse" />
      ) : (
        <>
          {/* QUADRO DE KPIs — editável, por categoria (substitui a antiga grade de cartões) */}
          <KpiBoard dados={dados} podeEditar={podeEditar} />

          {/* INCENTIVOS */}
          <section className="space-y-3">
            <div className="label-uppercase">⚡ Incentivos relâmpago</div>
            {incentivos.length === 0 ? (
              <div className="card p-8 text-center text-gray text-sm">Nenhum incentivo.{podeEditar && ' Crie um para engajar o time.'}</div>
            ) : (
              <div className="space-y-4">
                {incentivos.map(inc => {
                  const corridaFull = corridaIncentivo(inc, dados)
                  // Manual: mostra todos (você lança o valor de cada um). Auto: top 6 (placar).
                  const corrida = inc.metrica === 'manual' ? corridaFull : corridaFull.slice(0, 6)
                  const max = Math.max(inc.alvo_quantidade || 1, ...corrida.map(c => c.valor), 1)
                  const incPremios = premios.filter(p => p.incentivo_id === inc.id)
                  const incVenc = vencedores.filter(v => v.incentivo_id === inc.id)
                  const cd = countdown(inc.janela_fim)
                  const encerrado = inc.status === 'encerrado' || cd === 'Encerrado'
                  return (
                    <div key={inc.id} className="card glass-roxo hover-lift p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2 flex-wrap">
                        <div className="min-w-0">
                          <h3 className="font-display font-bold text-[15px] flex items-center gap-1.5"><span className="text-yellow"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z" /></svg></span> {inc.titulo}</h3>
                          {inc.descricao && <p className="text-[12px] text-gray mt-0.5">{inc.descricao}</p>}
                          <div className="text-[11px] text-gray mt-1">
                            Meta: {inc.alvo_quantidade} {inc.metrica === 'manual' ? (inc.unidade || 'un.') : (METRICA_LABEL[inc.metrica] ?? inc.metrica)} ·{' '}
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
                              {inc.metrica === 'manual' && podeEditar && (
                                <input
                                  type="number"
                                  defaultValue={c.valor}
                                  onBlur={e => salvarProgresso(inc.id, c.profile.id, e.target.value)}
                                  className="input w-16 py-1 text-[12px] text-center"
                                  title={`Lançar ${inc.unidade || 'valor'} de ${c.profile.nome}`}
                                />
                              )}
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
