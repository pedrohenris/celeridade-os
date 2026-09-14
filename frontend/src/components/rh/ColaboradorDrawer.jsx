/**
 * ColaboradorDrawer.jsx — ficha do colaborador estilo Notion (mesmo padrão do
 * ProdutoDrawer): propriedades com autosave no blur + seções (Remuneração,
 * Documentos, Carreira, PDI, Histórico). Grava em public.colaboradores e tabelas
 * filhas. Acesso restrito a RH (RLS).
 */
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { toast } from '../../lib/toast'
import { fmtBRL } from '../../lib/formatters'
import { IconX } from '../Icons.jsx'
import ColaboradorAnexos from './ColaboradorAnexos.jsx'
import {
  TIPO_CONTRATACAO, STATUS_COLAB, MODELO_TRABALHO, TIPO_REMUNERACAO,
  TIPO_PDI, STATUS_PDI, HISTORICO_LABEL, corStatus,
} from '../../lib/rh.js'
import { hojeISO } from '../../lib/datas'

export default function ColaboradorDrawer({ open, onClose, onSaved, colaborador, setores = [], cargos = [], profiles = [], colaboradores = [] }) {
  const [form, setForm] = useState(null)
  const [expanded, setExpanded] = useState(false)
  const [aba, setAba] = useState('dados')

  // dados filhos
  const [remuneracoes, setRemuneracoes] = useState([])
  const [pdi, setPdi] = useState([])
  const [historico, setHistorico] = useState([])
  const [avaliacoes, setAvaliacoes] = useState([])

  const id = colaborador?.id

  useEffect(() => {
    if (!open || !colaborador) return
    setForm({
      nome: colaborador.nome ?? '', email: colaborador.email ?? '', telefone: colaborador.telefone ?? '',
      cpf: colaborador.cpf ?? '', rg: colaborador.rg ?? '', data_nascimento: colaborador.data_nascimento ?? '',
      tipo_contratacao: colaborador.tipo_contratacao ?? 'clt', status: colaborador.status ?? 'ativo',
      data_admissao: colaborador.data_admissao ?? '', data_desligamento: colaborador.data_desligamento ?? '',
      setor_id: colaborador.setor_id ?? '', cargo_id: colaborador.cargo_id ?? '', cargo_texto: colaborador.cargo_texto ?? '',
      gestor_id: colaborador.gestor_id ?? '', profile_id: colaborador.profile_id ?? '', modelo_trabalho: colaborador.modelo_trabalho ?? '',
    })
    setAba('dados')
    carregarFilhos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, colaborador?.id])

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  async function carregarFilhos() {
    if (!id) return
    const [r, p, h, av] = await Promise.all([
      supabase.from('colaborador_remuneracao').select('*').eq('colaborador_id', id).order('created_at', { ascending: false }),
      supabase.from('colaborador_pdi').select('*').eq('colaborador_id', id).order('created_at', { ascending: false }),
      supabase.from('colaborador_historico').select('*').eq('colaborador_id', id).order('data', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('colaborador_avaliacoes').select('*').eq('colaborador_id', id).order('data', { ascending: false }),
    ])
    setRemuneracoes(r.data ?? []); setPdi(p.data ?? []); setHistorico(h.data ?? []); setAvaliacoes(av.data ?? [])
  }

  if (!open || !form) return null

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  async function salvar(campo, valor) {
    const v = valor === '' ? null : valor
    const { data, error } = await supabase.from('colaboradores').update({ [campo]: v }).eq('id', id).select().single()
    if (error) return toast.error(error.message)
    onSaved?.(data)
  }

  const campo = (label, k, { type = 'text', textarea = false, placeholder = '' } = {}) => (
    <div key={k}>
      <label className="label-uppercase block mb-1">{label}</label>
      {textarea ? (
        <textarea className="input min-h-[54px] text-[13px]" value={form[k]} placeholder={placeholder} onChange={set(k)} onBlur={(e) => salvar(k, e.target.value)} />
      ) : (
        <input type={type} className="input text-[13px]" value={form[k]} placeholder={placeholder} onChange={set(k)} onBlur={(e) => salvar(k, e.target.value)} />
      )}
    </div>
  )
  const selectCampo = (label, k, opcoes, { onAfter } = {}) => (
    <div key={k}>
      <label className="label-uppercase block mb-1">{label}</label>
      <select className="input text-[13px]" value={form[k]} onChange={(e) => { set(k)(e); salvar(k, e.target.value); onAfter?.(e.target.value) }}>
        {opcoes.map((o) => <option key={o.v ?? o.id} value={o.v ?? o.id}>{o.l ?? o.nome}</option>)}
      </select>
    </div>
  )

  async function excluir() {
    if (!confirm(`Excluir o colaborador "${form.nome}"? Documentos, remuneração e histórico também serão removidos.`)) return
    const { error } = await supabase.from('colaboradores').delete().eq('id', id)
    if (error) return toast.error(error.message)
    toast.success('Colaborador excluído')
    onSaved?.({ id, _deleted: true }); onClose?.()
  }

  async function convidar() {
    if (!form.email) return toast.error('Preencha o e-mail antes de convidar.')
    if (!confirm(`Enviar convite de acesso ao sistema para ${form.email}?`)) return
    const { error } = await supabase.functions.invoke('invite-user', {
      body: { email: form.email, nome: form.nome, cargo: form.cargo_texto || '', role: 'vendedor' },
    })
    if (error) return toast.error('Falha no convite: ' + error.message)
    toast.success('Convite enviado! Depois vincule o usuário no campo "Usuário do sistema".')
  }

  const cargoAtual = cargos.find((c) => c.id === form.cargo_id)
  const proximoCargo = cargoAtual?.proximo_cargo_id ? cargos.find((c) => c.id === cargoAtual.proximo_cargo_id) : null
  const gestoresOpcoes = [{ id: '', nome: '— sem gestor —' }, ...colaboradores.filter((c) => c.id !== id).map((c) => ({ id: c.id, nome: c.nome }))]
  const profileOpcoes = [{ v: '', l: '— não usa o sistema —' }, ...profiles.map((p) => ({ v: p.id, l: p.nome ?? p.email }))]
  const setorOpcoes = [{ id: '', nome: '— sem setor —' }, ...setores.map((s) => ({ id: s.id, nome: s.nome }))]
  const cargoOpcoes = [{ id: '', nome: '— sem cargo —' }, ...cargos.map((c) => ({ id: c.id, nome: c.nome }))]

  const ABAS = [
    { v: 'dados', l: 'Dados' },
    { v: 'remuneracao', l: 'Remuneração' },
    { v: 'documentos', l: 'Documentos' },
    { v: 'carreira', l: 'Carreira & PDI' },
    { v: 'avaliacoes', l: 'Avaliações' },
    { v: 'historico', l: 'Histórico' },
  ]

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className={`flex-1 ${expanded ? 'bg-[#141B2E]/20' : 'bg-[#141B2E]/60 backdrop-blur-sm'}`} />
      <aside onClick={(e) => e.stopPropagation()} className={['glass-strong h-full flex flex-col animate-[slideIn_0.2s_ease-out] transition-[width] duration-200', expanded ? 'w-[calc(100vw-250px)] max-w-none' : 'w-full max-w-[860px]'].join(' ')}>
        {/* Top bar */}
        <div className="px-5 py-3 border-b border-[#E3E9F3] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: corStatus(form.status) }} />
            <span className="font-display font-bold text-[15px] truncate">{form.nome || 'Colaborador'}</span>
            <span className="badge glass-chip text-gray text-[10px]">{TIPO_CONTRATACAO.find((t) => t.v === form.tipo_contratacao)?.l ?? form.tipo_contratacao}</span>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={() => setExpanded((v) => !v)} className="text-gray hover:text-text-primary p-1.5 rounded hover:bg-[#EDF1F7]" title={expanded ? 'Recolher' : 'Expandir'}>
              {expanded
                ? <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 9L4 4M9 9V5M9 9H5M15 9l5-5M15 9V5M15 9h4M9 15l-5 5M9 15v4M9 15H5M15 15l5 5M15 15v4M15 15h4" /></svg>
                : <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 3h6v6M21 3l-7 7M9 21H3v-6M3 21l7-7" /></svg>}
            </button>
            <button onClick={onClose} className="text-gray hover:text-text-primary p-1.5 rounded hover:bg-[#EDF1F7]" aria-label="Fechar"><IconX width={18} height={18} /></button>
          </div>
        </div>

        {/* Abas */}
        <div className="px-5 pt-3 flex gap-1 border-b border-[#E3E9F3] shrink-0 overflow-x-auto">
          {ABAS.map((a) => (
            <button key={a.v} onClick={() => setAba(a.v)} className={['px-3 py-1.5 rounded-t-md text-[12px] font-semibold whitespace-nowrap', aba === a.v ? 'glass-azul text-blue' : 'text-gray hover:text-text-primary'].join(' ')}>{a.l}</button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="max-w-[780px] mx-auto px-6 py-5">
            {aba === 'dados' && (
              <div className="space-y-4">
                <input className="w-full text-2xl font-display font-bold bg-transparent outline-none border-b border-transparent focus:border-[#E3E9F3]" value={form.nome} placeholder="Nome do colaborador" onChange={set('nome')} onBlur={(e) => salvar('nome', e.target.value)} />
                <div className="grid grid-cols-2 gap-3">
                  {selectCampo('Tipo de contratação', 'tipo_contratacao', TIPO_CONTRATACAO)}
                  {selectCampo('Status', 'status', STATUS_COLAB)}
                  {campo('E-mail', 'email', { type: 'email' })}
                  {campo('Telefone / WhatsApp', 'telefone')}
                  {campo('CPF', 'cpf')}
                  {campo('RG', 'rg')}
                  {campo('Nascimento', 'data_nascimento', { type: 'date' })}
                  {selectCampo('Modelo de trabalho', 'modelo_trabalho', MODELO_TRABALHO)}
                  {campo('Admissão', 'data_admissao', { type: 'date' })}
                  {campo('Desligamento', 'data_desligamento', { type: 'date' })}
                  {selectCampo('Setor', 'setor_id', setorOpcoes)}
                  {selectCampo('Cargo', 'cargo_id', cargoOpcoes)}
                  {selectCampo('Gestor', 'gestor_id', gestoresOpcoes)}
                  {selectCampo('Usuário do sistema', 'profile_id', profileOpcoes)}
                </div>
                {campo('Cargo (texto livre, se não usar o catálogo)', 'cargo_texto')}
                {campo('Observações', 'observacoes', { textarea: true })}

                {!form.profile_id && (
                  <div className="flex items-center gap-3 pt-1">
                    <button className="btn-secondary text-[12px]" onClick={convidar}>✉️ Convidar para o sistema</button>
                    <span className="text-[11px] text-gray">Cria o login (papel padrão: vendedor — ajuste depois em Usuários).</span>
                  </div>
                )}

                <div className="border-t border-[#E3E9F3] pt-3">
                  <button className="text-sm text-red hover:underline" onClick={excluir}>Excluir colaborador</button>
                </div>
              </div>
            )}

            {aba === 'remuneracao' && <RemuneracaoSection id={id} remuneracoes={remuneracoes} onReload={carregarFilhos} />}
            {aba === 'documentos' && <ColaboradorAnexos colaboradorId={id} />}
            {aba === 'carreira' && (
              <div className="space-y-5">
                <div className="card p-4">
                  <div className="label-uppercase mb-2">Plano de carreira</div>
                  <div className="flex items-center gap-3 text-[13px]">
                    <span className="badge bg-blue/10 text-blue">{cargoAtual?.nome ?? (form.cargo_texto || '— sem cargo —')}</span>
                    {proximoCargo && <><span className="text-gray">→</span><span className="badge bg-purple/10 text-purple">{proximoCargo.nome}</span></>}
                  </div>
                  {cargoAtual && (cargoAtual.faixa_min || cargoAtual.faixa_max) && (
                    <div className="text-[11px] text-gray mt-2">Faixa: {fmtBRL(cargoAtual.faixa_min || 0)} – {fmtBRL(cargoAtual.faixa_max || 0)}{cargoAtual.nivel ? ` · ${cargoAtual.nivel}` : ''}</div>
                  )}
                  <p className="text-[11px] text-gray mt-2">A trilha (cargo → próximo) é definida na aba <strong>Cargos & Carreira</strong>.</p>
                </div>
                <PdiSection id={id} pdi={pdi} onReload={carregarFilhos} />
              </div>
            )}
            {aba === 'avaliacoes' && <AvaliacoesSection id={id} avaliacoes={avaliacoes} onReload={carregarFilhos} />}
            {aba === 'historico' && <HistoricoSection id={id} historico={historico} onReload={carregarFilhos} />}
          </div>
        </div>
      </aside>
    </div>
  )
}

// ── Remuneração ───────────────────────────────────────────────
function RemuneracaoSection({ id, remuneracoes, onReload }) {
  const vazio = { tipo: 'salario_clt', valor: '', dia_pagamento: '', banco: '', agencia: '', conta: '', pix: '', cnpj: '', observacao: '' }
  const [form, setForm] = useState(vazio)
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const atual = remuneracoes.find((r) => r.vigente) ?? remuneracoes[0]

  async function adicionar() {
    if (!form.valor) return toast.error('Informe o valor.')
    setSaving(true)
    // a nova vira vigente; as antigas deixam de ser
    await supabase.from('colaborador_remuneracao').update({ vigente: false }).eq('colaborador_id', id)
    const { error } = await supabase.from('colaborador_remuneracao').insert({
      colaborador_id: id, tipo: form.tipo, valor: Number(form.valor) || 0,
      dia_pagamento: form.dia_pagamento ? Number(form.dia_pagamento) : null,
      banco: form.banco || null, agencia: form.agencia || null, conta: form.conta || null,
      pix: form.pix || null, cnpj: form.cnpj || null, observacao: form.observacao || null, vigente: true,
    })
    setSaving(false)
    if (error) return toast.error(error.message)
    setForm(vazio); onReload?.()
  }

  return (
    <div className="space-y-4">
      {atual && (
        <div className="card glass-verde p-4">
          <div className="label-uppercase mb-1">Remuneração vigente</div>
          <div className="font-display font-extrabold text-[24px]" style={{ color: '#0FA968' }}>{fmtBRL(atual.valor || 0)}</div>
          <div className="text-[12px] text-gray">{TIPO_REMUNERACAO.find((t) => t.v === atual.tipo)?.l ?? atual.tipo}{atual.dia_pagamento ? ` · pgto dia ${atual.dia_pagamento}` : ''}</div>
          <div className="text-[11px] text-gray mt-1">
            {atual.pix && <>PIX: {atual.pix} · </>}{atual.banco && <>{atual.banco} ag {atual.agencia} c/c {atual.conta} · </>}{atual.cnpj && <>CNPJ: {atual.cnpj}</>}
          </div>
        </div>
      )}

      <div className="card p-4 space-y-3">
        <div className="label-uppercase">Registrar nova remuneração (vira a vigente)</div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label-uppercase block mb-1">Tipo</label><select className="input text-[13px]" value={form.tipo} onChange={set('tipo')}>{TIPO_REMUNERACAO.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select></div>
          <div><label className="label-uppercase block mb-1">Valor (R$)</label><input type="number" className="input text-[13px]" value={form.valor} onChange={set('valor')} /></div>
          <div><label className="label-uppercase block mb-1">Dia de pagamento</label><input type="number" min="1" max="31" className="input text-[13px]" value={form.dia_pagamento} onChange={set('dia_pagamento')} /></div>
          <div><label className="label-uppercase block mb-1">PIX</label><input className="input text-[13px]" value={form.pix} onChange={set('pix')} /></div>
          <div><label className="label-uppercase block mb-1">Banco</label><input className="input text-[13px]" value={form.banco} onChange={set('banco')} /></div>
          <div><label className="label-uppercase block mb-1">Agência</label><input className="input text-[13px]" value={form.agencia} onChange={set('agencia')} /></div>
          <div><label className="label-uppercase block mb-1">Conta</label><input className="input text-[13px]" value={form.conta} onChange={set('conta')} /></div>
          <div><label className="label-uppercase block mb-1">CNPJ (se PJ)</label><input className="input text-[13px]" value={form.cnpj} onChange={set('cnpj')} /></div>
        </div>
        <button className="btn-primary text-[13px]" onClick={adicionar} disabled={saving}>{saving ? 'Salvando…' : 'Salvar remuneração'}</button>
      </div>

      {remuneracoes.length > 1 && (
        <div className="text-[11px] text-gray">{remuneracoes.length} registros de remuneração no histórico.</div>
      )}
    </div>
  )
}

// ── PDI ───────────────────────────────────────────────────────
function PdiSection({ id, pdi, onReload }) {
  const vazio = { titulo: '', tipo: 'curso', status: 'planejado', prazo: '', link: '', custo: '' }
  const [form, setForm] = useState(vazio)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function adicionar() {
    if (!form.titulo.trim()) return toast.error('Dê um título ao item.')
    const { error } = await supabase.from('colaborador_pdi').insert({
      colaborador_id: id, titulo: form.titulo.trim(), tipo: form.tipo, status: form.status,
      prazo: form.prazo || null, link: form.link || null, custo: form.custo ? Number(form.custo) : null,
    })
    if (error) return toast.error(error.message)
    setForm(vazio); onReload?.()
  }
  async function mudarStatus(item, status) {
    await supabase.from('colaborador_pdi').update({ status }).eq('id', item.id); onReload?.()
  }
  async function remover(item) {
    await supabase.from('colaborador_pdi').delete().eq('id', item.id); onReload?.()
  }

  return (
    <div className="card p-4 space-y-3">
      <div className="label-uppercase">Plano de desenvolvimento (cursos, certificações, metas)</div>
      <div className="space-y-1.5">
        {pdi.length === 0 && <div className="text-[12px] text-gray">Nenhum item ainda.</div>}
        {pdi.map((it) => {
          const st = STATUS_PDI.find((s) => s.v === it.status)
          return (
            <div key={it.id} className="flex items-center gap-2 text-[13px] border-b border-[#E3E9F3] py-1.5">
              <span className="badge glass-chip text-gray text-[10px]">{TIPO_PDI.find((t) => t.v === it.tipo)?.l ?? it.tipo}</span>
              <span className="flex-1 min-w-0 truncate">{it.titulo}{it.link && <a href={it.link} target="_blank" rel="noreferrer" className="text-blue ml-1">↗</a>}</span>
              {it.prazo && <span className="text-[10px] text-gray">{new Date(`${it.prazo}T00:00:00`).toLocaleDateString('pt-BR')}</span>}
              <select className="input py-0.5 text-[11px] w-32" value={it.status} onChange={(e) => mudarStatus(it, e.target.value)} style={{ color: st?.cor }}>
                {STATUS_PDI.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
              </select>
              <button onClick={() => remover(it)} className="text-red hover:underline text-[11px]">✕</button>
            </div>
          )
        })}
      </div>
      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#E3E9F3]">
        <input className="input text-[13px] col-span-2" placeholder="Ex.: Curso de SQL avançado" value={form.titulo} onChange={set('titulo')} />
        <select className="input text-[13px]" value={form.tipo} onChange={set('tipo')}>{TIPO_PDI.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}</select>
        <input type="date" className="input text-[13px]" value={form.prazo} onChange={set('prazo')} />
        <input className="input text-[13px]" placeholder="Link (opcional)" value={form.link} onChange={set('link')} />
        <input type="number" className="input text-[13px]" placeholder="Custo (R$)" value={form.custo} onChange={set('custo')} />
        <button className="btn-secondary text-[12px] col-span-2" onClick={adicionar}>+ Adicionar ao PDI</button>
      </div>
    </div>
  )
}

// ── Histórico ─────────────────────────────────────────────────
function HistoricoSection({ id, historico, onReload }) {
  const [texto, setTexto] = useState('')
  async function addFeedback() {
    if (!texto.trim()) return
    const { error } = await supabase.from('colaborador_historico').insert({ colaborador_id: id, tipo: 'feedback', descricao: texto.trim() })
    if (error) return toast.error(error.message)
    setTexto(''); onReload?.()
  }
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input className="input text-[13px] flex-1" placeholder="Registrar feedback / anotação…" value={texto} onChange={(e) => setTexto(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addFeedback()} />
        <button className="btn-secondary text-[12px]" onClick={addFeedback}>Adicionar</button>
      </div>
      <div className="space-y-2">
        {historico.length === 0 && <div className="text-[12px] text-gray">Sem histórico ainda.</div>}
        {historico.map((h) => (
          <div key={h.id} className="flex items-start gap-2 text-[13px] px-3 py-2"
            style={{ background: '#F4F6FA', border: '1px solid #E3E9F3', borderRadius: 14 }}>
            <span className="badge bg-blue/10 text-blue text-[10px] shrink-0">{HISTORICO_LABEL[h.tipo] ?? h.tipo}</span>
            <div className="flex-1 min-w-0">
              <div>{h.descricao}{h.valor_novo != null && <span className="text-gray"> · {h.valor_anterior != null ? `${fmtBRL(h.valor_anterior)} → ` : ''}{fmtBRL(h.valor_novo)}</span>}</div>
              <div className="text-[10px] text-gray">{h.data ? new Date(`${h.data}T00:00:00`).toLocaleDateString('pt-BR') : ''}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Avaliações / 1:1 ──────────────────────────────────────────
function AvaliacoesSection({ id, avaliacoes, onReload }) {
  const hojeStr = hojeISO()
  const vazio = { tipo: '1on1', data: hojeStr, nota: '', pontos_fortes: '', pontos_melhoria: '', notas: '' }
  const [form, setForm] = useState(vazio)
  const [abrir, setAbrir] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function salvar() {
    const { error } = await supabase.from('colaborador_avaliacoes').insert({
      colaborador_id: id, tipo: form.tipo, data: form.data || hojeStr,
      nota: form.nota ? Number(form.nota) : null,
      pontos_fortes: form.pontos_fortes || null, pontos_melhoria: form.pontos_melhoria || null, notas: form.notas || null,
    })
    if (error) return toast.error(error.message)
    setForm(vazio); setAbrir(false); onReload?.()
  }
  async function remover(aid) { if (confirm('Excluir registro?')) { await supabase.from('colaborador_avaliacoes').delete().eq('id', aid); onReload?.() } }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="label-uppercase">Avaliações & 1:1</span>
        <button className="text-[12px] text-blue hover:underline" onClick={() => setAbrir((v) => !v)}>{abrir ? 'cancelar' : '+ novo registro'}</button>
      </div>

      {abrir && (
        <div className="card p-4 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            <select className="input text-[13px]" value={form.tipo} onChange={set('tipo')}>
              <option value="1on1">1:1</option><option value="avaliacao">Avaliação de desempenho</option>
            </select>
            <input type="date" className="input text-[13px]" value={form.data} onChange={set('data')} />
            <select className="input text-[13px]" value={form.nota} onChange={set('nota')}>
              <option value="">Nota…</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} / 5</option>)}
            </select>
          </div>
          <textarea className="input text-[13px] min-h-[44px]" placeholder="Pontos fortes" value={form.pontos_fortes} onChange={set('pontos_fortes')} />
          <textarea className="input text-[13px] min-h-[44px]" placeholder="Pontos de melhoria" value={form.pontos_melhoria} onChange={set('pontos_melhoria')} />
          <textarea className="input text-[13px] min-h-[44px]" placeholder="Anotações / combinados" value={form.notas} onChange={set('notas')} />
          <button className="btn-primary text-[13px]" onClick={salvar}>Salvar</button>
        </div>
      )}

      <div className="space-y-2">
        {avaliacoes.length === 0 && <div className="text-[12px] text-gray">Nenhuma avaliação ou 1:1 ainda.</div>}
        {avaliacoes.map((a) => (
          <div key={a.id} className="card p-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="badge bg-purple/10 text-purple text-[10px]">{a.tipo === '1on1' ? '1:1' : 'Avaliação'}</span>
                <span className="text-[11px] text-gray">{a.data ? new Date(`${a.data}T00:00:00`).toLocaleDateString('pt-BR') : ''}</span>
                {a.nota != null && <span className="text-[11px] font-bold text-blue">{a.nota}/5</span>}
              </div>
              <button onClick={() => remover(a.id)} className="text-[11px] text-red hover:underline">excluir</button>
            </div>
            {a.pontos_fortes && <div className="text-[12px] mt-1"><span className="text-green font-medium">+ </span>{a.pontos_fortes}</div>}
            {a.pontos_melhoria && <div className="text-[12px]"><span className="text-yellow font-medium">△ </span>{a.pontos_melhoria}</div>}
            {a.notas && <div className="text-[12px] text-gray mt-1">{a.notas}</div>}
          </div>
        ))}
      </div>
    </div>
  )
}
