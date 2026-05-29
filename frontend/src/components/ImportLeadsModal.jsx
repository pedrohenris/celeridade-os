/**
 * ImportLeadsModal.jsx — Importação de leads via CSV com deduplicação por email.
 *
 * Colunas suportadas (nome case-insensitive, aceita PT e EN):
 * nome | name, empresa | company, email, telefone | phone | tel,
 * website | site, instagram, linkedin, origem | source,
 * temperatura | temp, status
 */
import { useRef, useState } from 'react'
import Modal from './Modal.jsx'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth.jsx'

// Mapeamento de cabeçalhos → campo interno
const FIELD_MAP = {
  nome: 'nome', name: 'nome',
  empresa: 'empresa', company: 'empresa', 'company name': 'empresa',
  email: 'email',
  telefone: 'telefone', phone: 'telefone', tel: 'telefone', celular: 'telefone',
  website: 'website', site: 'website', url: 'website',
  instagram: 'instagram',
  linkedin: 'linkedin',
  origem: 'origem', source: 'origem', canal: 'origem',
  temperatura: 'temperatura', temp: 'temperatura', temperature: 'temperatura',
  status: 'status',
}

const VALIDOS_TEMP = ['frio', 'morno', 'quente']
const VALIDOS_STATUS = ['novo', 'contato', 'proposta', 'negociacao', 'fechado', 'perdido']

function parseCSV(text) {
  const lines = text.trim().split(/\r?\n/)
  if (lines.length < 2) return { headers: [], rows: [] }

  // Detecta separador: ; ou ,
  const sep = lines[0].includes(';') ? ';' : ','

  function splitLine(line) {
    const result = []
    let cur = ''
    let inQuotes = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') { inQuotes = !inQuotes; continue }
      if (ch === sep && !inQuotes) { result.push(cur.trim()); cur = ''; continue }
      cur += ch
    }
    result.push(cur.trim())
    return result
  }

  const headers = splitLine(lines[0]).map(h => h.toLowerCase().trim())
  const rows = []
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue
    const vals = splitLine(lines[i])
    const row = {}
    headers.forEach((h, j) => { row[h] = vals[j] ?? '' })
    rows.push(row)
  }
  return { headers, rows }
}

function mapRow(row) {
  const mapped = {}
  for (const [rawKey, rawVal] of Object.entries(row)) {
    const field = FIELD_MAP[rawKey]
    if (field && rawVal) mapped[field] = rawVal.trim()
  }
  return mapped
}

function validateRow(row, idx) {
  const errors = []
  if (!row.nome) errors.push(`Linha ${idx + 2}: campo "nome" obrigatório`)
  if (row.temperatura && !VALIDOS_TEMP.includes(row.temperatura.toLowerCase()))
    errors.push(`Linha ${idx + 2}: temperatura inválida (frio/morno/quente)`)
  if (row.status && !VALIDOS_STATUS.includes(row.status.toLowerCase()))
    errors.push(`Linha ${idx + 2}: status inválido`)
  return errors
}

export default function ImportLeadsModal({ open, onClose, onImported, pipeline = 'Principal' }) {
  const { user } = useAuth()
  const fileRef = useRef(null)

  const [step, setStep] = useState('upload') // 'upload' | 'preview' | 'done'
  const [rows, setRows] = useState([])
  const [errors, setErrors] = useState([])
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState(null) // { inserted, skipped, duplicates }
  const [fileName, setFileName] = useState('')

  function reset() {
    setStep('upload'); setRows([]); setErrors([]); setResult(null); setFileName('')
    if (fileRef.current) fileRef.current.value = ''
  }

  function handleFile(e) {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (ev) => {
      const text = ev.target.result
      const { rows: parsedRows } = parseCSV(text)
      const mapped = parsedRows.map(r => mapRow(r))

      // Validações
      const allErrors = []
      mapped.forEach((r, i) => { allErrors.push(...validateRow(r, i)) })
      setErrors(allErrors)
      setRows(mapped)
      setStep('preview')
    }
    reader.readAsText(file, 'UTF-8')
  }

  async function handleImport() {
    if (!rows.length) return
    setImporting(true)

    // Busca emails já existentes para deduplicar
    const emails = rows.map(r => r.email).filter(Boolean)
    let existingEmails = new Set()
    if (emails.length > 0) {
      const { data: existing } = await supabase
        .from('leads')
        .select('email')
        .in('email', emails)
      for (const r of existing ?? []) existingEmails.add(r.email?.toLowerCase())
    }

    const toInsert = []
    const duplicates = []

    for (const row of rows) {
      if (!row.nome) continue
      if (row.email && existingEmails.has(row.email.toLowerCase())) {
        duplicates.push(row.email)
        continue
      }
      toInsert.push({
        nome: row.nome,
        empresa: row.empresa || null,
        email: row.email || null,
        telefone: row.telefone || null,
        website: row.website || null,
        instagram: row.instagram || null,
        linkedin: row.linkedin || null,
        origem: row.origem || 'Importação CSV',
        temperatura: VALIDOS_TEMP.includes(row.temperatura?.toLowerCase()) ? row.temperatura.toLowerCase() : 'frio',
        status: VALIDOS_STATUS.includes(row.status?.toLowerCase()) ? row.status.toLowerCase() : 'novo',
        pipeline: pipeline ?? 'Principal',
        owner_id: user?.id ?? null,
      })
    }

    let inserted = 0
    if (toInsert.length > 0) {
      // Insere em lotes de 50
      for (let i = 0; i < toInsert.length; i += 50) {
        const batch = toInsert.slice(i, i + 50)
        const { error } = await supabase.from('leads').insert(batch)
        if (!error) inserted += batch.length
      }
    }

    setResult({ inserted, skipped: rows.length - toInsert.length - duplicates.length, duplicates })
    setImporting(false)
    setStep('done')
    onImported?.()
  }

  const hasFatalErrors = errors.length > 0 && rows.filter(r => r.nome).length === 0

  return (
    <Modal
      open={open}
      onClose={() => { reset(); onClose?.() }}
      title="📥 Importar leads via CSV"
      size="lg"
    >
      {step === 'upload' && (
        <div className="space-y-4">
          <p className="text-[13px] text-gray">
            Faça upload de um arquivo <strong className="text-white">.csv</strong> ou <strong className="text-white">.txt</strong> com seus leads.
          </p>

          <div className="border-2 border-dashed border-border rounded-card p-8 text-center hover:border-blue/40 transition-colors">
            <div className="text-3xl mb-3">📄</div>
            <p className="text-[13px] text-gray mb-4">Arraste o arquivo ou clique para selecionar</p>
            <button className="btn-primary text-[12px]" onClick={() => fileRef.current?.click()}>
              Selecionar arquivo
            </button>
            <input ref={fileRef} type="file" accept=".csv,.txt" className="hidden" onChange={handleFile} />
          </div>

          <div className="bg-surface-2 border border-border rounded-input p-3 text-[11px] text-gray space-y-1">
            <div className="font-semibold text-white mb-1">Colunas aceitas (separadas por , ou ;)</div>
            <div><code className="bg-border/50 px-1 rounded">nome</code> obrigatório · <code className="bg-border/50 px-1 rounded">empresa</code> · <code className="bg-border/50 px-1 rounded">email</code> · <code className="bg-border/50 px-1 rounded">telefone</code></div>
            <div><code className="bg-border/50 px-1 rounded">website</code> · <code className="bg-border/50 px-1 rounded">instagram</code> · <code className="bg-border/50 px-1 rounded">linkedin</code> · <code className="bg-border/50 px-1 rounded">origem</code></div>
            <div><code className="bg-border/50 px-1 rounded">temperatura</code> (frio/morno/quente) · <code className="bg-border/50 px-1 rounded">status</code> (novo/contato/proposta…)</div>
          </div>
        </div>
      )}

      {step === 'preview' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-semibold text-[14px]">{fileName}</div>
              <div className="text-[12px] text-gray">
                {rows.filter(r => r.nome).length} leads encontrados
                {errors.length > 0 && <span className="text-yellow ml-2">· {errors.length} avisos</span>}
              </div>
            </div>
            <button className="text-[12px] text-gray hover:text-white" onClick={reset}>↩ Trocar arquivo</button>
          </div>

          {errors.length > 0 && (
            <div className="bg-yellow/10 border border-yellow/30 rounded-input p-3 max-h-24 overflow-y-auto">
              {errors.map((e, i) => <div key={i} className="text-[11px] text-yellow">{e}</div>)}
            </div>
          )}

          {/* Preview table */}
          <div className="overflow-x-auto max-h-52 border border-border rounded-input">
            <table className="w-full text-[11px]">
              <thead className="bg-surface-2 sticky top-0">
                <tr>
                  {['nome','empresa','email','telefone','temperatura','status'].map(h => (
                    <th key={h} className="text-left px-3 py-2 text-gray label-uppercase font-normal">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 20).filter(r => r.nome).map((r, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-3 py-1.5 font-medium">{r.nome}</td>
                    <td className="px-3 py-1.5 text-gray">{r.empresa ?? '—'}</td>
                    <td className="px-3 py-1.5 text-gray">{r.email ?? '—'}</td>
                    <td className="px-3 py-1.5 text-gray">{r.telefone ?? '—'}</td>
                    <td className="px-3 py-1.5 text-gray">{r.temperatura ?? 'frio'}</td>
                    <td className="px-3 py-1.5 text-gray">{r.status ?? 'novo'}</td>
                  </tr>
                ))}
                {rows.length > 20 && (
                  <tr><td colSpan="6" className="px-3 py-2 text-center text-gray text-[11px]">
                    + {rows.length - 20} linhas não exibidas na pré-visualização
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex gap-2 justify-end">
            <button className="btn-secondary" onClick={() => { reset(); onClose?.() }}>Cancelar</button>
            <button
              className="btn-primary"
              onClick={handleImport}
              disabled={importing || hasFatalErrors || rows.filter(r => r.nome).length === 0}
            >
              {importing ? 'Importando…' : `Importar ${rows.filter(r => r.nome).length} leads`}
            </button>
          </div>
        </div>
      )}

      {step === 'done' && result && (
        <div className="space-y-4 text-center py-4">
          <div className="text-4xl">{result.inserted > 0 ? '🎉' : '⚠️'}</div>
          <div className="font-display font-bold text-lg">
            {result.inserted > 0 ? 'Importação concluída!' : 'Nenhum lead importado'}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-green/10 border border-green/30 rounded-card p-3">
              <div className="text-2xl font-bold text-green">{result.inserted}</div>
              <div className="text-[11px] text-gray">Importados</div>
            </div>
            <div className="bg-yellow/10 border border-yellow/30 rounded-card p-3">
              <div className="text-2xl font-bold text-yellow">{result.duplicates?.length ?? 0}</div>
              <div className="text-[11px] text-gray">Duplicados (ignorados)</div>
            </div>
            <div className="bg-surface-2 border border-border rounded-card p-3">
              <div className="text-2xl font-bold text-gray">{result.skipped}</div>
              <div className="text-[11px] text-gray">Inválidos (ignorados)</div>
            </div>
          </div>
          {result.duplicates?.length > 0 && (
            <div className="text-[11px] text-gray">
              Emails duplicados: {result.duplicates.join(', ')}
            </div>
          )}
          <button className="btn-primary" onClick={() => { reset(); onClose?.() }}>Fechar</button>
        </div>
      )}
    </Modal>
  )
}
