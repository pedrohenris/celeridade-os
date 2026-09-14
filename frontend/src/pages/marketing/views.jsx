/**
 * views.jsx — páginas-filhas do módulo Marketing.
 * Cada uma é um wrapper fino que puxa o contexto do MarketingLayout (Outlet)
 * e renderiza um componente de visão que já existia. Assim a navegação vira
 * "por páginas" sem reescrever a lógica de cada visão.
 */
import { useOutletContext, useNavigate, Link } from 'react-router-dom'
import KanbanProducao from '../../components/KanbanProducao.jsx'
import CalendarioConteudo from '../../components/CalendarioConteudo.jsx'
import ConteudosTabela from '../../components/ConteudosTabela.jsx'
import PerformanceDashboard from '../../components/PerformanceDashboard.jsx'
import CanaisPage from '../../components/CanaisPage.jsx'
import InstagramInsights from '../../components/InstagramInsights.jsx'
import BlogManager from '../../components/blog/BlogManager.jsx'
import TipoConteudoIcon from '../../components/TipoConteudoIcon.jsx'
import { IconPlus, IconCalendar, IconMarketing } from '../../components/Icons.jsx'

const fmtDia = (d) => {
  if (!d) return '—'
  try { return new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) }
  catch { return '—' }
}

export function MarketingKanban() {
  const { openDrawer, novoPost, handleDuplicate, refreshKey } = useOutletContext()
  return (
    <KanbanProducao
      onCardClick={openDrawer}
      onNovoClick={(status) => novoPost(status)}
      onDuplicate={handleDuplicate}
      refreshKey={refreshKey}
    />
  )
}

export function MarketingCalendario() {
  const { openDrawer, refreshKey } = useOutletContext()
  return <CalendarioConteudo onEventClick={openDrawer} refreshKey={refreshKey} />
}

export function MarketingBiblioteca() {
  const { openDrawer, refreshKey } = useOutletContext()
  const navigate = useNavigate()
  return <ConteudosTabela onRowClick={openDrawer} onNovoClick={() => navigate('/marketing/criar')} refreshKey={refreshKey} />
}

export function MarketingBlog() { return <BlogManager /> }
export function MarketingDesempenho() { const { refreshKey } = useOutletContext(); return <PerformanceDashboard refreshKey={refreshKey} /> }
export function MarketingInstagram() { return <InstagramInsights /> }
export function MarketingCanais() { const { refreshKey } = useOutletContext(); return <CanaisPage refreshKey={refreshKey} /> }

function ListaConteudos({ titulo, itens, openDrawer, vazio }) {
  return (
    <div className="card p-4">
      <h3 className="font-semibold text-[14px] mb-3">{titulo}</h3>
      {itens.length === 0 ? (
        <p className="text-[12.5px] text-gray py-4 text-center">{vazio}</p>
      ) : (
        <ul className="divide-y divide-border">
          {itens.map(c => (
            <li key={c.id}>
              <button onClick={() => openDrawer(c)} className="w-full flex items-center gap-3 py-2.5 text-left hover:bg-surface-2 rounded-input px-2 transition-colors">
                <span className="text-gray shrink-0"><TipoConteudoIcon tipo={c.tipo} size={16} /></span>
                <span className="flex-1 text-[13px] truncate">{c.titulo || 'Sem título'}</span>
                {c.canal && <span className="text-[10px] text-gray uppercase tracking-wide">{c.canal}</span>}
                <span className="text-[11px] text-gray tabular-nums shrink-0">{fmtDia(c.data_publicacao)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function MarketingHome() {
  const { conteudos, openDrawer, loading } = useOutletContext()
  const navigate = useNavigate()
  const agora = new Date()
  const em7d = new Date(agora.getTime() + 7 * 864e5)
  const proximas = conteudos
    .filter(c => c.data_publicacao && c.status !== 'postado' && new Date(c.data_publicacao) >= agora && new Date(c.data_publicacao) < em7d)
    .slice(0, 8)
  const emProducao = conteudos.filter(c => c.status === 'producao' || c.status === 'revisao').slice(0, 8)

  return (
    <div className="space-y-4">
      {/* Ações rápidas */}
      <div className="grid sm:grid-cols-3 gap-3">
        <button onClick={() => navigate('/marketing/criar')} className="card p-4 text-left hover:border-blue/40 hover:shadow-card transition-all">
          <div className="w-9 h-9 rounded-[10px] bg-blue/10 text-blue grid place-items-center mb-2"><IconPlus width={16} height={16} /></div>
          <div className="font-semibold text-[14px]">Criar post</div>
          <div className="text-[12px] text-gray">Editor de blocos pré-configurado</div>
        </button>
        <button onClick={() => navigate('/marketing/calendario')} className="card p-4 text-left hover:border-blue/40 hover:shadow-card transition-all">
          <div className="w-9 h-9 rounded-[10px] bg-yellow/15 text-yellow grid place-items-center mb-2"><IconCalendar width={16} height={16} /></div>
          <div className="font-semibold text-[14px]">Calendário</div>
          <div className="text-[12px] text-gray">O que sai e quando</div>
        </button>
        <button onClick={() => navigate('/marketing/desempenho')} className="card p-4 text-left hover:border-blue/40 hover:shadow-card transition-all">
          <div className="w-9 h-9 rounded-[10px] bg-green/15 text-green grid place-items-center mb-2"><IconMarketing width={16} height={16} /></div>
          <div className="font-semibold text-[14px]">Desempenho</div>
          <div className="text-[12px] text-gray">Resultados dos posts</div>
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <ListaConteudos titulo="Próximas publicações (7 dias)" itens={loading ? [] : proximas} openDrawer={openDrawer} vazio="Nada agendado para os próximos 7 dias." />
        <ListaConteudos titulo="Em produção" itens={loading ? [] : emProducao} openDrawer={openDrawer} vazio="Nenhuma peça em produção." />
      </div>
    </div>
  )
}
