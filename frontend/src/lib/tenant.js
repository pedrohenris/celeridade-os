/**
 * tenant.js — cache do empresa_id do usuário logado (alimentado pelo useAuth).
 * Usado para prefixar caminhos do Storage por empresa, fora de contexto de hook.
 */
let _empresaId = null

export function setEmpresaId(id) { _empresaId = id ?? null }
export function getEmpresaId() { return _empresaId }

/** Monta um caminho de Storage isolado por empresa: {empresa_id}/parte1/parte2... */
export function tenantPath(...parts) {
  return [_empresaId, ...parts].filter(Boolean).join('/')
}
