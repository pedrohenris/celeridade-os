/**
 * FormatosModal.jsx — gestão dos Formatos editoriais (criar / renomear / recolorir / excluir).
 * A Social Media usa para manter as categorias reutilizáveis de conteúdo.
 */
import { useEffect, useState } from 'react'
import Modal from '../Modal.jsx'
import { toast } from '../../lib/toast'
import { listarFormatos, criarFormato, atualizarFormato, excluirFormato } from '../../lib/formatos.js'
import Dropdown from '../Dropdown.jsx'

const PALETA = ['#2222FF', '#7C3AED', '#14B8A6', '#19C37D', '#FDAB3D', '#FF4D6D', '#E91E63', '#0EA5E9', '#64748B']

function ColorDropdown({ value, onChange }) {
  return (
    <div className="shrink-0">
      <Dropdown
        title="Cor"
        alinhar="left"
        className="w-7 h-7 rounded-full border border-border block"
        style={{ background: value }}
        painelClassName="p-2 rounded-lg bg-surface border border-border shadow-lg grid grid-cols-5 gap-1.5"
        gatilho={null}
      >
        {({ fechar }) => PALETA.map(c => (
          <button key={c} type="button" className="w-6 h-6 rounded-full border border-border" style={{ background: c }}
            onClick={() => { onChange(c); fechar() }} />
        ))}
      </Dropdown>
    </div>
  )
}

export default function FormatosModal({ open, onClose, onChange }) {
  const [itens, setItens] = useState([])
  const [loading, setLoading] = useState(true)
  const [novoNome, setNovoNome] = useState('')
  const [novaCor, setNovaCor] = useState(PALETA[0])
  const [salvando, setSalvando] = useState(false)

  async function load() {
    setLoading(true)
    setItens(await listarFormatos({ incluirInativos: false }))
    setLoading(false)
  }
  useEffect(() => { if (open) load() }, [open])

  async function adicionar() {
    const nome = novoNome.trim()
    if (!nome || salvando) return
    setSalvando(true)
    try {
      await criarFormato({ nome, cor: novaCor })
      setNovoNome(''); setNovaCor(PALETA[0])
      await load(); onChange?.()
    } catch (e) { toast.error(e.message) } finally { setSalvando(false) }
  }

  async function renomear(f, nome) {
    const limpo = nome.trim()
    if (!limpo || limpo === f.nome) return
    try {
      await atualizarFormato(f.id, { nome: limpo })
      setItens(prev => prev.map(x => x.id === f.id ? { ...x, nome: limpo } : x)); onChange?.()
    } catch (e) { toast.error(e.message) }
  }
  async function recolorir(f, cor) {
    try {
      await atualizarFormato(f.id, { cor })
      setItens(prev => prev.map(x => x.id === f.id ? { ...x, cor } : x)); onChange?.()
    } catch (e) { toast.error(e.message) }
  }
  async function remover(f) {
    if (!confirm(`Excluir o formato "${f.nome}"? Os conteúdos com ele ficam sem formato.`)) return
    try {
      await excluirFormato(f.id)
      setItens(prev => prev.filter(x => x.id !== f.id)); onChange?.()
    } catch {
      // Em uso (FK): arquiva em vez de excluir
      try {
        await atualizarFormato(f.id, { ativo: false })
        setItens(prev => prev.filter(x => x.id !== f.id)); onChange?.()
        toast.success('Formato arquivado (estava em uso por conteúdos).')
      } catch (e2) { toast.error(e2.message) }
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Formatos" size="lg">
      <p className="text-[13px] text-gray mb-4">Categorias reutilizáveis de conteúdo (ex.: Corte de Podcast, React, Notícia). Aparecem no editor de cada post e no ranking por formato.</p>

      <div className="flex items-center gap-2 mb-4">
        <ColorDropdown value={novaCor} onChange={setNovaCor} />
        <input className="input flex-1" placeholder="Novo formato…" value={novoNome}
          onChange={e => setNovoNome(e.target.value)} onKeyDown={e => e.key === 'Enter' && adicionar()} />
        <button className="btn-primary shrink-0" onClick={adicionar} disabled={salvando || !novoNome.trim()}>Adicionar</button>
      </div>

      {loading ? (
        <div className="text-gray text-sm py-6 text-center">Carregando…</div>
      ) : itens.length === 0 ? (
        <div className="text-gray text-sm py-6 text-center">Nenhum formato ainda. Crie o primeiro acima.</div>
      ) : (
        <div className="space-y-1.5 max-h-[50vh] overflow-y-auto">
          {itens.map(f => (
            <div key={f.id} className="flex items-center gap-2 p-2 rounded-lg border border-border bg-surface-2">
              <ColorDropdown value={f.cor || '#2222FF'} onChange={c => recolorir(f, c)} />
              <input className="input flex-1" defaultValue={f.nome}
                onBlur={e => renomear(f, e.target.value)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()} />
              <button className="shrink-0 text-gray hover:text-red p-2" title="Excluir" onClick={() => remover(f)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}
