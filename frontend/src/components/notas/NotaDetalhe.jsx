/**
 * Nota aberta — propriedades no topo, conteúdo embaixo.
 *
 * Se for nota, o conteúdo é o BlockNote; se for board, o Excalidraw que já
 * existe. As propriedades são as mesmas nos dois, porque a organização não
 * deveria depender do formato do conteúdo.
 */
import { lazy, Suspense, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { toast } from '../../lib/toast'
import Icone from './IconesNotas.jsx'
import PessoasProp from './PessoasProp.jsx'

const NotaPageEditor = lazy(() => import('./NotaPageEditor.jsx'))
const ExcalidrawBoard = lazy(() => import('../miroBoard/ExcalidrawBoard.jsx'))

const STATUS = ['rascunho', 'em andamento', 'revisão', 'pronto', 'arquivado']

export default function NotaDetalhe({ nota: inicial, onVoltar, onMudou }) {
  const [nota, setNota] = useState(inicial)
  const [pastas, setPastas] = useState([])
  const [projetos, setProjetos] = useState([])
  const [pessoas, setPessoas] = useState([])
  const [tagNova, setTagNova] = useState('')

  useEffect(() => {
    Promise.all([
      supabase.from('notas_pastas').select('id,nome').eq('ativo', true).order('nome'),
      supabase.from('projetos').select('id,nome').order('nome'),
      supabase.from('notas_pessoas').select('profiles(id,nome,avatar_url)').eq('nota_id', nota.id),
    ]).then(([p, pr, pe]) => {
      setPastas(p.data ?? []); setProjetos(pr.data ?? [])
      setPessoas((pe.data ?? []).map((x) => x.profiles).filter(Boolean))
    })
  }, [nota.id])

  async function salvar(campos) {
    setNota((n) => ({ ...n, ...campos }))
    const { error } = await supabase.from('notas')
      .update({ ...campos, updated_at: new Date().toISOString() }).eq('id', nota.id)
    if (error) toast.error(error.message); else onMudou?.()
    // board guarda o próprio título também, para não divergir na tela de boards
    if (campos.titulo && nota.board_id) {
      await supabase.from('miro_boards').update({ titulo: campos.titulo }).eq('id', nota.board_id)
    }
  }

  async function recarregarPessoas() {
    const { data } = await supabase.from('notas_pessoas')
      .select('profiles(id,nome,avatar_url)').eq('nota_id', nota.id)
    setPessoas((data ?? []).map((x) => x.profiles).filter(Boolean))
    onMudou?.()
  }

  async function addTag(e) {
    e.preventDefault()
    const t = tagNova.trim()
    if (!t || nota.tags?.includes(t)) { setTagNova(''); return }
    await salvar({ tags: [...(nota.tags ?? []), t] })
    setTagNova('')
  }

  async function excluir() {
    if (!confirm('Excluir? O conteúdo vai junto e não dá para desfazer.')) return
    if (nota.board_id) await supabase.from('miro_boards').delete().eq('id', nota.board_id)
    const { error } = await supabase.from('notas').delete().eq('id', nota.id)
    if (error) { toast.error(error.message); return }
    onVoltar()
  }

  return (
    <div className="p-6 max-w-[1180px] mx-auto">
      <button onClick={onVoltar} className="btn-secondary !min-h-[36px] !px-3 text-[13px] mb-4 inline-flex items-center gap-1.5">
        <Icone nome="voltar" size={14} /> Notas
      </button>

      <div className="card p-6 mb-4">
        <input
          className="w-full bg-transparent outline-none font-display font-bold text-[26px] leading-tight
                     text-text-primary placeholder:text-gray/35"
          value={nota.titulo}
          onChange={(e) => setNota((n) => ({ ...n, titulo: e.target.value }))}
          onBlur={(e) => salvar({ titulo: e.target.value.trim() || 'Sem título' })}
          placeholder="Sem título"
        />

        <div className="mt-5 pt-5 border-t border-border space-y-2.5">
          <Linha rotulo="Tipo">
            <span className="text-[13.5px] flex items-center gap-2">
              <Icone nome={nota.tipo === 'board' ? 'board' : 'nota'} size={15} />
              {nota.tipo === 'board' ? 'Board' : 'Nota'}
            </span>
          </Linha>

          <Linha rotulo="Pessoas">
            <PessoasProp notaId={nota.id} valor={pessoas} onMudou={recarregarPessoas} />
          </Linha>

          <Linha rotulo="Pasta">
            <select className="campo" value={nota.pasta_id ?? ''} onChange={(e) => salvar({ pasta_id: e.target.value || null })}>
              <option value="">— sem pasta —</option>
              {pastas.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </Linha>

          <Linha rotulo="Projeto">
            <select className="campo" value={nota.projeto_id ?? ''} onChange={(e) => salvar({ projeto_id: e.target.value || null })}>
              <option value="">— nenhum —</option>
              {projetos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
            </select>
          </Linha>

          <Linha rotulo="Status">
            <select className="campo" value={nota.status ?? 'rascunho'} onChange={(e) => salvar({ status: e.target.value })}>
              {STATUS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Linha>

          <Linha rotulo="Data">
            <input type="date" className="campo" value={nota.data_ref ?? ''}
                   onChange={(e) => salvar({ data_ref: e.target.value || null })} />
          </Linha>

          <Linha rotulo="Tags">
            <div className="flex items-center gap-1.5 flex-wrap">
              {(nota.tags ?? []).map((t) => (
                <span key={t} className="flex items-center gap-1 text-[12px] px-2 py-1 rounded-pill bg-surface-2">
                  {t}
                  <button onClick={() => salvar({ tags: nota.tags.filter((x) => x !== t) })}
                          className="text-gray hover:text-red" aria-label="remover">×</button>
                </span>
              ))}
              <form onSubmit={addTag}>
                <input className="campo !min-h-[30px] !py-1 !w-[130px] !text-[12.5px]" placeholder="+ tag"
                       value={tagNova} onChange={(e) => setTagNova(e.target.value)} />
              </form>
            </div>
          </Linha>
        </div>
      </div>

      {nota.tipo === 'board' ? (
        <div className="card overflow-hidden" style={{ height: '72vh' }}>
          <Suspense fallback={<div className="p-6 text-sm text-gray">Carregando board…</div>}>
            <ExcalidrawBoard boardId={nota.board_id} />
          </Suspense>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <Suspense fallback={<div className="p-6 text-sm text-gray">Carregando editor…</div>}>
            <NotaPageEditor notaId={nota.id} initialContent={nota.pagina_json} />
          </Suspense>
        </div>
      )}

      <button onClick={excluir} className="text-[12.5px] text-gray hover:text-red mt-5 inline-flex items-center gap-1.5">
        <Icone nome="lixeira" size={13} /> excluir {nota.tipo === 'board' ? 'board' : 'nota'}
      </button>
    </div>
  )
}

function Linha({ rotulo, children }) {
  return (
    <div className="grid grid-cols-[112px_1fr] gap-3 items-start">
      <span className="label-uppercase pt-2">{rotulo}</span>
      <div className="min-w-0">{children}</div>
    </div>
  )
}
