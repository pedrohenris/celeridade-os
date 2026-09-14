/**
 * As notas e boards indexados neste projeto.
 *
 * O conteúdo mora no módulo Notas; aqui é só a vista filtrada. Isso evita a
 * duplicação clássica — uma ata escrita "dentro do projeto" que ninguém acha
 * depois porque não está onde as notas moram.
 *
 * Dá para indexar uma nota já existente sem sair daqui.
 */
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { toast } from '../../lib/toast'
import Icone from './IconesNotas.jsx'
import { Avatar } from './PessoasProp.jsx'

export default function NotasDoProjeto({ projetoId }) {
  const [notas, setNotas] = useState(null)
  const [soltas, setSoltas] = useState([])
  const [indexando, setIndexando] = useState(false)
  const navegar = useNavigate()

  useEffect(() => { carregar() }, [projetoId])

  async function carregar() {
    const [{ data: minhas, error }, { data: livres }] = await Promise.all([
      supabase.from('notas')
        .select('*, notas_pastas(nome,cor), notas_pessoas(profiles(id,nome,avatar_url))')
        .eq('projeto_id', projetoId).order('updated_at', { ascending: false }),
      supabase.from('notas').select('id,titulo,tipo').is('projeto_id', null)
        .order('updated_at', { ascending: false }).limit(50),
    ])
    if (error) { toast.error(error.message); setNotas([]); return }
    setNotas((minhas ?? []).map((n) => ({ ...n, pessoas: (n.notas_pessoas ?? []).map((x) => x.profiles).filter(Boolean) })))
    setSoltas(livres ?? [])
  }

  async function criar(tipo) {
    const base = {
      tipo, projeto_id: projetoId,
      titulo: tipo === 'board' ? 'Novo board' : 'Nova nota',
      icone: tipo === 'board' ? 'board' : 'nota',
    }
    if (tipo === 'board') {
      const { data: b, error: eb } = await supabase.from('miro_boards')
        .insert({ titulo: base.titulo, projeto_id: projetoId, canvas_data: null }).select().single()
      if (eb) { toast.error(eb.message); return }
      base.board_id = b.id
    }
    const { error } = await supabase.from('notas').insert(base)
    if (error) { toast.error(error.message); return }
    carregar()
  }

  async function indexar(notaId) {
    const { error } = await supabase.from('notas').update({ projeto_id: projetoId }).eq('id', notaId)
    if (error) { toast.error(error.message); return }
    setIndexando(false); carregar()
  }

  async function desindexar(n) {
    if (!confirm(`Tirar “${n.titulo}” deste projeto? A nota continua existindo no módulo Notas.`)) return
    await supabase.from('notas').update({ projeto_id: null }).eq('id', n.id)
    carregar()
  }

  if (notas === null) return <div className="card p-10 text-center text-gray text-sm">Carregando…</div>

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <span className="label-uppercase">{notas.length} {notas.length === 1 ? 'item' : 'itens'} neste projeto</span>
        <div className="flex gap-2">
          <button className="btn-secondary !min-h-[36px] !text-[13px]" onClick={() => setIndexando((v) => !v)}>
            indexar existente
          </button>
          <button className="btn-secondary !min-h-[36px] !text-[13px]" onClick={() => criar('board')}>+ Board</button>
          <button className="btn-primary !min-h-[36px] !text-[13px]" onClick={() => criar('nota')}>+ Nota</button>
        </div>
      </div>

      {indexando && (
        <div className="card p-4">
          <div className="label-uppercase mb-2">notas sem projeto</div>
          {soltas.length === 0 ? (
            <p className="text-[13px] text-gray">Todas as notas já estão indexadas em algum projeto.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {soltas.map((s) => (
                <button key={s.id} onClick={() => indexar(s.id)}
                  className="glass-chip rounded-pill px-3 py-1.5 text-[13px] flex items-center gap-1.5 hover:text-text-primary">
                  <Icone nome={s.tipo === 'board' ? 'board' : 'nota'} size={13} />
                  {s.titulo}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {notas.length === 0 ? (
        <div className="card p-10 text-center">
          <Icone nome="nota" size={28} className="mx-auto mb-3 text-gray/40" />
          <p className="text-[14px] text-gray">Nenhuma nota ou board neste projeto ainda.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {notas.map((n) => (
            <div key={n.id} className="card p-4">
              <div className="flex items-start gap-3">
                <span className="w-9 h-9 rounded-[10px] grid place-items-center shrink-0"
                      style={{ background: `${n.notas_pastas?.cor ?? '#2222FF'}18`, color: n.notas_pastas?.cor ?? '#2222FF' }}>
                  <Icone nome={n.tipo === 'board' ? 'board' : 'nota'} size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold text-[14.5px] truncate">{n.titulo}</div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="label-uppercase text-[9.5px]">{n.tipo === 'board' ? 'board' : 'nota'}</span>
                    {n.notas_pastas?.nome && <span className="text-[11.5px] text-gray">· {n.notas_pastas.nome}</span>}
                    {n.status && <span className="text-[11.5px] text-gray">· {n.status}</span>}
                  </div>
                </div>
                <button onClick={() => desindexar(n)} className="text-gray/50 hover:text-red text-[16px] px-1"
                        title="tirar deste projeto">×</button>
              </div>

              <div className="flex items-center justify-between mt-3">
                <div className="flex -space-x-1.5">
                  {n.pessoas.slice(0, 4).map((p) => (
                    <span key={p.id} className="ring-2 ring-[#FFFFFF] rounded-full"><Avatar p={p} tamanho={22} /></span>
                  ))}
                </div>
                <button onClick={() => navegar('/notas')} className="text-[12.5px] text-blue">abrir →</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
