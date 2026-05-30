/**
 * exportar.js — utilitários de exportação (CSV/Excel) e impressão (PDF).
 */

// Escapa um valor para CSV (aspas, ; e quebras de linha)
function csvCell(v) {
  if (v == null) return ''
  const s = String(v)
  if (/[";\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`
  return s
}

/**
 * Baixa um array de objetos como CSV (abre direto no Excel/Sheets, separador ;).
 * @param {string} nomeArquivo  ex: 'leads.csv'
 * @param {Array<object>} linhas
 * @param {Array<{key:string,label:string}>} [colunas] ordem/labels; se omitido usa as chaves
 */
export function baixarCSV(nomeArquivo, linhas, colunas) {
  if (!linhas || linhas.length === 0) {
    alert('Nada para exportar.')
    return
  }
  const cols = colunas ?? Object.keys(linhas[0]).map(k => ({ key: k, label: k }))
  const header = cols.map(c => csvCell(c.label)).join(';')
  const body = linhas.map(row => cols.map(c => csvCell(row[c.key])).join(';')).join('\n')
  // BOM para acentos corretos no Excel
  const blob = new Blob(['﻿' + header + '\n' + body], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivo
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Abre o diálogo de impressão (o usuário escolhe "Salvar como PDF").
 * Usa o CSS @media print da aplicação.
 */
export function imprimirPDF() {
  window.print()
}

const fmtData = (iso) => iso ? new Date(iso).toLocaleDateString('pt-BR') : ''

// Mapeamentos prontos para os módulos principais
export function exportarLeads(leads, dealsByLead = {}) {
  const linhas = leads.map(l => ({
    nome: l.nome,
    empresa: l.empresa,
    email: l.email,
    telefone: l.telefone,
    website: l.website,
    instagram: l.instagram,
    linkedin: l.linkedin,
    status: l.status,
    temperatura: l.temperatura,
    pipeline: l.pipeline ?? 'Principal',
    produto: dealsByLead[l.id]?.produto ?? '',
    valor: dealsByLead[l.id]?.valor ?? '',
    origem: l.origem,
    criado_em: fmtData(l.created_at),
  }))
  const cols = [
    { key: 'nome', label: 'Nome' }, { key: 'empresa', label: 'Empresa' },
    { key: 'email', label: 'E-mail' }, { key: 'telefone', label: 'Telefone' },
    { key: 'website', label: 'Site' }, { key: 'instagram', label: 'Instagram' },
    { key: 'linkedin', label: 'LinkedIn' }, { key: 'status', label: 'Status' },
    { key: 'temperatura', label: 'Temperatura' }, { key: 'pipeline', label: 'Pipeline' },
    { key: 'produto', label: 'Produto' }, { key: 'valor', label: 'Valor (R$)' },
    { key: 'origem', label: 'Origem' }, { key: 'criado_em', label: 'Criado em' },
  ]
  baixarCSV(`leads-${new Date().toISOString().slice(0,10)}.csv`, linhas, cols)
}

export function exportarMovimentacoes(movs, sociosById = {}) {
  const linhas = movs.map(m => ({
    data: fmtData(m.data),
    tipo: m.tipo,
    descricao: m.descricao,
    categoria: m.categoria,
    valor: m.valor,
    forma: m.forma_pagamento,
    pagante: m.pago_por ? (sociosById[m.pago_por]?.nome ?? '') : (m.forma_pagamento === 'caixa' ? 'AI Start' : ''),
    reembolsado: m.reembolsado ? 'Sim' : 'Não',
  }))
  const cols = [
    { key: 'data', label: 'Data' }, { key: 'tipo', label: 'Tipo' },
    { key: 'descricao', label: 'Descrição' }, { key: 'categoria', label: 'Categoria' },
    { key: 'valor', label: 'Valor (R$)' }, { key: 'forma', label: 'Forma' },
    { key: 'pagante', label: 'Pagante' }, { key: 'reembolsado', label: 'Reembolsado' },
  ]
  baixarCSV(`financeiro-${new Date().toISOString().slice(0,10)}.csv`, linhas, cols)
}
