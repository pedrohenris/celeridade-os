/**
 * AusenciasView.jsx — sub-aba Férias & Ausências do RH.
 * Lista solicitações, permite criar e aprovar/rejeitar. Props: colaboradores
 */
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { toast } from '../../lib/toast'

const TIPO_AUS = [
  { v: 'ferias', l: 'Férias' },
  { v: 'atestado', l: 'Atestado' },
  { v: 'licenca', l: 'Licença' },
  { v: 'folga', l: 'Folga' },
  { v: 'outro', l: 'Outro' },
]
const STATUS_AUS = {
  solicitado: { l: 'Solicitado', cor: '#FDAB3D' },
  aprovado: { l: 'Aprovado', cor: '#19C37D' },
  rejeitado: { l: 'Rejeitado', cor: '#FF4D6D' },
}
const fmt = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('pt-BR') : '')

export default function AusenciasView({ colaboradores = [] }) {
  const [ausencias, setAusencias] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ colaborador_id: '', tipo: 'ferias', inicio: '', fim: '', observacao: '' })
  const nomeById = useMemo(() => Object.fromEntries(colaboradores.map((c) => [c.id, c.nome])), [colaboradores])
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  useEffect(() => { load() }, [])
  async function load() {
    setLoading(true)
    const { data } = await supabase.from('colaborador_ausencias').select('*').order('inicio', { ascending: false })
    setAusencias(data ?? []); setLoading(false)
  }

  async function adicionar() {
    if (!form.colaborador_id) return toast.error('Selecione o colaborador.')
    if (!form.inicio) return toast.error('Informe a data de início.')
    const { error } = await supabase.from('colaborador_ausencias').insert({
      colaborador_id: form.colaborador_id, tipo: form.tipo, inicio: form.inicio, fim: form.fim || null, observacao: form.observacao || null,
    })
    if (error) return toast.error(error.message)
    setForm({ colaborador_id: '', tipo: 'ferias', inicio: '', fim: '', observacao: '' })
    load()
  }
  async function mudarStatus(id, status) {
    await supabase.from('colaborador_ausencias').update({ status }).eq('id', id); load()
  }
  async function remover(id) {
    if (!confirm('Excluir esta ausência?')) return
    await supabase.from('colaborador_ausencias').delete().eq('id', id); load()
  }

  const ativas = colaboradores.filter((c) => c.status !== 'desligado')

  return (
    <div className="space-y-4">
      {/* Nova solicitação */}
      <div className="card p-4">
        <div className="label-uppercase mb-2">Registrar férias / ausência</div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          <select className="input text-[13px]" value={form.colaborador_id} onChange={set('colaborador_id')}>
            <option value="">Colaborador…</option>
            {ativas.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          <select className="input text-[13px]" value={form.tipo} onChange={set('tipo')}>
            {TIPO_AUS.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
          </select>
          <input type="date" className="input text-[13px]" value={form.inicio} onChange={set('inicio')} />
          <input type="date" className="input text-[13px]" value={form.fim} onChange={set('fim')} />
          <button className="btn-primary text-[13px]" onClick={adicionar}>Adicionar</button>
        </div>
        <input className="input text-[13px] mt-2" placeholder="Observação (opcional)" value={form.observacao} onChange={set('observacao')} />
      </div>

      {loading ? <div className="card h-40 animate-pulse" /> : ausencias.length === 0 ? (
        <div className="card p-8 text-center text-gray text-sm">Nenhuma ausência registrada.</div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-surface-2 text-gray"><tr>
              <th className="text-left px-4 py-2 label-uppercase font-normal">Colaborador</th>
              <th className="text-left px-4 py-2 label-uppercase font-normal">Tipo</th>
              <th className="text-left px-4 py-2 label-uppercase font-normal">Período</th>
              <th className="text-left px-4 py-2 label-uppercase font-normal">Status</th>
              <th className="text-right px-4 py-2 label-uppercase font-normal">Ações</th>
            </tr></thead>
            <tbody>
              {ausencias.map((a) => {
                const st = STATUS_AUS[a.status] ?? STATUS_AUS.solicitado
                return (
                  <tr key={a.id} className="border-t border-border">
                    <td className="px-4 py-2 text-text-primary">{nomeById[a.colaborador_id] ?? '—'}</td>
                    <td className="px-4 py-2 text-gray">{TIPO_AUS.find((t) => t.v === a.tipo)?.l ?? a.tipo}</td>
                    <td className="px-4 py-2 text-gray">{fmt(a.inicio)}{a.fim ? ` – ${fmt(a.fim)}` : ''}</td>
                    <td className="px-4 py-2"><span className="badge text-[11px]" style={{ background: `${st.cor}18`, color: st.cor }}>{st.l}</span></td>
                    <td className="px-4 py-2 text-right whitespace-nowrap">
                      {a.status !== 'aprovado' && <button onClick={() => mudarStatus(a.id, 'aprovado')} className="text-[12px] text-green hover:underline mr-2">aprovar</button>}
                      {a.status !== 'rejeitado' && <button onClick={() => mudarStatus(a.id, 'rejeitado')} className="text-[12px] text-yellow hover:underline mr-2">rejeitar</button>}
                      <button onClick={() => remover(a.id)} className="text-[12px] text-red hover:underline">excluir</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
