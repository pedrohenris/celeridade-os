/**
 * RH.jsx — módulo de RH / Pessoas. Acesso restrito a admin/rh (RLS no banco).
 * Sub-abas: Colaboradores, Cargos & Carreira, Documentos & Alertas, Organograma.
 */
import { useEffect, useMemo, useState } from 'react'
import { useFiltroLembrado } from '../hooks/useFiltroLembrado.js'
import { supabase } from '../lib/supabase'
import { toast } from '../lib/toast'
import { fmtBRL } from '../lib/formatters'
import ColaboradorDrawer from '../components/rh/ColaboradorDrawer.jsx'
import ColaboradoresTabela from '../components/rh/ColaboradoresTabela.jsx'
import PageTour from '../components/PageTour.jsx'

const RH_TOUR = [
  { el: '[data-tour-el="rh-abas"]', title: 'As áreas do RH', desc: 'Colaboradores, Cargos & Carreira, Férias & Ausências, Recrutamento, Documentos e Organograma.' },
  { el: '[data-tour-el="rh-novo"]', title: 'Novo colaborador', desc: 'Cadastre uma pessoa (CLT/PJ), importe os usuários do sistema ou suba um CSV.' },
]
import AusenciasView from '../components/rh/AusenciasView.jsx'
import RecrutamentoView from '../components/rh/RecrutamentoView.jsx'
import {
  TIPO_CONTRATACAO, STATUS_COLAB, corStatus, labelDe, diasAteVencer,
  colaboradoresParaCSV, parseCSV,
} from '../lib/rh.js'
import { hojeISO } from '../lib/datas'

const hoje = () => hojeISO()
const SUBABAS = [
  { v: 'colaboradores', l: 'Colaboradores' },
  { v: 'cargos', l: 'Cargos & Carreira' },
  { v: 'ausencias', l: 'Férias & Ausências' },
  { v: 'recrutamento', l: 'Recrutamento' },
  { v: 'alertas', l: 'Documentos & Alertas' },
  { v: 'organograma', l: 'Organograma' },
]

export default function RH() {
  const [aba, setAba] = useFiltroLembrado('rh_aba', 'colaboradores')
  const [loading, setLoading] = useState(true)
  const [colaboradores, setColaboradores] = useState([])
  const [setores, setSetores] = useState([])
  const [cargos, setCargos] = useState([])
  const [profiles, setProfiles] = useState([])
  const [documentos, setDocumentos] = useState([])
  const [drawer, setDrawer] = useState({ open: false, colaborador: null })
  const [viewMode, setViewMode] = useFiltroLembrado('rh_view', 'cards') // 'cards' | 'lista'

  // filtros
  const [busca, setBusca] = useState('')
  const [fTipo, setFTipo] = useFiltroLembrado('rh_tipo', '')
  const [fStatus, setFStatus] = useFiltroLembrado('rh_status', '')
  const [fSetor, setFSetor] = useState('')

  useEffect(() => { load() }, [])
  async function load() {
    setLoading(true)
    const [c, s, cg, p, d] = await Promise.all([
      supabase.from('colaboradores').select('*').order('nome'),
      supabase.from('setores').select('id, nome').order('nome'),
      supabase.from('cargos').select('*').order('nome'),
      supabase.from('profiles').select('id, nome, email, cargo, ativo').eq('ativo', true).order('nome'),
      supabase.from('colaborador_documentos').select('*').not('validade', 'is', null),
    ])
    setColaboradores(c.data ?? []); setSetores(s.data ?? []); setCargos(cg.data ?? [])
    setProfiles(p.data ?? []); setDocumentos(d.data ?? [])
    setLoading(false)
  }

  const setorById = useMemo(() => Object.fromEntries(setores.map((s) => [s.id, s.nome])), [setores])
  const cargoById = useMemo(() => Object.fromEntries(cargos.map((c) => [c.id, c.nome])), [cargos])
  const colabById = useMemo(() => Object.fromEntries(colaboradores.map((c) => [c.id, c])), [colaboradores])

  const filtrados = useMemo(() => colaboradores.filter((c) => {
    if (fTipo && c.tipo_contratacao !== fTipo) return false
    if (fStatus && c.status !== fStatus) return false
    if (fSetor && c.setor_id !== fSetor) return false
    if (busca && !`${c.nome} ${c.email ?? ''} ${c.cargo_texto ?? ''}`.toLowerCase().includes(busca.toLowerCase())) return false
    return true
  }), [colaboradores, fTipo, fStatus, fSetor, busca])

  async function novoColaborador() {
    const { data, error } = await supabase.from('colaboradores')
      .insert({ nome: 'Novo colaborador', tipo_contratacao: 'clt', status: 'ativo', data_admissao: hoje() })
      .select().single()
    if (error) return toast.error(error.message)
    load()
    setDrawer({ open: true, colaborador: data })
  }

  async function importarUsuarios() {
    const jaLinkados = new Set(colaboradores.map((c) => c.profile_id).filter(Boolean))
    const novos = profiles.filter((p) => !jaLinkados.has(p.id))
    if (novos.length === 0) return toast.info('Todos os usuários já estão como colaboradores.')
    if (!confirm(`Importar ${novos.length} usuário(s) do sistema como colaboradores?`)) return
    const rows = novos.map((p) => ({ nome: p.nome ?? p.email, email: p.email, cargo_texto: p.cargo ?? null, profile_id: p.id, tipo_contratacao: 'clt', status: 'ativo' }))
    const { error } = await supabase.from('colaboradores').insert(rows)
    if (error) return toast.error(error.message)
    toast.success(`${novos.length} colaborador(es) importado(s).`)
    load()
  }

  function handleSaved(c) {
    if (c && !c._deleted) setDrawer((d) => (d.open ? { ...d, colaborador: c } : d))
    if (c?._deleted) setDrawer({ open: false, colaborador: null })
    load()
  }

  // Edição inline (planilha) — otimista + grava
  async function patchColaborador(id, campo, valor) {
    setColaboradores((prev) => prev.map((c) => (c.id === id ? { ...c, [campo]: valor } : c)))
    const { error } = await supabase.from('colaboradores').update({ [campo]: valor }).eq('id', id)
    if (error) { toast.error(error.message); load() }
  }
  async function salvarLote(ids, patch) {
    setColaboradores((prev) => prev.map((c) => (ids.includes(c.id) ? { ...c, ...patch } : c)))
    const { error } = await supabase.from('colaboradores').update(patch).in('id', ids)
    if (error) return toast.error(error.message)
    toast.success(`${ids.length} colaborador(es) atualizado(s).`)
  }

  function exportarCSV() {
    const csv = colaboradoresParaCSV(filtrados, setorById)
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `colaboradores-${hoje()}.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  const TIPOS_VALIDOS = TIPO_CONTRATACAO.map((t) => t.v)
  const STATUS_VALIDOS = STATUS_COLAB.map((s) => s.v)
  async function importarCSV(e) {
    const file = e.target.files?.[0]; e.target.value = ''
    if (!file) return
    let rows
    try { rows = parseCSV(await file.text()) } catch { return toast.error('Não consegui ler o CSV.') }
    if (!rows.length) return toast.error('CSV vazio ou sem linhas válidas.')
    const setorByNome = Object.fromEntries(setores.map((s) => [s.nome.toLowerCase(), s.id]))
    const emailToId = Object.fromEntries(colaboradores.filter((c) => c.email).map((c) => [c.email.toLowerCase(), c.id]))
    let criados = 0, atualizados = 0, erros = 0
    for (const r of rows) {
      const nome = (r.nome || r['nome completo'] || '').trim()
      if (!nome) continue
      const tipo = (r.tipo_contratacao || r.tipo || 'clt').toLowerCase()
      const status = (r.status || 'ativo').toLowerCase()
      const obj = {
        nome,
        email: r.email || null,
        telefone: r.telefone || null,
        cpf: r.cpf || null,
        tipo_contratacao: TIPOS_VALIDOS.includes(tipo) ? tipo : 'clt',
        status: STATUS_VALIDOS.includes(status) ? status : 'ativo',
        cargo_texto: r.cargo || r.cargo_texto || null,
        setor_id: r.setor ? (setorByNome[r.setor.toLowerCase()] ?? null) : null,
        data_admissao: r.data_admissao || r.admissao || null,
      }
      const existId = obj.email ? emailToId[obj.email.toLowerCase()] : null
      const res = existId
        ? await supabase.from('colaboradores').update(obj).eq('id', existId)
        : await supabase.from('colaboradores').insert(obj)
      if (res.error) erros++
      else if (existId) atualizados++
      else criados++
    }
    toast.success(`Importação concluída: ${criados} criado(s), ${atualizados} atualizado(s)${erros ? `, ${erros} erro(s)` : ''}.`)
    load()
  }

  const kpis = useMemo(() => ({
    total: colaboradores.filter((c) => c.status !== 'desligado').length,
    clt: colaboradores.filter((c) => c.tipo_contratacao === 'clt' && c.status !== 'desligado').length,
    pj: colaboradores.filter((c) => c.tipo_contratacao === 'pj' && c.status !== 'desligado').length,
  }), [colaboradores])

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display font-bold text-xl">RH / Pessoas</h2>
          <p className="text-sm text-gray">Gestão do time — colaboradores (CLT/PJ), documentos, remuneração, carreira e desenvolvimento.</p>
          <div className="mt-2"><PageTour pageName="RH" steps={RH_TOUR} /></div>
        </div>
        {aba === 'colaboradores' && (
          <div className="flex items-center gap-2 flex-wrap">
            <button className="btn-secondary text-[13px]" onClick={exportarCSV}>Exportar CSV</button>
            <label className="btn-secondary text-[13px] cursor-pointer">
              Importar CSV
              <input type="file" accept=".csv,text/csv" className="hidden" onChange={importarCSV} />
            </label>
            <button className="btn-secondary text-[13px]" onClick={importarUsuarios}>Importar usuários</button>
            <button data-tour-el="rh-novo" className="btn-primary text-[13px]" onClick={novoColaborador}>+ Novo colaborador</button>
          </div>
        )}
      </div>

      {/* Sub-abas */}
      <div data-tour-el="rh-abas" className="flex gap-1 border-b border-border">
        {SUBABAS.map((s) => (
          <button key={s.v} onClick={() => setAba(s.v)} className={['px-3 py-2 text-[13px] font-semibold border-b-2 -mb-px', aba === s.v ? 'border-blue text-blue' : 'border-transparent text-gray hover:text-text-primary'].join(' ')}>{s.l}</button>
        ))}
      </div>

      {loading ? (
        <div className="card h-64 animate-pulse" />
      ) : aba === 'colaboradores' ? (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Kpi label="Ativos" valor={kpis.total} />
            <Kpi label="CLT" valor={kpis.clt} />
            <Kpi label="PJ" valor={kpis.pj} />
          </div>
          <div className="flex flex-wrap gap-2">
            <input className="input flex-1 min-w-[180px] text-[13px]" placeholder="Buscar por nome, e-mail, cargo…" value={busca} onChange={(e) => setBusca(e.target.value)} />
            <select className="input w-40 text-[13px]" value={fTipo} onChange={(e) => setFTipo(e.target.value)}><option value="">Todo tipo</option>{TIPO_CONTRATACAO.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select>
            <select className="input w-36 text-[13px]" value={fStatus} onChange={(e) => setFStatus(e.target.value)}><option value="">Todo status</option>{STATUS_COLAB.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select>
            <select className="input w-40 text-[13px]" value={fSetor} onChange={(e) => setFSetor(e.target.value)}><option value="">Todo setor</option>{setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
            <div className="flex gap-1 p-0.5 rounded-input" style={{ background: '#F4F6FA', border: '1px solid #E3E9F3' }}>
              {[{ v: 'cards', l: 'Cards' }, { v: 'lista', l: 'Lista' }].map((m) => (
                <button key={m.v} onClick={() => setViewMode(m.v)} className={['px-3 py-1.5 rounded-input text-[12px] font-semibold transition-all', viewMode === m.v ? 'bg-surface text-blue shadow-sm' : 'text-gray hover:text-text-primary'].join(' ')}>{m.l}</button>
              ))}
            </div>
          </div>

          {viewMode === 'lista' ? (
            <ColaboradoresTabela
              colaboradores={filtrados}
              setores={setores}
              cargos={cargos}
              onPatch={patchColaborador}
              onBulk={salvarLote}
              onOpen={(c) => setDrawer({ open: true, colaborador: c })}
            />
          ) : filtrados.length === 0 ? (
            <div className="card p-10 text-center text-gray text-sm">Nenhum colaborador. Use “+ Novo colaborador” ou “Importar usuários”.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filtrados.map((c) => (
                <button key={c.id} onClick={() => setDrawer({ open: true, colaborador: c })} className="card hover-lift p-4 text-left" style={{ background: `linear-gradient(140deg, ${corStatus(c.status)}2E, rgba(255,255,255,0.22) 62%)` }}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-[14px] truncate">{c.nome}</span>
                    <span className="badge text-[10px]" style={{ background: `${corStatus(c.status)}18`, color: corStatus(c.status) }}>{labelDe(STATUS_COLAB, c.status)}</span>
                  </div>
                  <div className="text-[12px] text-gray mt-1 truncate">{cargoById[c.cargo_id] ?? c.cargo_texto ?? '—'}{c.setor_id ? ` · ${setorById[c.setor_id]}` : ''}</div>
                  <div className="flex items-center justify-between mt-2 text-[11px] text-gray">
                    <span className="badge bg-surface-2">{labelDe(TIPO_CONTRATACAO, c.tipo_contratacao)}</span>
                    {!c.profile_id && <span title="Não usa o sistema">sem login</span>}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      ) : aba === 'cargos' ? (
        <CargosView cargos={cargos} setores={setores} onReload={load} setorById={setorById} cargoById={cargoById} />
      ) : aba === 'ausencias' ? (
        <AusenciasView colaboradores={colaboradores} />
      ) : aba === 'recrutamento' ? (
        <RecrutamentoView setores={setores} cargos={cargos} onColaboradorCriado={load} />
      ) : aba === 'alertas' ? (
        <AlertasView documentos={documentos} colabById={colabById} onOpen={(cid) => { const c = colabById[cid]; if (c) setDrawer({ open: true, colaborador: c }) }} />
      ) : (
        <Organograma colaboradores={colaboradores.filter((c) => c.status !== 'desligado')} cargoById={cargoById} onOpen={(c) => setDrawer({ open: true, colaborador: c })} />
      )}

      <ColaboradorDrawer
        open={drawer.open}
        colaborador={drawer.colaborador}
        setores={setores}
        cargos={cargos}
        profiles={profiles}
        colaboradores={colaboradores}
        onClose={() => setDrawer({ open: false, colaborador: null })}
        onSaved={handleSaved}
      />
    </div>
  )
}

function Kpi({ label, valor }) {
  return (
    <div className="card p-4">
      <div className="label-uppercase">{label}</div>
      <div className="font-display font-extrabold text-2xl mt-1">{valor}</div>
    </div>
  )
}

// ── Cargos & Carreira ─────────────────────────────────────────
function CargosView({ cargos, setores, onReload, setorById, cargoById }) {
  const vazio = { nome: '', setor_id: '', nivel: '', faixa_min: '', faixa_max: '', proximo_cargo_id: '' }
  const [form, setForm] = useState(vazio)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function adicionar() {
    if (!form.nome.trim()) return toast.error('Informe o nome do cargo.')
    const { error } = await supabase.from('cargos').insert({
      nome: form.nome.trim(), setor_id: form.setor_id || null, nivel: form.nivel || null,
      faixa_min: form.faixa_min ? Number(form.faixa_min) : null, faixa_max: form.faixa_max ? Number(form.faixa_max) : null,
      proximo_cargo_id: form.proximo_cargo_id || null,
    })
    if (error) return toast.error(error.message)
    setForm(vazio); onReload?.()
  }
  async function salvarCampo(id, campo, valor) {
    const num = ['faixa_min', 'faixa_max'].includes(campo)
    await supabase.from('cargos').update({ [campo]: num ? (valor === '' ? null : Number(valor)) : (valor || null) }).eq('id', id)
    onReload?.()
  }
  async function remover(id) { if (confirm('Excluir cargo?')) { await supabase.from('cargos').delete().eq('id', id); onReload?.() } }

  return (
    <div className="space-y-4">
      <div className="card p-4 overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead><tr className="text-gray label-uppercase text-[11px] text-left border-b border-border">
            <th className="py-2">Cargo</th><th className="py-2">Setor</th><th className="py-2">Nível</th><th className="py-2 text-right">Faixa</th><th className="py-2">Próximo (trilha)</th><th></th>
          </tr></thead>
          <tbody>
            {cargos.length === 0 && <tr><td colSpan="6" className="py-4 text-center text-gray">Nenhum cargo cadastrado.</td></tr>}
            {cargos.map((c) => (
              <tr key={c.id} className="border-b border-border/60">
                <td className="py-2"><input defaultValue={c.nome} className="input py-1 text-[13px] w-40" onBlur={(e) => e.target.value.trim() !== c.nome && salvarCampo(c.id, 'nome', e.target.value.trim())} /></td>
                <td className="py-2">
                  <select className="input py-1 text-[12px] w-32" value={c.setor_id ?? ''} onChange={(e) => salvarCampo(c.id, 'setor_id', e.target.value)}>
                    <option value="">—</option>{setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
                  </select>
                </td>
                <td className="py-2"><input defaultValue={c.nivel ?? ''} className="input py-1 text-[13px] w-24" placeholder="Jr/Pl/Sr" onBlur={(e) => salvarCampo(c.id, 'nivel', e.target.value)} /></td>
                <td className="py-2 text-right text-[12px] text-gray">{c.faixa_min || c.faixa_max ? `${fmtBRL(c.faixa_min || 0)}–${fmtBRL(c.faixa_max || 0)}` : '—'}</td>
                <td className="py-2">
                  <select className="input py-1 text-[12px] w-36" value={c.proximo_cargo_id ?? ''} onChange={(e) => salvarCampo(c.id, 'proximo_cargo_id', e.target.value)}>
                    <option value="">—</option>{cargos.filter((x) => x.id !== c.id).map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
                  </select>
                </td>
                <td className="py-2 text-right"><button onClick={() => remover(c.id)} className="text-red hover:underline text-[11px]">remover</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card p-4">
        <div className="label-uppercase mb-2">Novo cargo</div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          <input className="input text-[13px]" placeholder="Nome do cargo" value={form.nome} onChange={set('nome')} />
          <select className="input text-[13px]" value={form.setor_id} onChange={set('setor_id')}><option value="">Setor…</option>{setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select>
          <input className="input text-[13px]" placeholder="Nível (Jr/Pl/Sr)" value={form.nivel} onChange={set('nivel')} />
          <input type="number" className="input text-[13px]" placeholder="Faixa mín (R$)" value={form.faixa_min} onChange={set('faixa_min')} />
          <input type="number" className="input text-[13px]" placeholder="Faixa máx (R$)" value={form.faixa_max} onChange={set('faixa_max')} />
          <select className="input text-[13px]" value={form.proximo_cargo_id} onChange={set('proximo_cargo_id')}><option value="">Próximo cargo (trilha)…</option>{cargos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}</select>
        </div>
        <button className="btn-primary text-[13px] mt-3" onClick={adicionar}>Adicionar cargo</button>
      </div>
    </div>
  )
}

// ── Documentos & Alertas ──────────────────────────────────────
function AlertasView({ documentos, colabById, onOpen }) {
  const comDias = documentos.map((d) => ({ ...d, dias: diasAteVencer(d.validade) })).sort((a, b) => (a.dias ?? 9e9) - (b.dias ?? 9e9))
  const vencidos = comDias.filter((d) => d.dias != null && d.dias < 0)
  const vencendo = comDias.filter((d) => d.dias != null && d.dias >= 0 && d.dias <= 30)
  const ok = comDias.filter((d) => d.dias != null && d.dias > 30)
  const Bloco = ({ titulo, itens, cor, tint = '' }) => (
    <div className={`card ${tint} p-4`}>
      <div className="flex items-center justify-between mb-2"><span className="label-uppercase">{titulo}</span><span className="badge" style={{ background: `${cor}18`, color: cor }}>{itens.length}</span></div>
      {itens.length === 0 ? <div className="text-[12px] text-gray">Nenhum.</div> : (
        <ul className="space-y-1.5">
          {itens.map((d) => (
            <li key={d.id} className="flex items-center gap-2 text-[13px]">
              <button onClick={() => onOpen(d.colaborador_id)} className="text-blue hover:underline truncate flex-1 text-left">{colabById[d.colaborador_id]?.nome ?? 'Colaborador'}</button>
              <span className="text-gray truncate">{d.nome}</span>
              <span className="text-[11px]" style={{ color: cor }}>{d.dias < 0 ? `vencido ${Math.abs(d.dias)}d` : `${d.dias}d`}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
  return (
    <div className="space-y-4">
      <p className="text-[12px] text-gray">Documentos com data de validade (ASO, contrato, etc.). Os sem validade não aparecem aqui.</p>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <Bloco titulo="Vencidos" itens={vencidos} cor="#E9385C" tint="glass-vermelho" />
        <Bloco titulo="Vencem em 30 dias" itens={vencendo} cor="#E08600" tint="glass-ambar" />
        <Bloco titulo="Em dia" itens={ok} cor="#0FA968" tint="glass-verde" />
      </div>
    </div>
  )
}

// ── Organograma ───────────────────────────────────────────────
function Organograma({ colaboradores, cargoById, onOpen }) {
  const porGestor = useMemo(() => {
    const m = {}
    for (const c of colaboradores) (m[c.gestor_id ?? 'topo'] ??= []).push(c)
    return m
  }, [colaboradores])
  const Card = ({ c }) => (
    <button onClick={() => onOpen(c)} className="card px-3 py-2 text-left hover:shadow-md transition-shadow inline-flex flex-col min-w-[160px]">
      <span className="font-display font-bold text-[13px] truncate">{c.nome}</span>
      <span className="text-[11px] text-gray truncate">{cargoById[c.cargo_id] ?? c.cargo_texto ?? '—'}</span>
    </button>
  )
  const topo = porGestor['topo'] ?? []
  return (
    <div className="space-y-5">
      <p className="text-[12px] text-gray">Hierarquia por gestor (definido na ficha de cada colaborador).</p>
      {topo.length === 0 && <div className="card p-6 text-center text-gray text-sm">Defina o “Gestor” nas fichas para montar o organograma.</div>}
      {topo.map((chefe) => (
        <div key={chefe.id} className="space-y-2">
          <Card c={chefe} />
          {(porGestor[chefe.id] ?? []).length > 0 && (
            <div className="ml-6 pl-4 border-l-2 border-border flex flex-wrap gap-2">
              {(porGestor[chefe.id] ?? []).map((sub) => (
                <div key={sub.id} className="space-y-2">
                  <Card c={sub} />
                  {(porGestor[sub.id] ?? []).length > 0 && (
                    <div className="ml-4 pl-3 border-l-2 border-border/60 flex flex-wrap gap-2">
                      {(porGestor[sub.id] ?? []).map((n) => <Card key={n.id} c={n} />)}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
