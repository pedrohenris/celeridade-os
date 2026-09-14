/**
 * Avatar.jsx — foto do usuário (ou iniciais como fallback) e pilha de avatares.
 * Props: perfil {nome, avatar_url}, size (px)
 */
const CORES = ['#2222FF', '#7C3CFF', '#0FA968', '#E08600', '#E9385C', '#14B8A6']

function iniciais(nome = '') {
  const partes = String(nome).trim().split(/\s+/)
  if (!partes[0]) return '?'
  return (partes[0][0] + (partes[1]?.[0] ?? '')).toUpperCase()
}

// Cor estável por nome — a mesma pessoa tem sempre a mesma cor.
function corDe(nome = '') {
  let h = 0
  for (let i = 0; i < nome.length; i++) h = (h * 31 + nome.charCodeAt(i)) >>> 0
  return CORES[h % CORES.length]
}

export default function Avatar({ perfil, size = 28, title }) {
  const nome = perfil?.nome ?? perfil?.email ?? '?'
  const estiloBase = {
    width: size, height: size, borderRadius: '50%', flexShrink: 0,
    border: '2px solid #E3E9F3',
    boxShadow: '0 1px 3px rgba(26,52,96,0.18)',
  }
  if (perfil?.avatar_url) {
    return <img src={perfil.avatar_url} alt={nome} title={title ?? nome} style={{ ...estiloBase, objectFit: 'cover' }} />
  }
  return (
    <div
      title={title ?? nome}
      style={{
        ...estiloBase, background: corDe(nome), color: '#fff',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: Math.max(9, Math.round(size * 0.36)), fontWeight: 700, letterSpacing: '.02em',
      }}
    >
      {iniciais(nome)}
    </div>
  )
}

/** Pilha sobreposta — mostra até `max` e resume o resto em "+N". */
export function AvatarStack({ perfis = [], size = 26, max = 3 }) {
  const visiveis = perfis.slice(0, max)
  const resto = perfis.length - visiveis.length
  if (perfis.length === 0) return null
  return (
    <div style={{ display: 'flex', alignItems: 'center' }}>
      {visiveis.map((p, i) => (
        <div key={p?.id ?? i} style={{ marginLeft: i === 0 ? 0 : -8, zIndex: visiveis.length - i }}>
          <Avatar perfil={p} size={size} />
        </div>
      ))}
      {resto > 0 && (
        <div style={{
          marginLeft: -8, width: size, height: size, borderRadius: '50%',
          background: '#64708C', color: '#fff', border: '2px solid #E3E9F3',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: Math.max(9, Math.round(size * 0.34)), fontWeight: 700,
        }}>+{resto}</div>
      )}
    </div>
  )
}
