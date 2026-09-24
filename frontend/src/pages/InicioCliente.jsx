// ─── Página de início do cliente (pública, sem login) ───────────────────
//
// O cliente recebe /inicio/:token pelo WhatsApp e faz o que o link pedir:
// pagar, informar quem é a equipe, listar o que a empresa entrega aos
// próprios clientes e escolher a janela do kickoff. Quais passos aparecem é
// escolha de quem gera o link (`etapas`): o portfólio costuma ser pedido
// depois do kickoff, e aí mostrar o pagamento de novo seria cobrar.
//
// ENVIAR NÃO FECHA O NEGÓCIO. Quem promove o deal para ganho é a edge
// function, e só quando as DUAS condições valem ao mesmo tempo: organograma
// entregue e pagamento marcado. Por isso o checkbox de pagamento tem ação
// própria e continua vivo depois do envio — o financeiro do cliente libera o
// dinheiro depois do formulário, não junto.
//
// Duas decisões que não são óbvias no código:
//
//  · Tudo passa pela edge function `onboarding-publico`. A página NUNCA fala
//    com as tabelas direto: sem sessão, a RLS derrubaria a leitura, e abrir
//    policy de anon em leads/deals para uma tela de formulário seria trocar
//    um problema de UX por um buraco de segurança.
//  · O organograma aceita os dois caminhos de propósito. Empresa que já tem
//    o organograma num PDF não vai redigitar vinte pessoas, e empresa que não
//    tem precisa do formulário. Quem manda arquivo ainda preenche horário,
//    que é o dado que nenhum organograma carrega.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'

// ─── ícones ────────────────────────────────────────────────────────────
const svg = {
  width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none',
  stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
}
const IconCheck = (p) => <svg {...svg} {...p}><path d="M20 6 9 17l-5-5" /></svg>
const IconCopiar = (p) => (
  <svg {...svg} {...p}>
    <rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a2 2 0 0 1 2-2h10" />
  </svg>
)
const IconAnexo = (p) => (
  <svg {...svg} {...p}><path d="M21.4 11.1 12.3 20a5.5 5.5 0 0 1-7.8-7.8l9.2-9.1a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.1a1.8 1.8 0 0 1-2.6-2.6l8.5-8.4" /></svg>
)
const IconMais = (p) => <svg {...svg} {...p}><path d="M12 5v14M5 12h14" /></svg>
const IconLixo = (p) => (
  <svg {...svg} {...p}><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m2 0v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V6" /></svg>
)

// ─── campos da equipe ──────────────────────────────────────────────────
const QUEM = [
  ['nome', 'Nome', 'Nome e sobrenome'],
  ['cargo', 'Cargo', 'Função que exerce'],
  ['area', 'Área', 'Fiscal, contábil, folha…'],
  ['reporta', 'Reporta a', 'Nome do gestor direto'],
]
const QUANDO = [
  ['entrada', 'Entrada', '08:00'],
  ['saida', 'Saída', '17:48'],
  ['almoco', 'Almoço', '12:00 às 13:00'],
  ['dias', 'Dias e formato', 'Seg a sex, presencial ter e qui'],
]
const CAMPOS = [...QUEM, ...QUANDO]
const pessoaVazia = () => Object.fromEntries(CAMPOS.map(([k]) => [k, '']))

// ─── campos do portfólio ───────────────────────────────────────────────
// "O que precisam do cliente" é o campo que mais importa para o diagnóstico:
// numa contabilidade, é onde mora a cobrança de documento.
const SERVICO = [
  ['nome', 'Serviço', 'Folha de pagamento'],
  ['entrega', 'O que o cliente recebe', 'Holerites, guias de INSS e FGTS'],
  ['quando', 'Quando', 'Mensal, até o dia 5'],
  ['insumo', 'O que vocês precisam do cliente', 'Ponto e admissões até o dia 25'],
  ['quem', 'Quem executa', 'Departamento pessoal'],
  ['clientes', 'Clientes que usam', 'Cerca de 1.200'],
]
const servicoVazio = () => Object.fromEntries(SERVICO.map(([k]) => [k, '']))

const ORDEM_DAS_ETAPAS = ['pagamento', 'equipe', 'portfolio', 'kickoff']
const ETAPAS_PADRAO = ['pagamento', 'equipe', 'kickoff']

const MB = 1024 * 1024
const TAMANHO_MAX = 25 * MB
const ACEITA = '.pdf,.png,.jpg,.jpeg,.webp,.heic,.gif,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.csv,.txt'

const dinheiro = (v) =>
  Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 })

const quando = (iso) => {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

const tamanhoLegivel = (b) => (!b ? '' : b < MB ? `${Math.round(b / 1024)} KB` : `${(b / MB).toFixed(1)} MB`)

// ─── blocos de apoio ───────────────────────────────────────────────────

function Passo({ numero, rotulo, titulo, feito, children }) {
  return (
    <section className="card p-6 sm:p-8">
      <div className="flex items-start gap-4">
        <div
          className={`icon-solido w-9 h-9 text-sm font-bold ${feito ? 'solido-verde' : 'solido-azul'}`}
          aria-hidden="true"
        >
          {feito ? <IconCheck width={18} height={18} /> : numero}
        </div>
        <div className="min-w-0 flex-1">
          <p className="label-uppercase mb-1">{rotulo}</p>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-white mb-4">{titulo}</h2>
          {children}
        </div>
      </div>
    </section>
  )
}

function Chip({ ok, children }) {
  return (
    <span
      className={`inline-flex items-center gap-2 rounded-pill px-3.5 py-1.5 text-[12px] font-semibold border ${
        // `bg-white` aqui seria tinta navy: no tailwind.config deste projeto o
        // token `white` é o texto escuro, não o branco. Fundo claro é `surface`.
        ok ? 'text-green border-green/30 bg-green/5' : 'text-gray border-border bg-surface/70'
      }`}
    >
      <span className={`w-2 h-2 rounded-full ${ok ? 'bg-green' : 'bg-border'}`} />
      {children}
    </span>
  )
}

function Campo({ id, rotulo, valor, placeholder, onChange, disabled }) {
  return (
    <label className="flex flex-col gap-1.5 min-w-0" htmlFor={id}>
      <span className="label-uppercase">{rotulo}</span>
      <input
        id={id}
        type="text"
        className="input"
        value={valor ?? ''}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  )
}

/** Caixa de anexo de um passo. Cada passo tem a sua, com categoria própria. */
function CaixaDeAnexos({ titulo, descricao, anexos, travado, subindo, onEscolher, onRemover }) {
  const input = useRef(null)
  return (
    <div
      className="mt-5 rounded-input p-5"
      style={{ background: '#FBFCFE', border: '1px dashed #C9D4E8' }}
      onDragOver={(e) => { e.preventDefault() }}
      onDrop={(e) => { e.preventDefault(); if (!travado) onEscolher(e.dataTransfer.files) }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-white text-[14px]">{titulo}</p>
          <p className="text-gray text-[13px] mt-0.5">{descricao}</p>
        </div>
        <button
          type="button"
          className="btn-secondary shrink-0"
          disabled={travado || subindo}
          onClick={() => input.current?.click()}
        >
          <IconAnexo width={16} height={16} /> {subindo ? 'Enviando…' : 'Anexar arquivo'}
        </button>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACEITA}
          className="hidden"
          onChange={async (e) => { await onEscolher(e.target.files); e.target.value = '' }}
        />
      </div>

      {anexos.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2">
          {anexos.map((a) => (
            <li
              key={a.id}
              className="flex items-center gap-3 rounded-input px-3.5 py-2.5"
              style={{ background: '#FFFFFF', border: '1px solid #E3E9F3' }}
            >
              <IconAnexo width={16} height={16} className="text-blue shrink-0" />
              <span className="text-[13px] text-white truncate flex-1 min-w-0">{a.nome}</span>
              <span className="text-[12px] text-gray tabular-nums shrink-0">{tamanhoLegivel(a.tamanho)}</span>
              {!travado && (
                <button
                  type="button"
                  className="text-gray hover:text-red transition-colors shrink-0"
                  aria-label={`Remover ${a.nome}`}
                  onClick={() => onRemover(a.id)}
                >
                  <IconLixo width={16} height={16} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// ─── página ────────────────────────────────────────────────────────────

export default function InicioCliente() {
  const { token } = useParams()

  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState(null)
  const [cfg, setCfg] = useState(null)
  const [anexos, setAnexos] = useState([])
  const [enviando, setEnviando] = useState(false)
  const [subindo, setSubindo] = useState(null) // categoria que está subindo
  const [aviso, setAviso] = useState('')

  const [pago, setPago] = useState(false)
  const [pagoEm, setPagoEm] = useState(null)
  const [janela, setJanela] = useState(null)
  const [observacao, setObservacao] = useState('')
  const [equipe, setEquipe] = useState([pessoaVazia()])
  const [servicos, setServicos] = useState([servicoVazio()])

  const timerSalvar = useRef(null)
  const timerAviso = useRef(null)
  const primeiraPintura = useRef(true)

  const chamar = useCallback(
    async (acao, extra = {}) => {
      const { data, error } = await supabase.functions.invoke('onboarding-publico', {
        body: { token, acao, ...extra },
      })
      if (error) throw error
      if (data?.error) throw new Error(data.error)
      return data
    },
    [token],
  )

  const aplicar = useCallback((dados) => {
    setCfg(dados)
    setAnexos(dados.anexos ?? [])
    const r = dados.respostas ?? {}
    setPago(!!r.pago)
    setPagoEm(r.pago_em ?? null)
    setJanela(r.janela ?? null)
    setObservacao(r.observacao ?? '')
    setEquipe(Array.isArray(r.equipe) && r.equipe.length ? r.equipe : [pessoaVazia()])
    setServicos(Array.isArray(r.servicos) && r.servicos.length ? r.servicos : [servicoVazio()])
  }, [])

  // ── carrega uma vez ──
  useEffect(() => {
    let vivo = true
    ;(async () => {
      try {
        const d = await chamar('carregar')
        if (vivo) aplicar(d.dados)
      } catch (e) {
        if (vivo) setErro(String(e?.message ?? e))
      } finally {
        if (vivo) setCarregando(false)
      }
    })()
    return () => { vivo = false }
  }, [chamar, aplicar])

  const piscar = useCallback((texto) => {
    setAviso(texto)
    clearTimeout(timerAviso.current)
    timerAviso.current = setTimeout(() => setAviso(''), 2600)
  }, [])

  // ── rascunho automático ──
  // A primeira pintura NÃO salva: gravaria por cima do que veio do servidor
  // antes do cliente encostar em qualquer campo.
  const travado = cfg?.status === 'enviado'
  useEffect(() => {
    if (carregando || travado) return
    if (primeiraPintura.current) { primeiraPintura.current = false; return }
    clearTimeout(timerSalvar.current)
    timerSalvar.current = setTimeout(() => {
      chamar('salvar', { respostas: { pago, pago_em: pagoEm, janela, observacao, equipe, servicos } })
        .then(() => piscar('Guardado.'))
        .catch(() => piscar('Não deu para guardar agora.'))
    }, 900)
    return () => clearTimeout(timerSalvar.current)
  }, [pago, pagoEm, janela, observacao, equipe, servicos, carregando, travado, chamar, piscar])

  // ── derivados ──
  const preenchidos = useMemo(() => equipe.filter((p) => (p.nome ?? '').trim()).length, [equipe])
  const janelaEscolhida = useMemo(
    () => (cfg?.janelas ?? []).find((j) => j.id === janela) ?? null,
    [cfg, janela],
  )
  const anexosDe = (cat) => anexos.filter((a) => (a.categoria ?? 'equipe') === cat)
  const equipeOk = preenchidos > 0 || anexosDe('equipe').length > 0
  const servicosListados = servicos.filter((s) => (s.nome ?? '').trim()).length
  const portfolioOk = servicosListados > 0 || anexosDe('portfolio').length > 0

  // Passos visíveis, na ordem fixa. Kickoff sem janela não é passo.
  const passos = useMemo(() => {
    const pedidas = Array.isArray(cfg?.etapas) && cfg.etapas.length ? cfg.etapas : ETAPAS_PADRAO
    return ORDEM_DAS_ETAPAS.filter((e) =>
      pedidas.includes(e) && (e !== 'kickoff' || (cfg?.janelas ?? []).length > 0))
  }, [cfg])
  const tem = (e) => passos.includes(e)
  const numero = (e) => String(passos.indexOf(e) + 1)

  // ── ações ──
  function mudarPessoa(i, campo, valor) {
    setEquipe((antes) => antes.map((p, idx) => (idx === i ? { ...p, [campo]: valor } : p)))
  }

  function mudarServico(i, campo, valor) {
    setServicos((antes) => antes.map((s, idx) => (idx === i ? { ...s, [campo]: valor } : s)))
  }

  // O pagamento tem ação própria no servidor, e não entra no rascunho com
  // atraso: é ele que dispara a promoção do deal, então precisa gravar no
  // instante do clique — e continua valendo depois do envio, porque o
  // financeiro do cliente costuma liberar o dinheiro depois do formulário.
  async function marcarPagamento(marcado) {
    setPago(marcado)
    setPagoEm(marcado ? new Date().toISOString() : null)
    try {
      const d = await chamar('pagamento', { pago: marcado, pago_em: marcado ? new Date().toISOString() : null })
      if (d?.dados) aplicar(d.dados)
      piscar(marcado ? 'Pagamento registrado.' : 'Marcação removida.')
    } catch {
      piscar('Não deu para registrar agora.')
    }
  }

  async function copiarChave() {
    const chave = cfg?.pix_chave ?? ''
    try {
      await navigator.clipboard.writeText(chave)
      piscar('Chave copiada.')
    } catch {
      piscar('Copie a chave da tela.')
    }
  }

  async function subirArquivos(lista, categoria) {
    const arquivos = Array.from(lista ?? [])
    if (!arquivos.length) return
    setSubindo(categoria)
    for (const arquivo of arquivos) {
      try {
        if (arquivo.size > TAMANHO_MAX) { piscar(`${arquivo.name} passa de 25 MB.`); continue }
        const pre = await chamar('anexo_url', {
          nome: arquivo.name, mime: arquivo.type, tamanho: arquivo.size,
        })
        const { error } = await supabase.storage
          .from('onboarding-anexos')
          .uploadToSignedUrl(pre.path, pre.token, arquivo)
        if (error) throw error
        const reg = await chamar('anexo_registrar', {
          path: pre.path, nome: arquivo.name, mime: arquivo.type, tamanho: arquivo.size, categoria,
        })
        setAnexos((antes) => [...antes, reg.anexo])
        piscar('Arquivo anexado.')
      } catch (e) {
        const motivo = String(e?.message ?? e)
        piscar(
          motivo === 'tipo_nao_aceito' ? 'Esse formato não é aceito.'
          : motivo === 'tamanho_invalido' ? 'Arquivo grande demais.'
          : `Falha ao anexar ${arquivo.name}.`,
        )
      }
    }
    setSubindo(null)
  }

  async function removerAnexo(id) {
    try {
      await chamar('anexo_remover', { id })
      setAnexos((antes) => antes.filter((a) => a.id !== id))
    } catch { piscar('Não deu para remover.') }
  }

  async function enviar() {
    setEnviando(true)
    try {
      clearTimeout(timerSalvar.current)
      const d = await chamar('enviar', {
        respostas: { pago, pago_em: pagoEm, janela, observacao, equipe, servicos },
      })
      aplicar(d.dados)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (e) {
      piscar(String(e?.message ?? e) === 'ja_enviado' ? 'Este link já foi enviado.' : 'Falha ao enviar.')
    } finally {
      setEnviando(false)
    }
  }

  // ── estados de borda ──
  if (carregando) {
    return (
      <div className="min-h-screen grid place-items-center px-5">
        <p className="text-gray text-sm">Abrindo…</p>
      </div>
    )
  }

  if (erro) {
    const texto =
      erro === 'link_invalido' ? 'Este link não existe ou já foi substituído.'
      : erro === 'link_expirado' ? 'Este link venceu.'
      : erro === 'link_cancelado' ? 'Este link foi cancelado.'
      : 'Não foi possível abrir esta página.'
    return (
      <div className="min-h-screen grid place-items-center px-5">
        <div className="card p-8 max-w-md text-center">
          <h1 className="font-display text-xl font-bold text-white mb-2">Link indisponível</h1>
          <p className="text-gray text-sm">{texto} Peça um link novo a quem te enviou.</p>
        </div>
      </div>
    )
  }

  const marca = cfg.marca_nome ?? 'a equipe'

  const faltando = [
    tem('pagamento') && !pago ? 'o pagamento' : null,
    tem('equipe') && !equipeOk ? 'a equipe' : null,
    tem('portfolio') && !portfolioOk ? 'os serviços' : null,
    tem('kickoff') && !janela ? 'a janela do kickoff' : null,
  ].filter(Boolean)

  return (
    <div className="min-h-screen px-5 py-10 sm:py-16">
      <div className="mx-auto w-full max-w-3xl flex flex-col gap-5">

        {/* ── cabeçalho ── */}
        <header>
          {cfg.marca_logo && (
            <img src={cfg.marca_logo} alt={marca} className="h-7 w-auto mb-6 self-start" />
          )}
          <span className="badge bg-blue/10 text-blue mb-4">{cfg.cliente}</span>
          <h1 className="font-display text-3xl sm:text-[42px] leading-[1.06] font-extrabold text-white text-balance">
            {cfg.titulo ?? 'Vamos começar'}
          </h1>
          {cfg.intro && (
            <p className="mt-4 text-gray text-[15px] leading-relaxed max-w-[60ch]">{cfg.intro}</p>
          )}
          <div className="flex flex-wrap gap-2 mt-6">
            {tem('pagamento') && <Chip ok={pago}>Pagamento</Chip>}
            {tem('equipe') && (
              <Chip ok={equipeOk}>
                Equipe{preenchidos ? `: ${preenchidos}` : anexosDe('equipe').length ? ': anexo' : ''}
              </Chip>
            )}
            {tem('portfolio') && (
              <Chip ok={portfolioOk}>
                Serviços{servicosListados ? `: ${servicosListados}` : anexosDe('portfolio').length ? ': anexo' : ''}
              </Chip>
            )}
            {tem('kickoff') && <Chip ok={!!janela}>Kickoff</Chip>}
          </div>
        </header>

        {/* ── recibo, quando já foi enviado ── */}
        {travado && (
          <div className="card glass-verde p-6 sm:p-7">
            <div className="flex items-start gap-3">
              <div className="icon-solido solido-verde w-9 h-9" aria-hidden="true">
                <IconCheck width={18} height={18} />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-white">Recebemos, obrigado</h2>
                <p className="text-gray text-sm mt-1">
                  Enviado {quando(cfg.enviado_em) ? `em ${quando(cfg.enviado_em)}` : 'agora'}.
                  {tem('kickoff') && (janelaEscolhida
                    ? ` O kickoff fica em ${janelaEscolhida.dia} · ${janelaEscolhida.periodo}, e ${marca} confirma o horário exato.`
                    : ` ${marca} entra em contato para marcar o kickoff.`)}
                  {tem('pagamento') && !pago && ' Falta só marcar o pagamento aqui em cima, quando ele sair.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ── pagamento ── */}
        {tem('pagamento') && (
        <Passo numero={numero('pagamento')} rotulo="Primeira parcela" titulo="Pagamento" feito={pago}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-input p-5" style={{ background: '#F4F6FA', border: '1px solid #E3E9F3' }}>
              <p className="font-display text-[34px] leading-none font-extrabold text-white tabular-nums">
                {dinheiro(cfg.valor_parcela)}
              </p>
              <p className="text-gray text-xs mt-2">
                Parcela 1 de {cfg.parcelas_total ?? 1}
              </p>
              <dl className="mt-4 text-[13px]">
                {[
                  [`Meses 1 a ${cfg.parcelas_total ?? 1}`, `${dinheiro(cfg.valor_parcela)}/mês`],
                  ['Total do período', dinheiro(Number(cfg.valor_parcela ?? 0) * Number(cfg.parcelas_total ?? 1))],
                  ...(cfg.valor_recorrente
                    ? [[`Mês ${(cfg.parcelas_total ?? 0) + 1} em diante`, `${dinheiro(cfg.valor_recorrente)}/mês`]]
                    : []),
                  ['Fidelidade', 'Nenhuma'],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 py-2 border-t border-border">
                    <dt className="text-gray">{k}</dt>
                    <dd className="font-semibold text-white tabular-nums text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-input p-5" style={{ background: '#FFFFFF', border: '1px solid #E3E9F3' }}>
              {/* Quando há checkout do banco, ele lidera: cartão, PIX e boleto
                  saem de lá. A chave solta fica para quem paga da conta PJ. */}
              {cfg.checkout_url ? (
                <>
                  <p className="label-uppercase">Pagamento</p>
                  <a
                    href={cfg.checkout_url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="btn-primary w-full mt-2.5 py-3"
                  >
                    Pagar {dinheiro(cfg.valor_parcela)}
                  </a>
                  {cfg.pix_chave && (
                    <div className="mt-5 pt-4 border-t border-border">
                      <p className="label-uppercase">Ou por PIX</p>
                      <p className="font-display text-base font-bold text-white break-all mt-1 tabular-nums">
                        {cfg.pix_chave}
                      </p>
                      {cfg.pix_favorecido && (
                        <p className="text-gray text-[13px] mt-1">Favorecido: {cfg.pix_favorecido}</p>
                      )}
                      <button type="button" className="btn-secondary mt-3" onClick={copiarChave}>
                        <IconCopiar width={16} height={16} /> Copiar a chave
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <p className="label-uppercase">Chave PIX</p>
                  <p className="font-display text-lg sm:text-xl font-extrabold text-white break-all mt-1.5 tabular-nums">
                    {cfg.pix_chave ?? '—'}
                  </p>
                  {cfg.pix_favorecido && (
                    <p className="text-gray text-[13px] mt-2">Favorecido: {cfg.pix_favorecido}</p>
                  )}
                  <button type="button" className="btn-secondary mt-4" onClick={copiarChave}>
                    <IconCopiar width={16} height={16} /> Copiar a chave
                  </button>
                </>
              )}

              <label
                htmlFor="pago"
                className={`flex items-start gap-3 mt-5 p-3.5 rounded-input cursor-pointer transition-colors ${
                  travado ? 'cursor-default' : ''
                }`}
                style={{ border: '1px solid #E3E9F3', background: pago ? 'rgba(15,169,104,.06)' : '#FBFCFE' }}
              >
                <input
                  id="pago"
                  type="checkbox"
                  className="mt-0.5 w-4 h-4 accent-green"
                  checked={pago}
                  onChange={(e) => marcarPagamento(e.target.checked)}
                />
                <span className="text-[13px] leading-snug">
                  <span className="block font-semibold text-white">Pagamento enviado</span>
                  <span className="text-gray">
                    {pago && quando(pagoEm)
                      ? `Marcado em ${quando(pagoEm)}. Obrigado.`
                      : 'Marque assim que o pagamento sair. Pode ser depois de enviar o resto.'}
                  </span>
                </span>
              </label>
            </div>
          </div>
        </Passo>
        )}

        {/* ── equipe ── */}
        {tem('equipe') && (
        <Passo numero={numero('equipe')} rotulo="Organograma e horários" titulo="Quem faz o quê, e quando" feito={equipeOk}>
          <p className="text-gray text-[15px] leading-relaxed max-w-[62ch]">
            O diagnóstico é feito por observação e entrevista. Para isso precisamos saber de antemão quem é quem
            e em que horário cada um está na operação, para não interromper ninguém no pico do dia.
          </p>

          {/* anexo — para quem já tem o organograma pronto */}
          <CaixaDeAnexos
            titulo="Já tem organograma pronto?"
            descricao="Anexe o arquivo. PDF, imagem, Word, planilha ou slide, até 25 MB."
            anexos={anexosDe('equipe')}
            travado={travado}
            subindo={subindo === 'equipe'}
            onEscolher={(lista) => subirArquivos(lista, 'equipe')}
            onRemover={removerAnexo}
          />

          <p className="text-gray text-[13px] mt-5 pl-3.5 border-l-2 border-blue max-w-[62ch]">
            No formulário, <strong className="text-white font-semibold">“Reporta a”</strong> é o campo que desenha
            o organograma: basta o nome do gestor direto.
          </p>

          <div className="flex flex-col gap-3 mt-4">
            {equipe.map((p, i) => (
              <div
                key={i}
                className="relative rounded-input p-4 pt-9"
                style={{ background: '#FFFFFF', border: '1px solid #E3E9F3' }}
              >
                {!travado && equipe.length > 1 && (
                  <button
                    type="button"
                    className="absolute top-2.5 right-3 text-[12px] font-semibold text-gray hover:text-red transition-colors"
                    onClick={() => setEquipe((a) => a.filter((_, idx) => idx !== i))}
                  >
                    Remover
                  </button>
                )}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {QUEM.map(([k, rot, ph]) => (
                    <Campo
                      key={k} id={`p${i}-${k}`} rotulo={rot} placeholder={ph}
                      valor={p[k]} disabled={travado}
                      onChange={(v) => mudarPessoa(i, k, v)}
                    />
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mt-3 pt-3.5 border-t border-border">
                  {QUANDO.map(([k, rot, ph]) => (
                    <Campo
                      key={k} id={`p${i}-${k}`} rotulo={rot} placeholder={ph}
                      valor={p[k]} disabled={travado}
                      onChange={(v) => mudarPessoa(i, k, v)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {!travado && (
            <div className="flex flex-wrap items-center gap-4 mt-4">
              <button
                type="button"
                className="btn-primary"
                onClick={() => setEquipe((a) => [...a, pessoaVazia()])}
              >
                <IconMais width={16} height={16} /> Adicionar pessoa
              </button>
              <span className={`text-[12px] ${aviso ? 'text-green' : 'text-gray'}`}>
                {aviso || 'O que você digita é guardado sozinho.'}
              </span>
            </div>
          )}
        </Passo>
        )}

        {/* ── portfólio ── */}
        {tem('portfolio') && (
        <Passo
          numero={numero('portfolio')}
          rotulo="Portfólio de serviços"
          titulo="O que vocês entregam aos seus clientes"
          feito={portfolioOk}
        >
          <p className="text-gray text-[15px] leading-relaxed max-w-[62ch]">
            Cada serviço que vocês vendem é um processo que alguém da equipe executa todo mês. É dessa lista
            que sai o que o diagnóstico vai observar, e em que ordem.
          </p>

          <CaixaDeAnexos
            titulo="Já tem isso num material?"
            descricao="Tabela de serviços, proposta comercial padrão, contrato ou apresentação. Anexe o arquivo."
            anexos={anexosDe('portfolio')}
            travado={travado}
            subindo={subindo === 'portfolio'}
            onEscolher={(lista) => subirArquivos(lista, 'portfolio')}
            onRemover={removerAnexo}
          />

          <p className="text-gray text-[13px] mt-5 pl-3.5 border-l-2 border-blue max-w-[62ch]">
            Não precisa ser completo. Os serviços que mais ocupam a equipe já bastam para começar, e{' '}
            <strong className="text-white font-semibold">“O que vocês precisam do cliente”</strong> é o campo
            que mais ajuda.
          </p>

          <div className="flex flex-col gap-3 mt-4">
            {servicos.map((sv, i) => (
              <div
                key={i}
                className="relative rounded-input p-4 pt-9"
                style={{ background: '#FFFFFF', border: '1px solid #E3E9F3' }}
              >
                {!travado && servicos.length > 1 && (
                  <button
                    type="button"
                    className="absolute top-2.5 right-3 text-[12px] font-semibold text-gray hover:text-red transition-colors"
                    onClick={() => setServicos((a) => a.filter((_, idx) => idx !== i))}
                  >
                    Remover
                  </button>
                )}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {SERVICO.slice(0, 3).map(([k, rot, ph]) => (
                    <Campo
                      key={k} id={`s${i}-${k}`} rotulo={rot} placeholder={ph}
                      valor={sv[k]} disabled={travado}
                      onChange={(v) => mudarServico(i, k, v)}
                    />
                  ))}
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 mt-3 pt-3.5 border-t border-border">
                  {SERVICO.slice(3).map(([k, rot, ph]) => (
                    <Campo
                      key={k} id={`s${i}-${k}`} rotulo={rot} placeholder={ph}
                      valor={sv[k]} disabled={travado}
                      onChange={(v) => mudarServico(i, k, v)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>

          {!travado && (
            <div className="flex flex-wrap items-center gap-4 mt-4">
              <button
                type="button"
                className="btn-primary"
                onClick={() => setServicos((a) => [...a, servicoVazio()])}
              >
                <IconMais width={16} height={16} /> Adicionar serviço
              </button>
              <span className={`text-[12px] ${aviso ? 'text-green' : 'text-gray'}`}>
                {aviso || 'O que você digita é guardado sozinho.'}
              </span>
            </div>
          )}
        </Passo>
        )}

        {/* ── kickoff ── */}
        {tem('kickoff') && (
          <Passo numero={numero('kickoff')} rotulo="Primeira reunião" titulo="A reunião de kickoff" feito={!!janela}>
            <p className="text-gray text-[15px] leading-relaxed max-w-[62ch]">
              Escolha a janela que serve melhor. {marca} confirma o horário exato e manda o convite.
            </p>

            <div className="grid gap-2.5 mt-5 sm:grid-cols-2 lg:grid-cols-3">
              {cfg.janelas.map((j) => {
                const ativa = janela === j.id
                return (
                  <label
                    key={j.id}
                    htmlFor={`j-${j.id}`}
                    className="flex items-center gap-3 rounded-input px-4 py-3 cursor-pointer transition-colors"
                    style={{
                      background: ativa ? 'rgba(34,34,255,.05)' : '#FFFFFF',
                      border: `1px solid ${ativa ? '#2222FF' : '#E3E9F3'}`,
                    }}
                  >
                    <input
                      id={`j-${j.id}`}
                      type="radio"
                      name="janela"
                      className="w-4 h-4 accent-blue"
                      checked={ativa}
                      disabled={travado}
                      onChange={() => setJanela(j.id)}
                    />
                    <span className="min-w-0">
                      <span className="block text-[14px] font-semibold text-white truncate">{j.dia}</span>
                      <span className="block text-[12px] text-gray">{j.periodo}</span>
                    </span>
                  </label>
                )
              })}
            </div>

            {(cfg.pauta ?? []).length > 0 && (
              <>
                <p className="label-uppercase mt-7 mb-1">O que essa reunião decide</p>
                <ul className="flex flex-col">
                  {cfg.pauta.map((item, i) => (
                    <li key={i} className="flex gap-3 py-2.5 border-t border-border text-[14px]">
                      <span className="text-blue font-semibold text-[12px] pt-0.5 tabular-nums shrink-0">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span className="text-gray">{item}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Passo>
        )}

        {/* ── envio ── */}
        {!travado && (
          <section className="card glass-azul p-6 sm:p-8">
            <h2 className="font-display text-xl font-bold text-white">Enviar para {marca}</h2>
            <p className="text-gray text-sm mt-1.5 max-w-[60ch]">
              Ao enviar, {marca} recebe tudo o que você preencheu.
              Depois disso a página fica só para consulta.
            </p>

            <label className="flex flex-col gap-1.5 mt-5" htmlFor="observacao">
              <span className="label-uppercase">Quer acrescentar alguma coisa? (opcional)</span>
              <textarea
                id="observacao"
                rows={3}
                className="input resize-y"
                placeholder="Qualquer detalhe que ajude a começar."
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
              />
            </label>

            <div className="flex flex-wrap items-center gap-4 mt-5">
              <button type="button" className="btn-primary px-6 py-3" disabled={enviando} onClick={enviar}>
                {enviando ? 'Enviando…' : tem('pagamento') ? 'Enviar e começar' : 'Enviar'}
              </button>
              <span className="text-[13px] text-gray">
                {faltando.length
                  ? `Falta ${faltando.join(', ')}. Dá para enviar assim mesmo.`
                  : 'Tudo preenchido.'}
              </span>
            </div>
          </section>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-3 pt-5 mt-1 border-t border-border text-[12px] text-gray">
          <span>{marca}</span>
          <span className="inline-flex items-center gap-1.5">
            Feito no
            <img src="/celeridade-logo.png" alt="" className="h-3.5 w-auto opacity-70" />
          </span>
        </footer>
      </div>
    </div>
  )
}
