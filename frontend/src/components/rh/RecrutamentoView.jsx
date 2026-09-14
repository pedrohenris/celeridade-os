/**
 * RecrutamentoView.jsx — ATS leve. Vagas + candidatos por etapa (kanban simples).
 * Ao mover um candidato para "contratado", oferece criar o colaborador.
 * Props: setores, cargos, onColaboradorCriado()
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { toast } from '../../lib/toast'
import { useAuth } from '../../hooks/useAuth.jsx'
import { TIPO_CONTRATACAO } from '../../lib/rh.js'

const ETAPAS = [
  { v: 'triagem', l: 'Triagem', cor: '#94A3B8' },
  { v: 'entrevista', l: 'Entrevista', cor: '#3B82F6' },
  { v: 'teste', l: 'Teste', cor: '#A855F7' },
  { v: 'proposta', l: 'Proposta', cor: '#FDAB3D' },
  { v: 'contratado', l: 'Contratado', cor: '#19C37D' },
  { v: 'reprovado', l: 'Reprovado', cor: '#FF4D6D' },
]
const STATUS_VAGA = [{ v: 'aberta', l: 'Aberta' }, { v: 'pausada', l: 'Pausada' }, { v: 'fechada', l: 'Fechada' }]

export default function RecrutamentoView({ setores = [], cargos = [], onColaboradorCriado }) {
  const { empresaId } = useAuth()
  const [carreirasUrl, setCarreirasUrl] = useState('')
  const [vagas, setVagas] = useState([])
  const [candidatos, setCandidatos] = useState([])
  const [vagaSel, setVagaSel] = useState(null)

  useEffect(() => {
    if (!empresaId) return
    supabase.from('empresas').select('slug').eq('id', empresaId).maybeSingle()
      .then(({ data }) => { if (data?.slug) setCarreirasUrl(`${window.location.origin}/carreiras/${data.slug}`) })
  }, [empresaId])
  const [novaVaga, setNovaVaga] = useState({ titulo: '', setor_id: '', cargo_id: '', tipo_contratacao: 'clt', qtd: '1' })
  const [novoCand, setNovoCand] = useState({ nome: '', email: '', telefone: '', origem: '' })

  useEffect(() => { load() }, [])
  async function load() {
    const [v, c] = await Promise.all([
      supabase.from('vagas').select('*').order('created_at', { ascending: false }),
      supabase.from('candidatos').select('*').order('created_at', { ascending: false }),
    ])
    setVagas(v.data ?? []); setCandidatos(c.data ?? [])
    setVagaSel((cur) => cur ?? v.data?.[0]?.id ?? null)
  }

  const setVaga = (k) => (e) => setNovaVaga((f) => ({ ...f, [k]: e.target.value }))
  const setCand = (k) => (e) => setNovoCand((f) => ({ ...f, [k]: e.target.value }))
  const vaga = useMemo(() => vagas.find((v) => v.id === vagaSel) ?? null, [vagas, vagaSel])
  const candsDaVaga = useMemo(() => candidatos.filter((c) => c.vaga_id === vagaSel), [candidatos, vagaSel])

  async function criarVaga() {
    if (!novaVaga.titulo.trim()) return toast.error('Informe o título da vaga.')
    const { data, error } = await supabase.from('vagas').insert({
      titulo: novaVaga.titulo.trim(), setor_id: novaVaga.setor_id || null, cargo_id: novaVaga.cargo_id || null,
      tipo_contratacao: novaVaga.tipo_contratacao, qtd: Number(novaVaga.qtd) || 1,
    }).select().single()
    if (error) return toast.error(error.message)
    setNovaVaga({ titulo: '', setor_id: '', cargo_id: '', tipo_contratacao: 'clt', qtd: '1' })
    await load(); setVagaSel(data.id)
  }
  async function mudarStatusVaga(status) { await supabase.from('vagas').update({ status }).eq('id', vagaSel); load() }
  async function excluirVaga() {
    if (!confirm('Excluir a vaga e seus candidatos?')) return
    await supabase.from('vagas').delete().eq('id', vagaSel); setVagaSel(null); load()
  }

  async function addCandidato() {
    if (!novoCand.nome.trim()) return toast.error('Informe o nome do candidato.')
    const { error } = await supabase.from('candidatos').insert({
      vaga_id: vagaSel, nome: novoCand.nome.trim(), email: novoCand.email || null, telefone: novoCand.telefone || null, origem: novoCand.origem || null,
    })
    if (error) return toast.error(error.message)
    setNovoCand({ nome: '', email: '', telefone: '', origem: '' }); load()
  }
  async function moverCandidato(cand, etapa) {
    await supabase.from('candidatos').update({ etapa }).eq('id', cand.id)
    if (etapa === 'contratado' && confirm(`Criar colaborador a partir de "${cand.nome}"?`)) {
      const { error } = await supabase.from('colaboradores').insert({
        nome: cand.nome, email: cand.email, telefone: cand.telefone,
        cargo_id: vaga?.cargo_id ?? null, setor_id: vaga?.setor_id ?? null,
        tipo_contratacao: vaga?.tipo_contratacao ?? 'clt', status: 'experiencia',
      })
      if (error) toast.error('Vaga atualizada, mas falhou criar colaborador: ' + error.message)
      else { toast.success('Colaborador criado!'); onColaboradorCriado?.() }
    }
    load()
  }
  async function removerCand(id) { await supabase.from('candidatos').delete().eq('id', id); load() }

  return (
    <div className="space-y-4">
      {/* Link público da página de carreiras */}
      {carreirasUrl && (
        <div className="card p-3 flex items-center gap-2 flex-wrap bg-blue/5 border-blue/30">
          <span className="text-[12px] font-semibold text-blue">Página de carreiras pública:</span>
          <a href={carreirasUrl} target="_blank" rel="noreferrer" className="text-[12px] text-blue-light underline truncate">{carreirasUrl}</a>
          <button className="text-[12px] text-blue hover:underline" onClick={() => { navigator.clipboard?.writeText(carreirasUrl); toast.success('Link copiado!') }}>copiar</button>
          <span className="text-[11px] text-gray">· vagas <strong>abertas</strong> aparecem aqui; candidaturas caem na etapa Triagem.</span>
        </div>
      )}

      {/* Vagas */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="label-uppercase">Vagas</span>
          {vagas.map((v) => (
            <button key={v.id} onClick={() => setVagaSel(v.id)} className={['px-3 py-1.5 rounded-input text-[12px] font-semibold border', v.id === vagaSel ? 'bg-blue text-white border-blue' : 'bg-surface-2 border-border text-gray hover:text-text-primary'].join(' ')}>
              {v.titulo} {v.status !== 'aberta' && <span className="opacity-70">({v.status})</span>}
            </button>
          ))}
          {vagas.length === 0 && <span className="text-[12px] text-gray">Nenhuma vaga ainda.</span>}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-2 pt-2 border-t border-border">
          <input className="input text-[13px] md:col-span-2" placeholder="Nova vaga (título)" value={novaVaga.titulo} onChange={setVaga('titulo')} />
          <select className="input text-[13px]" value={novaVaga.setor_id} onChange={setVaga('setor_id')}><option value="">Setor…</option>{setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
          <select className="input text-[13px]" value={novaVaga.cargo_id} onChange={setVaga('cargo_id')}><option value="">Cargo…</option>{cargos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
          <select className="input text-[13px]" value={novaVaga.tipo_contratacao} onChange={setVaga('tipo_contratacao')}>{TIPO_CONTRATACAO.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select>
          <button className="btn-primary text-[13px]" onClick={criarVaga}>+ Vaga</button>
        </div>
      </div>

      {!vaga ? (
        <div className="card p-8 text-center text-gray text-sm">Crie ou selecione uma vaga para gerenciar os candidatos.</div>
      ) : (
        <>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="text-[13px] text-gray">
              <strong className="text-text-primary">{vaga.titulo}</strong> · {candsDaVaga.length} candidato(s)
            </div>
            <div className="flex items-center gap-2">
              <select className="input py-1 text-[12px] w-32" value={vaga.status} onChange={(e) => mudarStatusVaga(e.target.value)}>{STATUS_VAGA.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}</select>
              <button className="text-[12px] text-red hover:underline" onClick={excluirVaga}>excluir vaga</button>
            </div>
          </div>

          {/* Adicionar candidato */}
          <div className="card p-3 grid grid-cols-2 md:grid-cols-5 gap-2">
            <input className="input text-[13px]" placeholder="Nome" value={novoCand.nome} onChange={setCand('nome')} />
            <input className="input text-[13px]" placeholder="E-mail" value={novoCand.email} onChange={setCand('email')} />
            <input className="input text-[13px]" placeholder="Telefone" value={novoCand.telefone} onChange={setCand('telefone')} />
            <input className="input text-[13px]" placeholder="Origem (LinkedIn…)" value={novoCand.origem} onChange={setCand('origem')} />
            <button className="btn-secondary text-[13px]" onClick={addCandidato}>+ Candidato</button>
          </div>

          {/* Kanban por etapa */}
          <div className="overflow-x-auto pb-2">
            <div className="flex gap-3 min-w-max">
              {ETAPAS.map((et) => {
                const itens = candsDaVaga.filter((c) => c.etapa === et.v)
                return (
                  <div key={et.v} className="w-[230px] shrink-0 rounded-card border border-border bg-surface">
                    <div className="px-3 py-2 border-b border-border flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full" style={{ background: et.cor }} />
                      <span className="text-[12px] font-bold">{et.l}</span>
                      <span className="label-uppercase ml-auto">{itens.length}</span>
                    </div>
                    <div className="p-2 space-y-2 min-h-[80px]">
                      {itens.map((c) => (
                        <div key={c.id} className="rounded-input border border-border bg-surface-2 p-2">
                          <div className="flex items-start justify-between gap-1">
                            <span className="text-[13px] font-medium truncate">{c.nome}</span>
                            <button onClick={() => removerCand(c.id)} className="text-gray hover:text-red text-[11px]">✕</button>
                          </div>
                          {(c.email || c.telefone) && <div className="text-[10px] text-gray truncate">{c.email || c.telefone}</div>}
                          {c.origem && <div className="text-[10px] text-gray">via {c.origem}</div>}
                          <select className="input py-0.5 text-[11px] mt-1 w-full" value={c.etapa} onChange={(e) => moverCandidato(c, e.target.value)}>
                            {ETAPAS.map((e2) => <option key={e2.v} value={e2.v}>{e2.l}</option>)}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </>
      )}
    </div>
  )
}
