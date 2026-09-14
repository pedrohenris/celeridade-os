/**
 * Notas — documentos e boards organizados em pastas.
 *
 * Nota e board vivem no MESMO índice (`notas`), então dividem pasta,
 * propriedades e pessoas. A diferença é só o que abre: BlockNote ou Excalidraw.
 * Isso evita a armadilha de ter dois módulos paralelos que nunca conversam —
 * é comum querer um board e a ata da reunião dele lado a lado.
 *
 * Quando a nota tem projeto, ela também aparece dentro daquele projeto.
 */
import { useEffect, useState, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { toast } from '../lib/toast'
import Icone from '../components/notas/IconesNotas.jsx'
import { Avatar } from '../components/notas/PessoasProp.jsx'
import NotaDetalhe from '../components/notas/NotaDetalhe.jsx'

const ICONES_PASTA = ['pasta', 'alvo', 'agenda', 'raio', 'livro', 'grafico', 'estrela', 'nota']
const CORES = ['#2222FF', '#7C3CFF', '#0FA968', '#E0A100', '#E9385C', '#14B8A6', '#44506A']

export default function Notas() {
  const { user } = useAuth()
  const [pastas, setPastas] = useState(null)
  const [itens, setItens] = useState([])
  const [pastaAberta, setPastaAberta] = useState(null)   // null = raiz, mostrando as pastas
  const [aberta, setAberta] = useState(null)             // nota aberta
  const [editorPasta, setEditorPasta] = useState(null)
  const [busca, setBusca] = useState('')

  useEffect(() => { carregar() }, [])

  async function carregar() {
    const [{ data: ps, error: e1 }, { data: ns, error: e2 }] = await Promise.all([
      supabase.from('notas_pastas').select('*').eq('ativo', true).order('ordem').order('nome'),
      supabase.from('notas')
        .select('*, projetos(id,nome), notas_pessoas(profiles(id,nome,avatar_url))')
        .order('updated_at', { ascending: false }),
    ])
    if (e1 || e2) { toast.error(`Falha ao carregar: ${(e1 ?? e2).message}`); setPastas([]); return }
    setPastas(ps ?? [])
    setItens((ns ?? []).map((n) => ({ ...n, pessoas: (n.notas_pessoas ?? []).map((x) => x.profiles).filter(Boolean) })))
  }

  // `modelo` vem de notas_pastas.modelos: título com a data do dia e a página já
  // montada com as seções a preencher.
  async function criar(tipo, modelo = null) {
    const hoje = new Date()
    const dd = String(hoje.getDate()).padStart(2, '0')
    const mm = String(hoje.getMonth() + 1).padStart(2, '0')
    const base = {
      tipo,
      titulo: modelo
        ? `${modelo.prefixo ?? modelo.nome} / ${dd}-${mm}-${hoje.getFullYear()}`
        : tipo === 'board' ? 'Novo board' : 'Nova nota',
      pasta_id: pastaAberta?.id ?? null,
      icone: modelo?.icone ?? (tipo === 'board' ? 'board' : 'nota'),
      // Sem isto a nota nasce órfã, e em pasta pessoal ela some da lista de
      // todo mundo: `criado_por = eu` descarta NULL em silêncio.
      criado_por: user?.id ?? null,
      // A TAG é o que faz o check-in e o check-out acharem a nota depois: os
      // dois rituais buscam por `'check-in' = any(tags)`, nunca pelo título.
      // Sem esta linha a nota nascia com tags vazio e ficava invisível para eles.
      ...(modelo ? { pagina_json: modelo.blocos ?? null,
                     tags: modelo.tags ?? (modelo.prefixo ? [modelo.prefixo.toLowerCase()] : []),
                     data_ref: `${hoje.getFullYear()}-${mm}-${dd}` } : {}),
    }
    // Board precisa do canvas primeiro: `notas` só guarda o ponteiro.
    if (tipo === 'board') {
      const { data: b, error: eb } = await supabase.from('miro_boards')
        .insert({ titulo: base.titulo, canvas_data: null, pasta_id: base.pasta_id }).select().single()
      if (eb) { toast.error(eb.message); return }
      base.board_id = b.id
    }
    const { data, error } = await supabase.from('notas').insert(base).select().single()
    if (error) { toast.error(error.message); return }
    await carregar()
    setAberta(data)
  }

  const buscando = busca.trim().length > 0

  // Pasta pessoal: cada um enxerga só o que escreveu. O filtro é aqui, na fonte,
  // e não em cada lugar que consome a lista — a busca atravessa pastas e a
  // contagem do cartão vem do mesmo array, então filtrar em um só lugar deixava
  // o vizinho vazando por outro. Isto é organização da lista, não sigilo: no
  // banco a leitura continua liberada para a empresa.
  const pastasPessoais = useMemo(
    () => new Set((pastas ?? []).filter((p) => p.pessoal).map((p) => p.id)),
    [pastas],
  )
  const meus = useMemo(
    () => itens.filter((n) => !pastasPessoais.has(n.pasta_id) || n.criado_por === user?.id),
    [itens, pastasPessoais, user?.id],
  )

  // Busca atravessa pastas de propósito: a navegação por pasta não pode
  // tornar mais difícil ACHAR — só mais fácil de guardar.
  const visiveis = useMemo(() => {
    let v = meus
    if (buscando) {
      const q = busca.toLowerCase()
      return v.filter((n) => n.titulo?.toLowerCase().includes(q) || n.tags?.some((t) => t.toLowerCase().includes(q)))
    }
    return pastaAberta ? v.filter((n) => n.pasta_id === pastaAberta.id) : []
  }, [meus, pastaAberta, busca, buscando])

  if (aberta) {
    return <NotaDetalhe nota={aberta} onVoltar={() => { setAberta(null); carregar() }} onMudou={carregar} />
  }
  if (pastas === null) return <div className="p-8 text-sm text-gray">Carregando…</div>

  const contar = (id, tipo) => meus.filter((n) => n.pasta_id === id && (!tipo || n.tipo === tipo)).length
  const ultimaMexida = (id) =>
    meus.filter((n) => n.pasta_id === id).map((n) => n.updated_at).sort().at(-1)
  const soltas = meus.filter((n) => !n.pasta_id)
  const naRaiz = !pastaAberta && !buscando

  return (
    <div className="p-6 max-w-[1180px] mx-auto">
      <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
        <div className="min-w-0">
          {pastaAberta ? (
            <>
              <button onClick={() => setPastaAberta(null)}
                      className="text-[12.5px] text-gray hover:text-text-primary flex items-center gap-1.5 mb-1">
                ← Notas
              </button>
              <h1 className="font-display font-bold text-[26px] leading-tight flex items-center gap-2.5">
                <Icone nome={pastaAberta.icone} size={22} style={{ color: pastaAberta.cor }} />
                {pastaAberta.nome}
              </h1>
              <p className="text-[13.5px] text-gray mt-1">
                {contar(pastaAberta.id)} {contar(pastaAberta.id) === 1 ? 'item' : 'itens'} nesta pasta
              </p>
            </>
          ) : (
            <>
              <h1 className="font-display font-bold text-[26px] leading-tight">Notas</h1>
              <p className="text-[13.5px] text-gray mt-1">
                Abra uma pasta para ver o que tem dentro. O que tiver projeto aparece também dentro dele.
              </p>
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          {pastaAberta ? (
            <>
              {(pastaAberta.modelos ?? []).map((m) => (
                <button key={m.nome} className="btn-primary" onClick={() => criar('nota', m)}>
                  + {m.nome}
                </button>
              ))}
              <button className="btn-secondary" onClick={() => criar('board')}>+ Board</button>
              <button
                className={(pastaAberta.modelos ?? []).length ? 'btn-secondary' : 'btn-primary'}
                onClick={() => criar('nota')}
              >
                + Nota
              </button>
            </>
          ) : (
            <button className="btn-primary" onClick={() => setEditorPasta('nova')}>+ Pasta</button>
          )}
        </div>
      </div>

      <input className="input mb-5 max-w-[320px]"
             placeholder={pastaAberta ? 'buscar em todas as pastas…' : 'buscar em todas as notas…'}
             value={busca} onChange={(e) => setBusca(e.target.value)} />

      {buscando && (
        <div className="text-[12.5px] text-gray mb-3">
          {visiveis.length} {visiveis.length === 1 ? 'resultado' : 'resultados'} em todas as pastas
          <button onClick={() => setBusca('')} className="text-blue ml-2 hover:underline">limpar</button>
        </div>
      )}

      {naRaiz ? (
        <>
          {pastas.length === 0 ? (
            <div className="card p-10 text-center">
              <Icone nome="pasta" size={30} className="mx-auto mb-3 text-gray/40" />
              <p className="text-[14px] text-gray">Nenhuma pasta ainda. Crie a primeira para começar a guardar.</p>
            </div>
          ) : (
            // gap-y maior: a aba da pasta avança 15px e encostaria na fileira de baixo.
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-6">
              {pastas.map((p) => (
                <CartaoPasta key={p.id} pasta={p}
                             notas={contar(p.id, 'nota')} boards={contar(p.id, 'board')}
                             ultima={ultimaMexida(p.id)}
                             onAbrir={() => setPastaAberta(p)} onEditar={() => setEditorPasta(p)} />
              ))}
            </div>
          )}

          {soltas.length > 0 && (
            <>
              <div className="label-uppercase mt-8 mb-3">fora de qualquer pasta</div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                {soltas.map((n) => (
                  <Cartao key={n.id} nota={n} pasta={null} onAbrir={() => setAberta(n)} />
                ))}
              </div>
            </>
          )}
        </>
      ) : visiveis.length === 0 ? (
        <div className="card p-10 text-center">
          <Icone nome="nota" size={30} className="mx-auto mb-3 text-gray/40" />
          <p className="text-[14px] text-gray">
            {buscando ? 'Nada encontrado.' : 'Pasta vazia — crie a primeira nota aqui em cima.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {visiveis.map((n) => (
            <Cartao key={n.id} nota={n} pasta={pastas.find((p) => p.id === n.pasta_id)}
                    onAbrir={() => setAberta(n)} />
          ))}
        </div>
      )}

      {editorPasta && (
        <EditorPasta pasta={editorPasta === 'nova' ? null : editorPasta}
                     onFechar={() => setEditorPasta(null)}
                     onPronto={() => { setEditorPasta(null); carregar() }} />
      )}
    </div>
  )
}

/**
 * A pasta desenhada como pasta — mesma linguagem da aba Projetos.
 *
 * A classe `.pasta` traz a aba em cima, a folha espiando e a faixa da cor no
 * pé. Reaproveitar em vez de inventar um segundo estilo de cartão é o que faz
 * "pasta" significar a mesma coisa nas duas telas.
 */
function CartaoPasta({ pasta, notas, boards, ultima, onAbrir, onEditar }) {
  const total = notas + boards
  return (
    <div className="relative group">
      <button onClick={onAbrir} className="pasta w-full text-left" style={{ '--cor-pasta': pasta.cor }}>
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider shrink-0"
                style={{ color: pasta.cor }}>
            <Icone nome={pasta.icone} size={12} /> pasta
          </span>
          <span className="text-[10.5px] font-semibold text-[#7A88A6] shrink-0">
            {total === 0 ? 'vazia' : `${total} ${total === 1 ? 'item' : 'itens'}`}
          </span>
        </div>

        <h3 className="font-display font-bold text-[16px] leading-snug text-[#12203A] truncate">{pasta.nome}</h3>

        <p className="text-[12.5px] text-[#6B7896] mt-1">
          {total === 0
            ? 'nada guardado ainda'
            : [notas && `${notas} nota${notas === 1 ? '' : 's'}`,
               boards && `${boards} board${boards === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}
        </p>

        {ultima && (
          <div className="text-[11px] text-[#8593AF] mt-3">última mexida {quando(ultima)}</div>
        )}

        <span className="pasta-status" />
      </button>

      <button onClick={(e) => { e.stopPropagation(); onEditar() }}
        className="absolute top-3 right-3 w-7 h-7 rounded-full bg-[#FFFFFF] border border-border
                   grid place-items-center opacity-0 group-hover:opacity-100 transition-opacity z-10"
        aria-label={`editar ${pasta.nome}`}>
        <Icone nome="lapis" size={11} />
      </button>
    </div>
  )
}

function Cartao({ nota, pasta, onAbrir }) {
  return (
    <button onClick={onAbrir} className="card p-4 text-left hover:shadow-card-hover transition-shadow">
      <div className="flex items-start gap-3">
        <span className="w-9 h-9 rounded-[10px] grid place-items-center shrink-0"
              style={{ background: `${pasta?.cor ?? '#2222FF'}18`, color: pasta?.cor ?? '#2222FF' }}>
          <Icone nome={nota.tipo === 'board' ? 'board' : 'nota'} size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-display font-bold text-[14.5px] leading-snug truncate">{nota.titulo}</div>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span className="label-uppercase text-[9.5px]">{nota.tipo === 'board' ? 'board' : 'nota'}</span>
            {pasta && <span className="text-[11.5px] text-gray">· {pasta.nome}</span>}
            {nota.projetos?.nome && (
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-blue/10 text-blue truncate max-w-[140px]">
                {nota.projetos.nome}
              </span>
            )}
          </div>
        </div>
      </div>

      {nota.tags?.length > 0 && (
        <div className="flex gap-1.5 flex-wrap mt-3">
          {nota.tags.slice(0, 4).map((t) => (
            <span key={t} className="text-[11px] px-2 py-0.5 rounded-pill bg-surface-2 text-gray">{t}</span>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between mt-3">
        <div className="flex -space-x-1.5">
          {nota.pessoas.slice(0, 4).map((p) => (
            <span key={p.id} className="ring-2 ring-[#FFFFFF] rounded-full"><Avatar p={p} tamanho={22} /></span>
          ))}
        </div>
        <span className="text-[11px] text-gray">{quando(nota.updated_at)}</span>
      </div>
    </button>
  )
}

function EditorPasta({ pasta, onFechar, onPronto }) {
  const criando = !pasta
  const [f, setF] = useState({
    nome: pasta?.nome ?? '', icone: pasta?.icone ?? 'pasta', cor: pasta?.cor ?? '#2222FF',
    pessoal: pasta?.pessoal ?? false,
  })
  const [salvando, setSalvando] = useState(false)

  async function salvar(e) {
    e.preventDefault()
    if (!f.nome.trim()) return
    setSalvando(true)
    const dados = { nome: f.nome.trim(), icone: f.icone, cor: f.cor, pessoal: f.pessoal }
    const { error } = criando
      ? await supabase.from('notas_pastas').insert(dados)
      : await supabase.from('notas_pastas').update(dados).eq('id', pasta.id)
    setSalvando(false)
    if (error) { toast.error(error.message); return }
    onPronto()
  }

  async function arquivar() {
    if (!confirm(`Arquivar “${pasta.nome}”? As notas continuam existindo, ficam sem pasta.`)) return
    const { error } = await supabase.from('notas_pastas').update({ ativo: false }).eq('id', pasta.id)
    if (error) { toast.error(error.message); return }
    onPronto()
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-6" onClick={onFechar}>
      <div className="absolute inset-0 bg-[#141B2E]/50 backdrop-blur-sm" />
      <form onSubmit={salvar} onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[420px] p-6 rounded-card border border-border"
            style={{ background: '#FFFFFF', boxShadow: '0 24px 60px rgba(31,56,100,.28)' }}>
        <div className="label-uppercase mb-4">{criando ? 'nova pasta' : 'editar pasta'}</div>
        <input className="input" autoFocus placeholder="nome da pasta"
               value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} />

        <div className="label-uppercase mt-4 mb-2">ícone</div>
        <div className="flex flex-wrap gap-1.5">
          {ICONES_PASTA.map((n) => (
            <button type="button" key={n} onClick={() => setF({ ...f, icone: n })}
              className={`w-10 h-10 rounded-lg border grid place-items-center ${f.icone === n ? 'border-blue bg-blue/10' : 'border-border'}`}>
              <Icone nome={n} size={17} style={{ color: f.icone === n ? f.cor : '#8A93A8' }} />
            </button>
          ))}
        </div>

        <div className="label-uppercase mt-4 mb-2">cor</div>
        <div className="flex gap-2">
          {CORES.map((c) => (
            <button type="button" key={c} onClick={() => setF({ ...f, cor: c })}
              className={`w-9 h-9 rounded-lg ${f.cor === c ? 'ring-2 ring-offset-2 ring-text-primary' : ''}`}
              style={{ background: c }} aria-label={c} />
          ))}
        </div>

        <label className="flex items-start gap-2.5 mt-5 cursor-pointer">
          <input type="checkbox" className="mt-0.5" checked={f.pessoal}
                 onChange={(e) => setF({ ...f, pessoal: e.target.checked })} />
          <span className="text-[13px] leading-snug">
            Pasta pessoal
            <span className="block text-[12px] text-gray">
              Cada pessoa vê apenas as notas que escreveu. Serve para diário, check-in e
              check-out, onde a lista de todo mundo junta vira bagunça.
            </span>
          </span>
        </label>

        <div className="flex gap-2 mt-6">
          {!criando && (
            <button type="button" onClick={arquivar} className="btn-secondary !text-red !px-4">arquivar</button>
          )}
          <button type="button" className="btn-secondary flex-1" onClick={onFechar}>cancelar</button>
          <button className="btn-primary flex-1" disabled={salvando || !f.nome.trim()}>
            {criando ? 'criar' : 'salvar'}
          </button>
        </div>
      </form>
    </div>
  )
}

function quando(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  const min = Math.round((Date.now() - d) / 60000)
  if (min < 1) return 'agora'
  if (min < 60) return `${min} min`
  if (min < 1440) return `${Math.round(min / 60)} h`
  const dias = Math.round(min / 1440)
  if (dias < 30) return `${dias} d`
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
}
