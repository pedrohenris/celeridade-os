// Monta o link do WhatsApp Web já com a conversa aberta e a mensagem do nicho
// pré-preenchida (nome do lead, cidade e nome do vendedor). Usado no botão de
// WhatsApp do lead pra facilitar o primeiro contato no cold outreach.

const primeiroNome = (s) => String(s || '').trim().split(/\s+/)[0] || ''

// Detecta o nicho do lead. Os leads de prospecção têm origem
// "Google Maps · <setor> · <cidade>"; também tenta campos livres.
export function nichoDeLead(lead) {
  const t = `${lead?.origem || ''} ${lead?.segmento || ''} ${lead?.nicho || ''} ${lead?.empresa || ''}`.toLowerCase()
  if (/odonto|est[ée]tic|cl[íi]nic|dentist|dental/.test(t)) return 'clinica'
  if (/imobili|corretor|im[óo]ve/.test(t)) return 'imobiliaria'
  if (/contabil|cont[áa]bil|contador/.test(t)) return 'contabilidade'
  return null
}

// Cidade a partir do origem "Google Maps · setor · cidade" (fallback: campo cidade)
export function cidadeDeLead(lead) {
  const parts = String(lead?.origem || '').split('·').map((x) => x.trim()).filter(Boolean)
  if (parts.length >= 3) return parts[2]
  return lead?.cidade || ''
}

// Corpo da mensagem por nicho (posicionamento: solução que potencializa + memória organizacional)
function corpoPorNicho(nicho, cidade) {
  const de = cidade ? ` de ${cidade}` : ''
  switch (nicho) {
    case 'clinica':
      return `Trabalho com clínicas${de} tirando o no-show e a confirmação manual da frente com IA — a gente cria uma solução que potencializa o dia a dia e constrói a base de uma memória organizacional pra decisões melhores, em 5 dias.`
    case 'imobiliaria':
      return `Ajudo imobiliárias${de} a não perder lead pago que esfria — uma solução de IA que potencializa o comercial (responde na hora, follow-up que não escapa) e constrói a base de uma memória organizacional pra estratégia, em 5 dias.`
    case 'contabilidade':
      return `Ajudo contabilidades${de} a parar de perder tempo com documento e digitação manual — uma solução de IA que potencializa o time e constrói a base de uma memória organizacional pra decisões melhores, em 5 dias.`
    default:
      return `A gente cria soluções de IA que potencializam o dia a dia da sua operação e constroem a base de uma memória organizacional pra decisões e estratégias melhores — em 5 dias.`
  }
}

// Mensagem completa, pronta pra enviar
export function mensagemWhatsappLead(lead, { seuNome } = {}) {
  const nome = String(lead?.nome || '').trim()
  const eu = primeiroNome(seuNome)
  const assinatura = eu ? `Aqui é o ${eu}, da AI Start` : 'Aqui é da AI Start'
  const confirma = nome ? ` Falo com a ${nome}?` : ''
  const corpo = corpoPorNicho(nichoDeLead(lead), cidadeDeLead(lead))
  return `Oi! Tudo bem? 😊 ${assinatura} — parceiros oficiais da Anthropic (a criadora do Claude).${confirma} ${corpo} Posso te mostrar em 15 min como ficaria aí? Tô com um valor de fundação esse mês 👊`
}

// Número no formato do WhatsApp: só dígitos, com DDI 55.
export function numeroWhatsapp(lead) {
  const raw = lead?.whatsapp || lead?.telefone
  if (!raw) return null
  const digits = String(raw).replace(/\D/g, '')
  if (digits.length < 10) return null
  return digits.startsWith('55') ? digits : `55${digits}`
}

// URL do WhatsApp Web com conversa aberta + mensagem preenchida.
export function whatsappWebUrl(lead, { seuNome } = {}) {
  const phone = numeroWhatsapp(lead)
  if (!phone) return null
  const text = encodeURIComponent(mensagemWhatsappLead(lead, { seuNome }))
  return `https://web.whatsapp.com/send?phone=${phone}&text=${text}`
}

// Deep link do APP do WhatsApp (desktop/mobile) — abre instantâneo se instalado.
export function whatsappNativeUrl(lead, opts = {}) {
  const phone = numeroWhatsapp(lead)
  if (!phone) return null
  const text = encodeURIComponent(mensagemWhatsappLead(lead, opts))
  return `whatsapp://send?phone=${phone}&text=${text}`
}

// Abre o WhatsApp PRIORIZANDO o app do desktop (whatsapp://). Se o app não
// estiver instalado (nada abre em ~1,8s), cai automaticamente pro WhatsApp Web.
export function abrirWhatsappLead(lead, opts = {}) {
  const nativeUrl = whatsappNativeUrl(lead, opts)
  const webUrl = whatsappWebUrl(lead, opts)
  if (!nativeUrl) {
    if (webUrl) window.open(webUrl, '_blank', 'noopener,noreferrer')
    return
  }
  let done = false
  const finish = () => {
    if (done) return
    done = true
    clearTimeout(timer)
    window.removeEventListener('blur', onLeave)
    document.removeEventListener('visibilitychange', onLeave)
  }
  // O app abriu e tirou o foco do navegador → cancela o fallback web.
  const onLeave = () => {
    if (document.visibilityState === 'hidden' || !document.hasFocus()) finish()
  }
  const timer = setTimeout(() => {
    finish()
    if (webUrl) window.open(webUrl, '_blank', 'noopener,noreferrer')
  }, 1800)
  window.addEventListener('blur', onLeave)
  document.addEventListener('visibilitychange', onLeave)
  // Dispara o protocolo do app via clique num link temporário (mais seguro que location.href).
  const a = document.createElement('a')
  a.href = nativeUrl
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  a.remove()
}
