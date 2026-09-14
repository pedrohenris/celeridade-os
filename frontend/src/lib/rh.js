/**
 * rh.js — constantes e helpers do módulo de RH / Pessoas.
 */

export const TIPO_CONTRATACAO = [
  { v: 'clt', l: 'CLT (carteira assinada)' },
  { v: 'pj', l: 'PJ' },
  { v: 'estagio', l: 'Estágio' },
  { v: 'freelancer', l: 'Freelancer' },
  { v: 'socio', l: 'Sócio' },
]

export const STATUS_COLAB = [
  { v: 'ativo', l: 'Ativo', cor: '#19C37D' },
  { v: 'experiencia', l: 'Experiência', cor: '#3B82F6' },
  { v: 'ferias', l: 'Férias', cor: '#FDAB3D' },
  { v: 'afastado', l: 'Afastado', cor: '#A855F7' },
  { v: 'desligado', l: 'Desligado', cor: '#94A3B8' },
]

export const MODELO_TRABALHO = [
  { v: '', l: '—' },
  { v: 'presencial', l: 'Presencial' },
  { v: 'hibrido', l: 'Híbrido' },
  { v: 'remoto', l: 'Remoto' },
]

export const TIPO_REMUNERACAO = [
  { v: 'salario_clt', l: 'Salário CLT' },
  { v: 'pro_labore', l: 'Pró-labore' },
  { v: 'nota_pj', l: 'Nota PJ' },
]

export const TIPO_DOC = [
  { v: 'rg', l: 'RG' },
  { v: 'cpf', l: 'CPF' },
  { v: 'ctps', l: 'Carteira de trabalho' },
  { v: 'contrato', l: 'Contrato de trabalho' },
  { v: 'aso', l: 'ASO (exame)' },
  { v: 'comprovante', l: 'Comprovante de residência' },
  { v: 'diploma', l: 'Diploma / certificado' },
  { v: 'outros', l: 'Outros' },
]

export const TIPO_PDI = [
  { v: 'curso', l: 'Curso' },
  { v: 'certificacao', l: 'Certificação' },
  { v: 'competencia', l: 'Competência' },
  { v: 'meta', l: 'Meta' },
]

export const STATUS_PDI = [
  { v: 'planejado', l: 'Planejado', cor: '#94A3B8' },
  { v: 'em_andamento', l: 'Em andamento', cor: '#FDAB3D' },
  { v: 'concluido', l: 'Concluído', cor: '#19C37D' },
]

export const HISTORICO_LABEL = {
  admissao: 'Admissão',
  promocao: 'Promoção',
  ajuste_salarial: 'Ajuste salarial',
  mudanca_cargo: 'Mudança de cargo',
  afastamento: 'Afastamento',
  feedback: 'Feedback',
  desligamento: 'Desligamento',
}

export const labelDe = (lista, v) => lista.find((x) => x.v === v)?.l ?? v
export const corStatus = (v) => STATUS_COLAB.find((x) => x.v === v)?.cor ?? '#94A3B8'

// Dias até o vencimento de um documento (negativo = vencido)
export function diasAteVencer(validade) {
  if (!validade) return null
  return Math.ceil((new Date(`${validade}T00:00:00`).getTime() - Date.now()) / 86_400_000)
}

// ── CSV (importar / exportar colaboradores) ───────────────────
// Colunas canônicas do CSV (mesma ordem na exportação e esperadas na importação).
export const CSV_COLS = ['nome', 'email', 'telefone', 'cpf', 'tipo_contratacao', 'status', 'cargo', 'setor', 'data_admissao']

const escCsv = (v) => {
  const s = v == null ? '' : String(v)
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function colaboradoresParaCSV(colaboradores, setorById = {}) {
  const linhas = [CSV_COLS.join(',')]
  for (const c of colaboradores) {
    linhas.push([
      c.nome, c.email, c.telefone, c.cpf, c.tipo_contratacao, c.status,
      c.cargo_texto, setorById[c.setor_id] ?? '', c.data_admissao,
    ].map(escCsv).join(','))
  }
  return linhas.join('\n')
}

// Parser CSV simples com suporte a aspas e separador , ou ;
export function parseCSV(texto) {
  const t = texto.replace(/\r\n?/g, '\n').trim()
  if (!t) return []
  // detecta separador pela 1ª linha
  const head = t.slice(0, t.indexOf('\n') >= 0 ? t.indexOf('\n') : t.length)
  const sep = (head.match(/;/g)?.length ?? 0) > (head.match(/,/g)?.length ?? 0) ? ';' : ','
  const rows = []
  let campo = '', linha = [], aspas = false
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]
    if (aspas) {
      if (ch === '"') { if (t[i + 1] === '"') { campo += '"'; i++ } else aspas = false }
      else campo += ch
    } else if (ch === '"') aspas = true
    else if (ch === sep) { linha.push(campo); campo = '' }
    else if (ch === '\n') { linha.push(campo); rows.push(linha); linha = []; campo = '' }
    else campo += ch
  }
  linha.push(campo); rows.push(linha)
  const header = rows.shift().map((h) => h.trim().toLowerCase())
  return rows
    .filter((r) => r.some((c) => (c ?? '').trim() !== ''))
    .map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])))
}
