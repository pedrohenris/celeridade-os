// Página pública de Política de Privacidade — sem autenticação necessária
// URL: /privacidade

const LAST_UPDATED = '09 de junho de 2026'
const COMPANY = 'AI Start'
const PRODUCT = 'Celeridade OS'
const EMAIL_CONTATO = 'pedro.sk82.ph@gmail.com'
const SITE = 'https://frontend-iota-lovat-53.vercel.app'

export default function Privacidade() {
  return (
    <div style={{ fontFamily: 'Inter, system-ui, sans-serif', background: '#fff', color: '#111', minHeight: '100vh' }}>
      {/* Header */}
      <header style={{ borderBottom: '1px solid #e5e7eb', padding: '20px 24px', display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ width: 36, height: 36, background: '#2222FF', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ color: '#fff', fontWeight: 900, fontSize: 14 }}>C</span>
        </div>
        <div>
          <div style={{ fontWeight: 700, fontSize: 16, color: '#111' }}>{PRODUCT}</div>
          <div style={{ fontSize: 11, color: '#6b7280' }}>by {COMPANY}</div>
        </div>
      </header>

      {/* Conteúdo */}
      <main style={{ maxWidth: 760, margin: '0 auto', padding: '48px 24px 80px' }}>
        <h1 style={{ fontSize: 30, fontWeight: 800, marginBottom: 8, color: '#111' }}>
          Política de Privacidade
        </h1>
        <p style={{ color: '#6b7280', fontSize: 13, marginBottom: 40 }}>
          Última atualização: {LAST_UPDATED}
        </p>

        <Section title="1. Quem somos">
          <p>
            O <strong>{PRODUCT}</strong> é um sistema de gestão empresarial (ERP) desenvolvido pela{' '}
            <strong>{COMPANY}</strong>, com sede no Brasil. Esta política de privacidade descreve como
            coletamos, usamos e protegemos os dados dos usuários da plataforma, incluindo o{' '}
            <strong>Agente Captador de Leads</strong> (Custom GPT integrado via ChatGPT).
          </p>
          <p>
            Contato: <a href={`mailto:${EMAIL_CONTATO}`} style={{ color: '#2222FF' }}>{EMAIL_CONTATO}</a>
          </p>
        </Section>

        <Section title="2. Dados coletados pelo Agente GPT">
          <p>
            O Agente Captador de Leads ({PRODUCT}) integrado ao ChatGPT coleta e processa
            exclusivamente <strong>dados públicos</strong> disponíveis na internet (LinkedIn, Google,
            Instagram, sites de empresas) sobre potenciais prospects comerciais (B2B), incluindo:
          </p>
          <ul>
            <li>Nome completo do profissional</li>
            <li>Cargo e empresa</li>
            <li>E-mail e telefone (quando publicamente disponíveis)</li>
            <li>URLs de perfis públicos (LinkedIn, Instagram, site)</li>
            <li>Segmento de mercado e observações comerciais</li>
            <li>Pontuação de qualificação (score) gerada automaticamente</li>
          </ul>
          <p style={{ color: '#6b7280', fontSize: 13 }}>
            ⚠️ O agente <strong>não coleta</strong> dados pessoais sensíveis, dados de menores de
            idade, informações financeiras pessoais, dados de saúde ou qualquer categoria especial
            de dados conforme a LGPD (Lei nº 13.709/2018).
          </p>
        </Section>

        <Section title="3. Como os dados são utilizados">
          <p>Os dados coletados pelo agente são utilizados exclusivamente para:</p>
          <ul>
            <li>Cadastrar prospects no módulo de Prospecção do {PRODUCT}</li>
            <li>Auxiliar equipes comerciais na identificação de oportunidades de negócio</li>
            <li>Qualificar e priorizar contatos para abordagem comercial</li>
          </ul>
          <p>
            Os dados <strong>não são vendidos, compartilhados com terceiros</strong> ou utilizados
            para fins publicitários, perfilamento automatizado com efeitos jurídicos ou qualquer
            finalidade diversa da gestão comercial interna da empresa contratante.
          </p>
        </Section>

        <Section title="4. Armazenamento e segurança">
          <p>
            Os dados são armazenados em servidores da <strong>Supabase</strong> (infraestrutura
            PostgreSQL hospedada nos EUA, certificada SOC 2 Type II) e acessíveis apenas pelos
            colaboradores autorizados da empresa contratante do {PRODUCT}.
          </p>
          <p>
            Medidas de segurança adotadas:
          </p>
          <ul>
            <li>Isolamento de dados por empresa (Row-Level Security — RLS)</li>
            <li>Autenticação via chaves de API com hash SHA-256 (o valor real nunca é armazenado)</li>
            <li>Acesso restrito por papéis de usuário (admin, sócio, vendedor)</li>
            <li>Comunicação exclusivamente via HTTPS/TLS</li>
            <li>Chaves de API revogáveis a qualquer momento</li>
          </ul>
        </Section>

        <Section title="5. Base legal (LGPD)">
          <p>
            O tratamento dos dados de prospects é realizado com base no{' '}
            <strong>legítimo interesse</strong> (art. 7º, IX da Lei 13.709/2018) para fins de
            prospecção comercial B2B, utilizando exclusivamente informações tornadas públicas pelo
            próprio titular ou por sua empresa em plataformas de rede profissional e sites
            institucionais.
          </p>
        </Section>

        <Section title="6. Direitos dos titulares">
          <p>
            Qualquer pessoa cujos dados constem na base do {PRODUCT} pode, a qualquer momento,
            solicitar:
          </p>
          <ul>
            <li>Confirmação da existência de tratamento</li>
            <li>Acesso aos dados</li>
            <li>Correção de dados incorretos</li>
            <li>Eliminação/exclusão dos dados</li>
            <li>Informações sobre compartilhamento</li>
          </ul>
          <p>
            Solicitações devem ser enviadas para:{' '}
            <a href={`mailto:${EMAIL_CONTATO}`} style={{ color: '#2222FF' }}>{EMAIL_CONTATO}</a>.<br />
            Prazo de resposta: até <strong>15 dias úteis</strong>.
          </p>
        </Section>

        <Section title="7. Retenção dos dados">
          <p>
            Os dados de prospects são mantidos enquanto houver interesse comercial ativo ou até que
            o titular solicite a exclusão. A empresa contratante do {PRODUCT} é responsável por
            definir sua própria política de retenção e garantir o cumprimento da LGPD em relação
            aos dados sob sua custódia.
          </p>
        </Section>

        <Section title="8. Integração com ChatGPT / OpenAI">
          <p>
            O Agente Captador de Leads opera como um <strong>Custom GPT</strong> na plataforma
            ChatGPT (OpenAI). Durante a pesquisa de prospects, o ChatGPT pode processar
            temporariamente os dados conforme sua própria{' '}
            <a href="https://openai.com/policies/privacy-policy" target="_blank" rel="noreferrer" style={{ color: '#2222FF' }}>
              Política de Privacidade
            </a>
            . O {PRODUCT} não controla o processamento interno da OpenAI, mas os dados só são
            <strong> enviados e armazenados no {PRODUCT}</strong> após confirmação explícita do
            agente via Action.
          </p>
        </Section>

        <Section title="9. Cookies e rastreamento">
          <p>
            O {PRODUCT} utiliza cookies de sessão estritamente necessários para autenticação
            (Supabase Auth). Não utilizamos cookies de rastreamento, pixels de publicidade ou
            ferramentas de analytics de terceiros.
          </p>
        </Section>

        <Section title="10. Alterações nesta política">
          <p>
            Esta política pode ser atualizada periodicamente. A data da última atualização estará
            sempre indicada no topo desta página. O uso continuado da plataforma após alterações
            constitui aceite das novas condições.
          </p>
        </Section>

        <Section title="11. Contato">
          <p>
            Para dúvidas, solicitações ou exercício de direitos previstos na LGPD:
          </p>
          <ul>
            <li>E-mail: <a href={`mailto:${EMAIL_CONTATO}`} style={{ color: '#2222FF' }}>{EMAIL_CONTATO}</a></li>
            <li>Plataforma: <a href={SITE} style={{ color: '#2222FF' }}>{SITE}</a></li>
            <li>Empresa: {COMPANY} — Brasil</li>
          </ul>
        </Section>

        {/* Footer da política */}
        <div style={{ marginTop: 60, paddingTop: 24, borderTop: '1px solid #e5e7eb', color: '#9ca3af', fontSize: 12, textAlign: 'center' }}>
          © {new Date().getFullYear()} {COMPANY} · {PRODUCT} · Todos os direitos reservados
        </div>
      </main>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <section style={{ marginBottom: 36 }}>
      <h2 style={{ fontSize: 17, fontWeight: 700, marginBottom: 12, color: '#111', paddingBottom: 8, borderBottom: '1px solid #f3f4f6' }}>
        {title}
      </h2>
      <div style={{ fontSize: 14, lineHeight: 1.75, color: '#374151' }}>
        {children}
      </div>
    </section>
  )
}
