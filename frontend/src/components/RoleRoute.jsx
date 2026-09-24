import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth.jsx'

// '/estrategia-julho' é liberado para TODOS os papéis (documento interno, sem dados sigilosos).
const MENU_PERMISSIONS = {
  admin:               ['/notas','/canais','/dashboard','/tarefas','/calendario','/crm','/whatsapp','/projetos','/servicos','/onboarding','/financeiro','/marketing','/celeridade-marketing','/memoria','/prospeccao','/estrategia-julho','/perfil','/config/usuarios','/ranking','/metas','/metas-tv','/rh'],
  socio:               ['/notas','/canais','/dashboard','/tarefas','/calendario','/crm','/whatsapp','/projetos','/servicos','/onboarding','/financeiro','/marketing','/celeridade-marketing','/memoria','/prospeccao','/estrategia-julho','/perfil','/ranking','/metas','/metas-tv'],
  rh:                  ['/dashboard','/tarefas','/calendario','/estrategia-julho','/perfil','/rh'],
  diretora_comercial:  ['/notas','/canais','/tarefas','/calendario','/crm','/whatsapp','/prospeccao','/projetos','/servicos','/estrategia-julho','/perfil','/ranking','/metas','/metas-tv'],
  vendedor:            ['/notas','/canais','/tarefas','/calendario','/crm','/whatsapp','/prospeccao','/projetos','/servicos','/estrategia-julho','/perfil','/metas','/metas-tv'],
  social_media:        ['/tarefas','/calendario','/celeridade-marketing','/marketing','/estrategia-julho','/perfil'],
}

// ---------------------------------------------------------------------------
// PLANO DA EMPRESA — o que ela COMPROU. Papel responde "o que essa pessoa pode
// fazer"; plano responde "o que essa empresa contratou". O menu é a INTERSEÇÃO
// dos dois.
//
// Por que não virou um papel novo: o dono de uma empresa-cliente precisa
// continuar sendo admin do próprio tenant para administrar o time dele. Se ND
// fosse papel, ele perderia isso, e cada usuário que ele criasse depois teria
// de receber o papel na mão. Como plano, todo usuário da empresa herda sozinho.
//
// Plano AUSENTE deste mapa = sem restrição (AI Start, growth, enterprise,
// trial, interno seguem como antes: só o papel decide).
const PLANO_MODULOS = {
  // Plano ND — clientes da parceria com a Nathalia Dias.
  // Fora de propósito: financeiro, rh, marketing, whatsapp, onboarding, canais,
  // ranking, metas. E /estrategia-julho, que é documento interno da AI Start com
  // preço e posicionamento — página estática, sem consulta ao banco, então a RLS
  // não a protege e ela precisa ficar fora pela rota.
  nd: [
    '/dashboard', '/tarefas', '/calendario', '/crm', '/prospeccao',
    '/projetos','/servicos', '/notas', '/memoria',
    // Obrigatória: é em /perfil que se gera a chave do conector MCP.
    // Sem ela não existe "MCP com IA" para o cliente.
    '/perfil',
    // Liberada em 26/08 para o cliente montar o próprio time sem depender da
    // AI Start. Só o papel `admin` chega aqui de qualquer forma (a interseção
    // com MENU_PERMISSIONS cuida disso), e o isolamento não depende da rota: a
    // tela lista profiles sob a trava RESTRICTIVE de tenant, e as edge functions
    // create-user/invite-user carimbam a empresa ATIVA do chamador e recusam
    // e-mail que já pertença a outra empresa. Abrir a rota sem essas duas
    // correções entregaria tomada de conta entre tenants — foi o que a revisão
    // do mesmo dia encontrou.
    '/config/usuarios',
  ],
}

/** Rotas que a pessoa vê de fato: o que o papel permite ∩ o que a empresa comprou. */
function rotasPermitidas(role, plano) {
  const doPapel = MENU_PERMISSIONS[role] ?? []
  const doPlano = PLANO_MODULOS[plano]
  if (!doPlano) return doPapel
  return doPapel.filter((r) => doPlano.includes(r))
}

/**
 * Wrapper de rota que verifica role do usuário.
 * Se não tiver permissão → redireciona para /crm.
 * Props: path (string), children
 */
const SUPER_ROUTES = ['/admin/empresas']

export default function RoleRoute({ path, children }) {
  const { user, role, plano, loading, isSuperAdmin, signOut } = useAuth()

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin w-6 h-6 border-2 border-blue border-t-transparent rounded-full" />
      </div>
    )
  }

  // Sem usuário → login. (NÃO redirecionar p/ login quando há usuário mas falta role:
  // /login devolve para /dashboard e isso cria loop infinito de history.replaceState.)
  if (!user) return <Navigate to="/login" replace />

  // Usuário logado mas sem perfil/role (ex.: RLS bloqueou, perfil não provisionado).
  // Mostra aviso em vez de rebater para /login (evita o loop).
  if (!role) {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-3 px-6 text-center">
        <div className="text-3xl">🔒</div>
        <h2 className="font-semibold text-lg">Seu acesso ainda não está liberado</h2>
        <p className="text-gray text-sm max-w-sm">
          Seu perfil não está vinculado a uma empresa. Peça ao administrador para concluir
          seu cadastro e tente novamente.
        </p>
        <button className="btn-secondary mt-2" onClick={() => signOut()}>Sair</button>
      </div>
    )
  }

  const allowed = rotasPermitidas(role, plano)

  // Rotas exclusivas de super-admin (AI Start)
  if (SUPER_ROUTES.includes(path)) {
    return isSuperAdmin ? children : <Navigate to={allowed[0] ?? '/perfil'} replace />
  }

  if (!allowed.includes(path)) {
    // Redireciona para a 1ª rota permitida do role (evita loop p/ quem não tem /crm)
    const fallback = allowed[0] ?? '/perfil'
    return <Navigate to={fallback} replace />
  }

  return children
}

export { MENU_PERMISSIONS, PLANO_MODULOS, rotasPermitidas }
