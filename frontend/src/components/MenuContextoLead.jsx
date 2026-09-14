// Menu de contexto do card de lead (botão direito no pipeline).
//
// Existe porque não havia nenhuma forma de tirar um lead de um pipeline e
// colocar em outro: o arrastar-e-soltar só move entre COLUNAS do pipeline
// aberto. Trocar de pipeline exigia editar o lead pela mão.
//
// GOTCHA que o menu resolve sozinho: cada pipeline tem seu próprio vocabulário
// de status. O Principal vai de "novo" a "congelado"; o Pós-perda usa
// "na_geladeira", "nutrindo", "reagiu", "requalificado". O board monta a coluna
// casando `leads.status` com a chave normalizada do nome do funil, então um lead
// com status "novo" jogado no Pós-perda não teria coluna e SUMIRIA da tela.
// Por isso mover de pipeline também reposiciona o lead na primeira etapa do
// destino. Quem calcula essa etapa é o CRM, em handleMoverPipeline.
//
// Trocar o responsável grava DUAS colunas: `responsavel` (o que aparece) e
// `owner_id` (o que a RLS usa para decidir quem enxerga o lead). Mexer só na
// primeira deixaria o novo dono aparecendo na tela e sem acesso ao registro.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { IcArchive, IcFunnel, IcList, IcUser } from './ui/UiIcons.jsx'
import { IcChat } from './whatsapp/WaIcons.jsx'

const LARGURA = 210

export default function MenuContextoLead({
  lead,
  x,
  y,
  pipelines = [],
  pipelineAtual,
  pessoas = [],
  podeTrocarResponsavel = false,
  onAbrir,
  onWhatsapp,
  onMover,
  onResponsavel,
  onLixeira,
  onFechar,
}) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ x, y })
  const [abrindoMover, setAbrindoMover] = useState(false)
  const [abrindoResp, setAbrindoResp] = useState(false)

  // Encosta o menu na borda em vez de vazar para fora da janela.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const { width, height } = el.getBoundingClientRect()
    setPos({
      x: Math.min(x, window.innerWidth - width - 8),
      y: Math.min(y, window.innerHeight - height - 8),
    })
  }, [x, y, abrindoMover, abrindoResp])

  useEffect(() => {
    const fora = (e) => { if (ref.current && !ref.current.contains(e.target)) onFechar?.() }
    const tecla = (e) => { if (e.key === 'Escape') onFechar?.() }
    // O menu é `fixed` no ponto do clique: se o board rolar por baixo, ele fica
    // apontando para o card errado, então fecha. Mas com `capture` isso pega
    // QUALQUER scroll da página, inclusive o que o próprio menu dispara ao
    // abrir a lista de pessoas e crescer — e aí ele se fechava sozinho.
    // Só fecha quando quem rolou está fora do menu.
    const rolou = (e) => {
      if (ref.current && e.target instanceof Node && ref.current.contains(e.target)) return
      onFechar?.()
    }
    document.addEventListener('mousedown', fora)
    document.addEventListener('keydown', tecla)
    document.addEventListener('scroll', rolou, true)
    return () => {
      document.removeEventListener('mousedown', fora)
      document.removeEventListener('keydown', tecla)
      document.removeEventListener('scroll', rolou, true)
    }
  }, [onFechar])

  const destinos = pipelines.filter((p) => p !== pipelineAtual)
  const temZap = Boolean(lead?.whatsapp || lead?.telefone || lead?.telefone2)
  // owner_id é quem a RLS enxerga; responsavel é o que aparece na tela. Os dois
  // andam juntos desde 25/08, então basta olhar um para saber o dono atual.
  const donoId = lead?.owner_id ?? lead?.responsavel ?? null
  const donoNome = pessoas.find((p) => p.id === donoId)?.nome ?? 'ninguém'

  const Item = ({ Icon, label, on, perigo = false, sufixo = null }) => (
    <button
      onClick={on}
      className={[
        'w-full text-left px-3 py-2 text-[13px] inline-flex items-center gap-2',
        perigo
          ? 'text-red hover:bg-red/10'
          : 'text-gray hover:bg-surface-2 hover:text-text-primary',
      ].join(' ')}
    >
      {Icon ? <Icon width={14} height={14} /> : <span className="w-[14px]" />}
      <span className="flex-1 truncate">{label}</span>
      {sufixo}
    </button>
  )

  return (
    <div
      ref={ref}
      role="menu"
      style={{ position: 'fixed', left: pos.x, top: pos.y, width: LARGURA, zIndex: 60 }}
      className="glass-strong rounded-card shadow-card py-1"
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="px-3 py-1.5 text-[11px] text-gray/70 truncate border-b border-white/5 mb-1">
        {lead?.empresa || lead?.nome}
      </div>

      <Item Icon={IcList} label="Abrir lead" on={() => { onFechar?.(); onAbrir?.(lead) }} />
      {temZap && (
        <Item Icon={IcChat} label="Abrir WhatsApp" on={() => { onFechar?.(); onWhatsapp?.(lead) }} />
      )}

      {destinos.length > 0 && (
        <>
          <div className="my-1 border-t border-white/5" />
          <Item
            Icon={IcFunnel}
            label="Mover para"
            on={() => setAbrindoMover((v) => !v)}
            sufixo={<span className="text-[10px] opacity-60">{abrindoMover ? '▾' : '▸'}</span>}
          />
          {abrindoMover && destinos.map((p) => (
            <button
              key={p}
              onClick={() => { onFechar?.(); onMover?.(lead, p) }}
              className="w-full text-left pl-9 pr-3 py-2 text-[13px] text-gray hover:bg-surface-2 hover:text-text-primary truncate"
            >
              {p}
            </button>
          ))}
        </>
      )}

      {podeTrocarResponsavel && pessoas.length > 0 && (
        <>
          <div className="my-1 border-t border-white/5" />
          <Item
            Icon={IcUser}
            label="Responsável"
            on={() => setAbrindoResp((v) => !v)}
            sufixo={(
              <span className="text-[10px] opacity-60 max-w-[70px] truncate">
                {donoNome.split(' ')[0]} {abrindoResp ? '▾' : '▸'}
              </span>
            )}
          />
          {abrindoResp && pessoas.map((pessoa) => (
            <button
              key={pessoa.id}
              disabled={pessoa.id === donoId}
              onClick={() => { onFechar?.(); onResponsavel?.(lead, pessoa) }}
              className={[
                'w-full text-left pl-9 pr-3 py-2 text-[13px] truncate inline-flex items-center gap-2',
                pessoa.id === donoId
                  ? 'text-text-primary cursor-default'
                  : 'text-gray hover:bg-surface-2 hover:text-text-primary',
              ].join(' ')}
            >
              <span className="flex-1 truncate">{pessoa.nome}</span>
              {pessoa.id === donoId && <span className="text-[10px] opacity-60">atual</span>}
            </button>
          ))}
        </>
      )}

      {onLixeira && (
        <>
          <div className="my-1 border-t border-white/5" />
          <Item Icon={IcArchive} label="Jogar na lixeira" perigo on={() => { onFechar?.(); onLixeira?.(lead) }} />
        </>
      )}
    </div>
  )
}
