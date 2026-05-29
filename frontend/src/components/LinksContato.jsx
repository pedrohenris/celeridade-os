// Renderiza ícones clicáveis de site / instagram / linkedin de um contato.
// Normaliza valores soltos (ex.: "@empresa", "empresa.com") em URLs válidas.

function normalizeUrl(value, kind) {
  if (!value) return null
  const v = String(value).trim()
  if (!v) return null
  if (/^https?:\/\//i.test(v)) return v

  if (kind === 'instagram') {
    const handle = v.replace(/^@/, '').replace(/^instagram\.com\//i, '')
    return `https://instagram.com/${handle}`
  }
  if (kind === 'linkedin') {
    if (/linkedin\.com/i.test(v)) return `https://${v.replace(/^\/+/, '')}`
    return `https://linkedin.com/${v.replace(/^\/+/, '')}`
  }
  // site genérico
  return `https://${v.replace(/^\/+/, '')}`
}

const ICON = {
  site: '🌐',
  instagram: '📸',
  linkedin: 'in',
}

function LinkPill({ href, label, children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={label}
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center justify-center w-6 h-6 rounded-md border border-border text-[11px] text-gray hover:text-blue hover:border-blue/40 transition-colors"
    >
      {children}
    </a>
  )
}

export default function LinksContato({ site, instagram, linkedin }) {
  const s = normalizeUrl(site, 'site')
  const ig = normalizeUrl(instagram, 'instagram')
  const li = normalizeUrl(linkedin, 'linkedin')

  if (!s && !ig && !li) return <span className="text-gray text-[12px]">—</span>

  return (
    <div className="flex items-center gap-1.5">
      {s && <LinkPill href={s} label="Site">{ICON.site}</LinkPill>}
      {ig && <LinkPill href={ig} label="Instagram">{ICON.instagram}</LinkPill>}
      {li && <LinkPill href={li} label="LinkedIn"><span className="font-bold lowercase">{ICON.linkedin}</span></LinkPill>}
    </div>
  )
}
