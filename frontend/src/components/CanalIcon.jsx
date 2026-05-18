import iconInstagram from '../assets/Instagram_icon.png'
import iconLinkedin from '../assets/LinkedIn_logo_initials.png.webp'
import iconYoutube from '../assets/Youtube_logo.png'
import iconTiktok from '../assets/tiktok-icon-free-png.webp'

const MAPA = {
  instagram: iconInstagram,
  linkedin: iconLinkedin,
  youtube: iconYoutube,
  tiktok: iconTiktok,
}

const LABEL = {
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  blog: 'Blog',
}

// Ícone do canal de distribuição — usa logo oficial quando disponível,
// ou um chip monocromático como fallback (blog).
// Props: canal (string), size (px), className
export default function CanalIcon({ canal, size = 18, className = '' }) {
  const src = MAPA[canal]
  const label = LABEL[canal] ?? canal

  if (src) {
    return (
      <img
        src={src}
        alt={label}
        title={label}
        width={size}
        height={size}
        className={[`object-contain`, className].join(' ')}
        style={{ width: size, height: size }}
      />
    )
  }

  // Fallback (ex.: blog) — chip com primeira letra
  return (
    <span
      title={label}
      className={[
        'inline-flex items-center justify-center rounded bg-yellow/20 text-yellow font-display font-bold',
        className,
      ].join(' ')}
      style={{ width: size, height: size, fontSize: size * 0.55 }}
    >
      {(label[0] ?? '?').toUpperCase()}
    </span>
  )
}
