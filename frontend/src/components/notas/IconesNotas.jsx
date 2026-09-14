/** Ícones do módulo Notas — SVG traçado, herdando currentColor. */
const T = {
  pasta:   <path d="M3 7.5A1.5 1.5 0 014.5 6h4l2 2.5h9A1.5 1.5 0 0121 10v8.5a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 18.5z" />,
  nota:    <><path d="M5 3.5h9L19 8v12.5H5z" /><path d="M13.5 3.5V8H19M8 12h8M8 16h5" /></>,
  board:   <><rect x="3" y="4" width="18" height="14" rx="2" /><path d="M12 18v3M8.5 21h7M7 9h4M7 13h7" /></>,
  alvo:    <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.6" /><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" /></>,
  agenda:  <><rect x="3.5" y="5" width="17" height="16" rx="2.2" /><path d="M3.5 10h17M8.5 3v4M15.5 3v4" /></>,
  raio:    <path d="M13.5 2.5L4.5 13.5h6l-1 8 9-11h-6z" />,
  livro:   <><path d="M4 4.5A1.5 1.5 0 015.5 3H19v18H5.5A1.5 1.5 0 014 19.5z" /><path d="M8 3v18" /></>,
  grafico: <><path d="M3 20h18" /><path d="M6 16l4-5 3.5 3L20 6" /></>,
  estrela: <path d="M12 3.5l2.7 5.6 6.1.85-4.4 4.3 1.05 6.1L12 17.5l-5.45 2.85L7.6 14.25 3.2 9.95l6.1-.85z" />,
  lapis:   <><path d="M4 20h4L20 8a2.5 2.5 0 00-3.5-3.5L4.5 16.5z" /><path d="M15 5.5L18.5 9" /></>,
  voltar:  <path d="M15 5l-7 7 7 7" />,
  mais:    <path d="M12 5v14M5 12h14" />,
  lixeira: <><path d="M4 6.5h16M9.5 6.5V4.2h5v2.3" /><path d="M6.5 6.5l1 13.3h9l1-13.3" /></>,
}
export default function Icone({ nome, size = 18, strokeWidth = 1.8, ...r }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor"
         strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...r}>
      {T[nome] ?? T.nota}
    </svg>
  )
}
