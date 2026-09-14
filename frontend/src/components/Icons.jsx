// Ícones SVG inline — minimalistas, 1.5px stroke
const base = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
}

export const IconDashboard = (p) => (
  <svg {...base} {...p}>
    <rect x="3" y="3" width="7" height="9" rx="1.5" />
    <rect x="14" y="3" width="7" height="5" rx="1.5" />
    <rect x="14" y="12" width="7" height="9" rx="1.5" />
    <rect x="3" y="16" width="7" height="5" rx="1.5" />
  </svg>
)

export const IconCalendar = (p) => (
  <svg {...base} {...p}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
)

export const IconCRM = (p) => (
  <svg {...base} {...p}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
)

export const IconProjects = (p) => (
  <svg {...base} {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2" />
    <path d="M3 9h18" />
    <path d="M9 4v16" />
  </svg>
)

export const IconOnboarding = (p) => (
  <svg {...base} {...p}>
    <path d="M9 11l3 3L22 4" />
    <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
  </svg>
)

export const IconFinance = (p) => (
  <svg {...base} {...p}>
    <line x1="12" y1="1" x2="12" y2="23" />
    <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
  </svg>
)

export const IconMarketing = (p) => (
  <svg {...base} {...p}>
    <path d="M3 11l18-8-8 18-2-8-8-2z" />
  </svg>
)

export const IconProspect = (p) => (
  <svg {...base} {...p}>
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
)

export const IconSearch = (p) => (
  <svg {...base} {...p}>
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
)

export const IconBell = (p) => (
  <svg {...base} {...p}>
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
)

export const IconLogout = (p) => (
  <svg {...base} {...p}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
)

export const IconCheck = (p) => (
  <svg {...base} {...p}>
    <polyline points="20 6 9 17 4 12" />
  </svg>
)

export const IconClock = (p) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="10" />
    <polyline points="12 6 12 12 16 14" />
  </svg>
)

export const IconTrendUp = (p) => (
  <svg {...base} {...p}>
    <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
    <polyline points="17 6 23 6 23 12" />
  </svg>
)

export const IconContexto = (p) => (
  <svg {...base} {...p}>
    <path d="M9.5 2a4.5 4.5 0 0 0-4.5 4.5c0 .6.13 1.17.35 1.68A3.5 3.5 0 0 0 4 11.5a3.5 3.5 0 0 0 1.5 2.88A3.5 3.5 0 0 0 4 17a3.5 3.5 0 0 0 5.5 2.87V22" />
    <path d="M14.5 2a4.5 4.5 0 0 1 4.5 4.5c0 .6-.13 1.17-.35 1.68A3.5 3.5 0 0 1 20 11.5a3.5 3.5 0 0 1-1.5 2.88A3.5 3.5 0 0 1 20 17a3.5 3.5 0 0 1-5.5 2.87V22" />
    <path d="M12 6v16" />
  </svg>
)

export const IconX = (p) => (
  <svg {...base} {...p}>
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

export const IconPlus = (p) => (
  <svg {...base} {...p}>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
)

export const IconRanking = (p) => (
  <svg {...base} {...p}>
    <rect x="2" y="14" width="4" height="8" rx="1" />
    <rect x="9" y="9" width="4" height="13" rx="1" />
    <rect x="16" y="4" width="4" height="18" rx="1" />
    <polyline points="2 10 9 6 16 2" />
  </svg>
)

export const IconMetas = (p) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
  </svg>
)

export const IconTarefas = (p) => (
  <svg {...base} {...p}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M8 10l2 2 4-4" />
    <line x1="8" y1="15" x2="16" y2="15" />
    <line x1="8" y1="18" x2="13" y2="18" />
  </svg>
)

export const IconBoard = (p) => (
  <svg {...base} {...p}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="8" cy="8" r="1.5" fill="currentColor" />
    <rect x="12" y="6.5" width="6" height="3" rx="0.5" />
    <path d="M6 13l3 3 7-7" />
  </svg>
)

export const IconEstrategia = (p) => (
  <svg {...base} {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    <path d="M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
  </svg>
)

export const IconRoadmap = (p) => (
  <svg {...base} {...p}>
    <circle cx="6" cy="19" r="2" />
    <circle cx="18" cy="5" r="2" />
    <path d="M8 19h6a4 4 0 0 0 0-8H10a4 4 0 0 1 0-8h6" />
  </svg>
)

export const IconDoc = (p) => (
  <svg {...base} {...p}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <line x1="8" y1="13" x2="16" y2="13" />
    <line x1="8" y1="17" x2="13" y2="17" />
  </svg>
)

// Post-it: quadrado com o canto inferior direito dobrado.
export const IconNotas = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
       strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M4 4.5A1.5 1.5 0 015.5 3h13A1.5 1.5 0 0120 4.5V14l-6 6H5.5A1.5 1.5 0 014 18.5z" />
    <path d="M20 14h-4.5A1.5 1.5 0 0014 15.5V20" />
    <path d="M8 8h8M8 11.5h5" />
  </svg>
)

// Empresas — silhueta de prédio com janelas.
export const IconEmpresas = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
       strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M3 21h18" />
    <path d="M5 21V6a1 1 0 011-1h7a1 1 0 011 1v15" />
    <path d="M14 21V10h4a1 1 0 011 1v10" />
    <path d="M8 8.5h3M8 12h3M8 15.5h3M17 14v.01M17 17.5v.01" />
  </svg>
)

// Usuários — um grupo de pessoas, não uma só (era o ícone de configuração).
export const IconUsuarios = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
       strokeLinecap="round" strokeLinejoin="round" {...p}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M2.5 19.5a6.5 6.5 0 0113 0" />
    <path d="M16.5 5.6a3.2 3.2 0 010 5.8" />
    <path d="M18 14.4a6.5 6.5 0 013.5 5.1" />
  </svg>
)

// Integrações — dois nós ligados por um encaixe: o gesto de "plugar".
export const IconIntegracoes = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
       strokeLinecap="round" strokeLinejoin="round" {...p}>
    <rect x="2.5" y="8.5" width="7" height="7" rx="2" />
    <rect x="14.5" y="8.5" width="7" height="7" rx="2" />
    <path d="M9.5 12h5" />
    <path d="M6 8.5V5.5a2 2 0 012-2h2" />
    <path d="M18 15.5v3a2 2 0 01-2 2h-2" />
  </svg>
)

// Canais de aquisição — funil: por onde o lead entra (Prospecção usa o alvo).
export const IconCanais = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
       strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M3 4.5h18l-6.8 8v6.2l-4.4 2.3V12.5z" />
  </svg>
)
