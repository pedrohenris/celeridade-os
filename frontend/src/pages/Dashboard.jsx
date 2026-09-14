/**
 * Dashboard — o Painel Geral, agora para trabalhar em cima dele.
 *
 * O dashboard antigo quase nunca era aberto, enquanto o modo TV era olhado o
 * tempo todo. A diferença nunca foi o dado: era a densidade. A TV responde
 * "como estamos" num relance; o antigo pedia leitura.
 *
 * Então este é o mesmo painel, com três mudanças que vêm de ele ser usado de
 * perto e não visto de longe:
 *   · tudo é clicável e leva ao lugar onde se resolve;
 *   · sem holofote girando — animação chama atenção de longe e atrapalha perto;
 *   · o trilho de atalhos (páginas fixadas e mini calendário) continua, porque
 *     é a única parte do antigo que ele usava.
 *
 * Os números vêm de lib/painelOperacao.js, o mesmo módulo da TV. Duas telas
 * com a mesma pergunta não podem ter duas respostas.
 */
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'
import { carregarPainel, hojeISO, somaDias } from '../lib/painelOperacao.js'
import { patchDeStatus } from '../lib/statusTarefa.js'
import TarefaModal from '../components/TarefaModal.jsx'

const CORES = {
  tinta: '#14161A', tinta2: '#6B7280', tinta3: '#9CA3AF',
  sage: '#A9D6C8', sageEsc: '#2E6B5C', creme: '#F3E7CC', alerta: '#E4573D',
}
const DIAS_SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb']
const brl = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })

const iniciais = (nome) => (nome ?? '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase()
function corDeNome(nome) {
  const cores = ['#2222FF', '#7C3CFF', '#0FA968', '#E0A100', '#E9385C', '#14B8A6']
  let h = 0
  for (const c of (nome ?? '')) h = (h * 31 + c.charCodeAt(0)) % 997
  return cores[h % cores.length]
}

function Rosto({ pessoa, tam = 30 }) {
  if (pessoa?.avatar_url) {
    return <img src={pessoa.avatar_url} alt={pessoa.nome} title={pessoa.nome}
                style={{ width: tam, height: tam, borderRadius: '50%', objectFit: 'cover',
                         boxShadow: '0 0 0 2px #FFFFFF' }} />
  }
  return (
    <span title={pessoa?.nome} style={{
      width: tam, height: tam, borderRadius: '50%', display: 'inline-flex',
      alignItems: 'center', justifyContent: 'center', fontSize: tam * 0.36, fontWeight: 700,
      color: '#fff', background: corDeNome(pessoa?.nome), boxShadow: '0 0 0 2px #FFFFFF',
    }}>{iniciais(pessoa?.nome)}</span>
  )
}

const Pilha = ({ pessoas = [], tam = 28, max = 3 }) => (
  <span style={{ display: 'inline-flex' }}>
    {pessoas.slice(0, max).map((p, i) => (
      <span key={p.id} style={{ marginLeft: i ? -8 : 0 }}><Rosto pessoa={p} tam={tam} /></span>
    ))}
  </span>
)

const Rotulo = ({ children, tom }) => (
  <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: '.11em',
                 textTransform: 'uppercase', color: tom ?? CORES.tinta3 }}>{children}</span>
)

/** Cartão clicável. O `onClick` é o que separa este painel do da TV. */
function Cartao({ children, onClick, titulo, estilo = {} }) {
  const base = {
    background: '#FFFFFF', borderRadius: 20, padding: 20, border: '1px solid #E9EAE6',
    boxShadow: '0 1px 2px rgba(20,22,26,.04)', minWidth: 0, ...estilo,
  }
  if (!onClick) return <div style={base}>{children}</div>
  return (
    <button onClick={onClick} title={titulo} style={{
      ...base, textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit',
      transition: 'transform .14s ease, box-shadow .14s ease',
    }}
      onMouseEnter={(e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = '0 10px 26px rgba(20,22,26,.10)' }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = '0 1px 2px rgba(20,22,26,.04)' }}>
      {children}
    </button>
  )
}

function BlocoNumero({ rotulo, valor, pessoas, rodape, cor, onClick, titulo }) {
  return (
    <Cartao onClick={onClick} titulo={titulo}
            estilo={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 14, minHeight: 128 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <Rotulo>{rotulo}</Rotulo>
        <Pilha pessoas={pessoas ?? []} max={3} />
      </div>
      <div>
        <div style={{ fontSize: 38, fontWeight: 800, letterSpacing: '-.035em', lineHeight: 1, color: cor ?? CORES.tinta }}>
          {valor ?? '—'}
        </div>
        <div style={{ fontSize: 12, color: CORES.tinta2, marginTop: 6, overflow: 'hidden',
                      textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rodape ?? ''}</div>
      </div>
    </Cartao>
  )
}

export default function Dashboard() {
  const { profile, user } = useAuth()
  const navegar = useNavigate()
  const [d, setD] = useState(null)
  const [erro, setErro] = useState('')
  const [fixadas, setFixadas] = useState([])
  const [mesRef, setMesRef] = useState(() => new Date())
  const [tarefaAberta, setTarefaAberta] = useState(null)

  const hoje = hojeISO()

  useEffect(() => { recarregar() }, [])
  useEffect(() => {
    setFixadas(Array.isArray(profile?.paginas_fixadas) ? profile.paginas_fixadas : [])
  }, [profile?.paginas_fixadas])

  async function recarregar() {
    try { setD(await carregarPainel()); setErro('') }
    catch (e) { setErro(e.message ?? 'Falha ao carregar') }
  }

  async function concluir(t, ev) {
    ev.stopPropagation()
    await supabase.from('tasks').update(patchDeStatus('concluido', t.status)).eq('id', t.id)
    recarregar()
  }

  async function desafixar(path) {
    const novas = fixadas.filter((f) => f.path !== path)
    setFixadas(novas)
    await supabase.from('profiles').update({ paginas_fixadas: novas }).eq('id', user.id)
  }

  const diasComTarefa = useMemo(() => {
    const s = new Set()
    for (const t of d?.compromissos ?? []) if (t.data_vencimento) s.add(t.data_vencimento)
    for (const t of d?.atrasadas ?? []) if (t.data_vencimento) s.add(t.data_vencimento)
    return s
  }, [d])

  const doDia = (d?.compromissos ?? []).filter((t) => t.data_vencimento === hoje)
  const primeiroNome = (profile?.nome ?? '').split(' ')[0]

  if (erro) {
    return (
      <div className="card p-8 text-center">
        <p className="text-red font-semibold mb-2">Não consegui carregar o painel.</p>
        <p className="text-sm text-gray mb-4">{erro}</p>
        <button className="btn-secondary" onClick={recarregar}>tentar de novo</button>
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 268px', gap: 18, alignItems: 'start' }}
         className="dash-grade">
      <div style={{ minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
          <h1 className="font-display font-bold" style={{ fontSize: 26, letterSpacing: '-.03em' }}>
            Olá, {primeiroNome || 'você'}
          </h1>
          <button onClick={recarregar} className="text-[12.5px] text-gray hover:text-text-primary">atualizar</button>
        </div>

        {/* Três números do topo. Mesmos da TV, agora levando a algum lugar. */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(184px,1fr))', gap: 14, marginBottom: 14 }}>
          <BlocoNumero rotulo="Projetos ativos" valor={d?.projetos.length} pessoas={d?.projetosDonos}
                       rodape={(d?.projetos ?? []).slice(0, 2).map((p) => p.nome).join(' · ') || '—'}
                       onClick={() => navegar('/projetos')} titulo="Ver projetos" />
          <BlocoNumero rotulo="Tarefas em atraso" valor={d?.atrasadas.length} pessoas={d?.atrasadasDonos}
                       cor={d?.atrasadas.length ? CORES.alerta : undefined}
                       rodape={d?.atrasadasDonos?.[0] ? `${d.atrasadasDonos[0].nome.split(' ')[0]} concentra a maior parte` : 'nada atrasado'}
                       onClick={() => navegar('/tarefas')} titulo="Ver tarefas" />
          <BlocoNumero rotulo="Deals em aberto" valor={d?.deals.length} pessoas={d?.dealsDonos}
                       rodape={d ? `${brl(d.dealsValor)} em jogo` : '—'}
                       onClick={() => navegar('/crm')} titulo="Ver CRM" />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.05fr) minmax(0,1fr)', gap: 14 }}
             className="dash-duas">
          {/* Caixa */}
          <Cartao onClick={() => navegar('/financeiro')} titulo="Abrir o Financeiro"
                  estilo={{ background: `linear-gradient(158deg, ${CORES.sage} 0%, #CDE7DF 55%, #E8F2EE 100%)`,
                            border: 'none', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Rotulo tom={CORES.sageEsc}>Caixa da empresa</Rotulo>
              <Pilha pessoas={d?.caixaDonos ?? []} max={3} />
            </div>
            <div>
              <div style={{ fontSize: 42, fontWeight: 800, letterSpacing: '-.035em', lineHeight: 1,
                            color: (d?.caixa ?? 0) < 0 ? CORES.alerta : '#173D33' }}>
                {d ? brl(d.caixa) : '—'}
              </div>
              <div style={{ fontSize: 12.5, color: CORES.sageEsc, marginTop: 7, opacity: .85 }}>
                Entradas recebidas menos saídas, acumulado
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              {[{ r: 'Recebido no mês', v: d?.entradasMes, c: '#1B6B4F' },
                { r: 'A receber', v: d?.previstoMes, c: '#8A6D3B' }].map((x) => (
                <div key={x.r} style={{ flex: 1, background: 'rgba(255,255,255,.62)', borderRadius: 14, padding: '10px 12px' }}>
                  <Rotulo tom={CORES.sageEsc}>{x.r}</Rotulo>
                  <div style={{ fontSize: 18, fontWeight: 750, marginTop: 3, color: x.c, letterSpacing: '-.02em' }}>
                    {d ? brl(x.v) : '—'}
                  </div>
                </div>
              ))}
            </div>
          </Cartao>

          {/* Leads quentes */}
          <Cartao onClick={() => navegar('/crm')} titulo="Abrir o CRM"
                  estilo={{ background: CORES.creme, border: 'none', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <Rotulo tom="#8A6D3B">Leads quentes</Rotulo>
              <Pilha pessoas={d?.quentesDonos ?? []} max={3} />
            </div>
            <div style={{ fontSize: 42, fontWeight: 800, letterSpacing: '-.035em', lineHeight: 1, color: '#6B5220' }}>
              {d?.quentes.length ?? '—'}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {(d?.quentes ?? []).slice(0, 4).map((l) => (
                <div key={l.id} style={{ fontSize: 13, color: '#6B5220', overflow: 'hidden',
                                         textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {l.empresa || l.nome}
                </div>
              ))}
              {d && d.quentes.length === 0 && (
                <div style={{ fontSize: 13, color: '#8A6D3B' }}>Nenhum lead quente. É aqui que a próxima venda nasce.</div>
              )}
            </div>
          </Cartao>
        </div>

        {/* Compromissos da semana — o bloco mais usado, e agora clicável */}
        <div style={{ marginTop: 14 }}>
          <Cartao estilo={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
                <span className="font-display font-bold" style={{ fontSize: 19, letterSpacing: '-.025em' }}>
                  Compromissos da semana
                </span>
                <span style={{ fontSize: 12.5, color: CORES.tinta3 }}>
                  {d ? `${d.compromissos.length} até ${new Date(somaDias(hoje, 7) + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}` : ''}
                </span>
              </div>
              <Pilha pessoas={d?.compromissosDonos ?? []} max={4} />
            </div>

            {d && d.atrasadas.length > 0 && (
              <button onClick={() => navegar('/tarefas')}
                      style={{ background: '#FDECE8', border: 'none', borderRadius: 12, padding: '10px 13px',
                               textAlign: 'left', cursor: 'pointer', font: 'inherit' }}>
                <span style={{ fontSize: 13, color: CORES.alerta, fontWeight: 600 }}>
                  {d.atrasadas.length} {d.atrasadas.length === 1 ? 'tarefa atrasada' : 'tarefas atrasadas'}
                </span>
                <span style={{ fontSize: 13, color: '#9A5B4C' }}>
                  {' '}· {d.atrasadas.slice(0, 2).map((t) => t.titulo).join(' · ')}
                </span>
              </button>
            )}

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {(d?.compromissos ?? []).slice(0, 9).map((t) => {
                const dt = new Date(t.data_vencimento + 'T12:00:00')
                const eHoje = t.data_vencimento === hoje
                return (
                  <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 12,
                                           padding: '9px 0', borderTop: '1px solid #F1F1EE' }}>
                    <button onClick={(e) => concluir(t, e)} title="Concluir"
                            style={{ width: 20, height: 20, borderRadius: '50%', flexShrink: 0,
                                     border: '1.6px solid #C9CBC6', background: 'transparent', cursor: 'pointer' }}
                            onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#0FA968'; e.currentTarget.style.background = '#0FA96822' }}
                            onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#C9CBC6'; e.currentTarget.style.background = 'transparent' }} />
                    <div style={{ width: 44, flexShrink: 0, textAlign: 'center' }}>
                      <div style={{ fontSize: 9.5, textTransform: 'uppercase', letterSpacing: '.08em',
                                    color: eHoje ? '#2222FF' : CORES.tinta3, fontWeight: 700 }}>
                        {DIAS_SEMANA[dt.getDay()]}
                      </div>
                      <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: '-.03em',
                                    color: eHoje ? '#2222FF' : CORES.tinta }}>{dt.getDate()}</div>
                    </div>
                    <button onClick={() => setTarefaAberta(t)}
                            style={{ flex: 1, minWidth: 0, textAlign: 'left', background: 'none',
                                     border: 'none', cursor: 'pointer', font: 'inherit', padding: 0 }}>
                      <div style={{ fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.titulo}
                      </div>
                      {t.hora_vencimento && (
                        <div style={{ fontSize: 11.5, color: CORES.tinta3 }}>{String(t.hora_vencimento).slice(0, 5)}</div>
                      )}
                    </button>
                    {d.perfilPor?.get(t.responsavel) && <Rosto pessoa={d.perfilPor.get(t.responsavel)} tam={26} />}
                  </div>
                )
              })}
              {d && d.compromissos.length === 0 && (
                <div style={{ fontSize: 13.5, color: CORES.tinta2, padding: '14px 0' }}>
                  Semana sem compromisso registrado.
                </div>
              )}
            </div>
          </Cartao>
        </div>
      </div>

      {/* Trilho — a parte do dashboard antigo que ele realmente usava */}
      <aside style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }} className="dash-trilho">
        <Cartao estilo={{ padding: 16 }}>
          <Rotulo>Hoje</Rotulo>
          <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: '-.035em', marginTop: 6,
                        color: doDia.length ? CORES.tinta : CORES.tinta3 }}>
            {doDia.length}
          </div>
          <div style={{ fontSize: 12, color: CORES.tinta2, marginTop: 2 }}>
            {doDia.length === 1 ? 'tarefa para hoje' : 'tarefas para hoje'}
          </div>
        </Cartao>

        <MiniCalendario mesRef={mesRef} setMesRef={setMesRef} hoje={hoje} diasComTarefa={diasComTarefa} />

        {fixadas.length > 0 && (
          <Cartao estilo={{ padding: 16 }}>
            <Rotulo>Fixadas</Rotulo>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 8 }}>
              {fixadas.map((f) => (
                <div key={f.path} style={{ display: 'flex', alignItems: 'center', gap: 6 }} className="group">
                  <button onClick={() => navegar(f.path)}
                          style={{ flex: 1, textAlign: 'left', background: 'none', border: 'none',
                                   cursor: 'pointer', font: 'inherit', fontSize: 13, padding: '5px 0',
                                   overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {f.label ?? f.path}
                  </button>
                  <button onClick={() => desafixar(f.path)} aria-label="desafixar"
                          className="opacity-0 group-hover:opacity-100"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: CORES.tinta3, fontSize: 15 }}>×</button>
                </div>
              ))}
            </div>
          </Cartao>
        )}

        <Cartao onClick={() => navegar('/metas-tv')} titulo="Abrir em tela cheia"
                estilo={{ padding: 16, background: '#14161A', border: 'none' }}>
          <Rotulo tom="rgba(255,255,255,.55)">Modo TV</Rotulo>
          <div style={{ fontSize: 13.5, color: '#fff', marginTop: 6, lineHeight: 1.4 }}>
            O mesmo painel em tela cheia, para deixar rodando.
          </div>
        </Cartao>
      </aside>

      {tarefaAberta && (
        <TarefaModal
          open
          tarefa={tarefaAberta}
          profiles={d?.perfis ?? []}
          onClose={() => setTarefaAberta(null)}
          onSaved={() => { setTarefaAberta(null); recarregar() }}
        />
      )}
    </div>
  )
}

/** Mini calendário do trilho: marca os dias que têm tarefa e leva ao dia. */
function MiniCalendario({ mesRef, setMesRef, hoje, diasComTarefa }) {
  const navegar = useNavigate()
  const ano = mesRef.getFullYear(), mes = mesRef.getMonth()
  const primeiro = new Date(ano, mes, 1)
  const dias = new Date(ano, mes + 1, 0).getDate()
  const deslocamento = primeiro.getDay()
  const iso = (dia) => `${ano}-${String(mes + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`

  return (
    <Cartao estilo={{ padding: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <button onClick={() => setMesRef(new Date(ano, mes - 1, 1))} aria-label="mês anterior"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: CORES.tinta3, padding: 2 }}>‹</button>
        <span style={{ fontSize: 12.5, fontWeight: 600 }}>
          {primeiro.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
        </span>
        <button onClick={() => setMesRef(new Date(ano, mes + 1, 1))} aria-label="próximo mês"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: CORES.tinta3, padding: 2 }}>›</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 2 }}>
        {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((l, i) => (
          <div key={i} style={{ fontSize: 9.5, textAlign: 'center', color: CORES.tinta3, fontWeight: 700 }}>{l}</div>
        ))}
        {Array.from({ length: deslocamento }).map((_, i) => <div key={`v${i}`} />)}
        {Array.from({ length: dias }, (_, i) => i + 1).map((dia) => {
          const s = iso(dia)
          const eHoje = s === hoje
          const tem = diasComTarefa.has(s)
          return (
            <button key={dia} onClick={() => navegar('/calendario')}
                    style={{ aspectRatio: '1', display: 'flex', alignItems: 'center', justifyContent: 'center',
                             borderRadius: 7, border: 'none', cursor: 'pointer', fontSize: 11.5, position: 'relative',
                             background: eHoje ? '#2222FF' : 'transparent', color: eHoje ? '#fff' : CORES.tinta,
                             fontWeight: eHoje ? 700 : 400 }}>
              {dia}
              {tem && !eHoje && (
                <span style={{ position: 'absolute', bottom: 3, width: 4, height: 4, borderRadius: '50%', background: '#2222FF' }} />
              )}
            </button>
          )
        })}
      </div>
    </Cartao>
  )
}
