/**
 * ColaboradoresTabela.jsx — visão estilo planilha com edição inline (em lote).
 * Texto = input (digitar), opções = select. Seleção de linhas + ações em lote.
 * Props: colaboradores, setores, cargos, onPatch(id,campo,valor), onBulk(ids,patch), onOpen(c)
 */
import { useState } from 'react'
import { TIPO_CONTRATACAO, STATUS_COLAB, corStatus } from '../../lib/rh.js'

export default function ColaboradoresTabela({ colaboradores, setores = [], onPatch, onBulk, onOpen }) {
  const [sel, setSel] = useState(() => new Set())
  const [loteCampo, setLoteCampo] = useState('status')
  const [loteValor, setLoteValor] = useState('ativo')

  const toggle = (id) => setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n })
  const todos = colaboradores.length > 0 && colaboradores.every((c) => sel.has(c.id))
  const toggleTodos = () => setSel(todos ? new Set() : new Set(colaboradores.map((c) => c.id)))

  const opcoesValor = loteCampo === 'tipo_contratacao' ? TIPO_CONTRATACAO
    : loteCampo === 'status' ? STATUS_COLAB
    : setores.map((s) => ({ v: s.id, l: s.nome }))
  const campoLoteReal = loteCampo === 'setor' ? 'setor_id' : loteCampo

  function aplicarLote() {
    const ids = [...sel]
    if (!ids.length) return
    onBulk?.(ids, { [campoLoteReal]: loteValor || null })
    setSel(new Set())
  }

  const Th = ({ children, w }) => <th className="text-left px-2 py-2 label-uppercase font-normal whitespace-nowrap" style={w ? { width: w } : undefined}>{children}</th>
  const txt = 'w-full bg-transparent border border-transparent hover:border-border focus:border-blue rounded px-1.5 py-1 text-[13px] outline-none'
  const selCls = 'w-full bg-transparent border border-transparent hover:border-border focus:border-blue rounded px-1 py-1 text-[12px] outline-none cursor-pointer'

  return (
    <div className="space-y-3">
      {sel.size > 0 && (
        <div className="flex items-center gap-2 flex-wrap card p-3 bg-blue/5 border-blue/30">
          <span className="text-[13px] font-semibold text-blue">{sel.size} selecionado(s)</span>
          <span className="text-[12px] text-gray">· definir</span>
          <select className="input py-1 text-[12px] w-36" value={loteCampo} onChange={(e) => { setLoteCampo(e.target.value); setLoteValor(e.target.value === 'tipo_contratacao' ? 'clt' : e.target.value === 'status' ? 'ativo' : (setores[0]?.id ?? '')) }}>
            <option value="status">Status</option>
            <option value="tipo_contratacao">Tipo</option>
            <option value="setor">Setor</option>
          </select>
          <select className="input py-1 text-[12px] w-44" value={loteValor} onChange={(e) => setLoteValor(e.target.value)}>
            {opcoesValor.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
          <button className="btn-primary text-[12px]" onClick={aplicarLote}>Aplicar aos selecionados</button>
          <button className="text-[12px] text-gray hover:text-red" onClick={() => setSel(new Set())}>limpar</button>
        </div>
      )}

      <div className="card overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="bg-surface-2 text-gray">
            <tr>
              <th className="px-2 py-2 w-8"><input type="checkbox" checked={todos} onChange={toggleTodos} /></th>
              <Th w="190px">Nome</Th>
              <Th w="150px">Tipo</Th>
              <Th w="130px">Status</Th>
              <Th w="150px">Setor</Th>
              <Th w="150px">Cargo</Th>
              <Th w="190px">E-mail</Th>
              <Th w="130px">Telefone</Th>
              <Th w="140px">Admissão</Th>
              <th className="px-2 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {colaboradores.map((c) => (
              <tr key={c.id} className="border-t border-border hover:bg-surface-2/40">
                <td className="px-2 py-1 text-center"><input type="checkbox" checked={sel.has(c.id)} onChange={() => toggle(c.id)} /></td>
                <td className="px-1 py-1">
                  <input className={txt} defaultValue={c.nome ?? ''} onBlur={(e) => e.target.value !== (c.nome ?? '') && onPatch?.(c.id, 'nome', e.target.value)} />
                </td>
                <td className="px-1 py-1">
                  <select className={selCls} value={c.tipo_contratacao ?? 'clt'} onChange={(e) => onPatch?.(c.id, 'tipo_contratacao', e.target.value)}>
                    {TIPO_CONTRATACAO.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
                  </select>
                </td>
                <td className="px-1 py-1">
                  <select className={selCls} value={c.status ?? 'ativo'} onChange={(e) => onPatch?.(c.id, 'status', e.target.value)} style={{ color: corStatus(c.status) }}>
                    {STATUS_COLAB.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
                  </select>
                </td>
                <td className="px-1 py-1">
                  <select className={selCls} value={c.setor_id ?? ''} onChange={(e) => onPatch?.(c.id, 'setor_id', e.target.value || null)}>
                    <option value="">—</option>
                    {setores.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
                  </select>
                </td>
                <td className="px-1 py-1">
                  <input className={txt} defaultValue={c.cargo_texto ?? ''} placeholder="—" onBlur={(e) => e.target.value !== (c.cargo_texto ?? '') && onPatch?.(c.id, 'cargo_texto', e.target.value)} />
                </td>
                <td className="px-1 py-1">
                  <input className={txt} defaultValue={c.email ?? ''} onBlur={(e) => e.target.value !== (c.email ?? '') && onPatch?.(c.id, 'email', e.target.value)} />
                </td>
                <td className="px-1 py-1">
                  <input className={txt} defaultValue={c.telefone ?? ''} onBlur={(e) => e.target.value !== (c.telefone ?? '') && onPatch?.(c.id, 'telefone', e.target.value)} />
                </td>
                <td className="px-1 py-1">
                  <input type="date" className={txt} defaultValue={c.data_admissao ?? ''} onBlur={(e) => e.target.value !== (c.data_admissao ?? '') && onPatch?.(c.id, 'data_admissao', e.target.value || null)} />
                </td>
                <td className="px-2 py-1 text-right">
                  <button onClick={() => onOpen?.(c)} className="text-[12px] text-blue-light hover:underline whitespace-nowrap">abrir</button>
                </td>
              </tr>
            ))}
            {colaboradores.length === 0 && (
              <tr><td colSpan="10" className="px-3 py-6 text-center text-gray text-sm">Nenhum colaborador.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
