import { useState } from 'react'

// ==============================================================================
// Estratégia Comercial — Julho de 2026
// Página interna, aberta a todo o time (sem dados sigilosos). Ícones em SVG, sem emojis.
// Conteúdo: playbook de prospecção por segmento (leads frios por IA). Oferta: Growth Tech R$13.800.
// ==============================================================================

const SEGMENTS = [
  {
    "id": "consorcio",
    "nome": "Corretoras de Consórcio",
    "sub": "alavancagem patrimonial",
    "accent": "blue",
    "icon": "briefcase",
    "tagline": "Você vende uma tese patrimonial de anos, mas sua operação esquece o cliente em 48h — e quando o corretor sai, a carteira vai junto. O Celeridade é a memória que fica na empresa.",
    "icp": "Corretora/escritório de consórcio com 5 a 40 consultores que posiciona consórcio como alavancagem patrimonial (lance embutido, capital de giro via carta, montagem de patrimônio imobiliário/veicular) — NÃO como \"compra parcelada\". Sinais de operação real: rodando tráfego pago (aparece na Biblioteca de Anúncios do Meta), Instagram/YouTube com conteúdo de lance/contemplação/estratégia de grupo, site com simulador/captura de lead, time visível (fotos, vagas de \"consultor comercial\"), vínculo com administradora(s) — trabalham como representante/comercial autorizado de Embracon, Porto, Rodobens, HS, Servopa, Âncora, Canopus, Yamaha, Magalu, etc. (a corretora NÃO administra o grupo; ela vende cotas da administradora e vive de comissão sobre o crédito). Fora do ICP: PN/representante autônomo solo sem estrutura; quem só posta link de simulação sem time comercial.",
    "porque_fit": "Consórcio de alavancagem é venda relacional, comissionada e de ciclo longo: o cliente compra uma tese patrimonial que amadurece em meses/anos e passa por múltiplos toques — simulação, objeção do lance (embutido vs. próprio), estratégia pra contemplar, contemplação, uso da carta e recompra de nova cota. Cada lead pago é caro e cada consultor carrega na cabeça o objetivo financeiro do cliente. O ativo real da corretora não é a cota (essa é da administradora) — é o histórico e o objetivo de cada cliente e a relação que gera recompra e indicação. Quando o corretor sai, esse ativo vaza com ele, e como a comissão da corretora se concentra na venda inicial da cota, perder a base de recompra/indicação dói direto no faturamento. O Celeridade não é \"mais um CRM\": é a Memória Organizacional que registra objetivo patrimonial, histórico de simulações, status de grupo/assembleia/contemplação e próximos passos — e fica NA EMPRESA. É o \"operação que não esquece\" que esse negócio precisa e nunca teve.",
    "dores": [
      "Lead pago que esfria: o consultor não faz follow-up estruturado e o lead que custou R$40-120 no tráfego morre no WhatsApp sem ninguém retomar — CAC jogado fora todo mês, e no consórcio o ciclo longo faz o lead precisar de 5-8 toques antes de fechar",
      "Corretor-estrela sai e leva a carteira: quando um top performer pede as contas (ou monta a própria corretora), some o histórico, os objetivos e o relacionamento de dezenas de clientes — e junto vai a recompra e a indicação, que é onde o LTV do consórcio realmente está",
      "Recompra na contemplação perdida: ninguém registrou que o cliente queria a segunda carta pra fechar o imóvel de renda, então quando ele contempla (o momento de maior propensão a comprar de novo) a corretora não está lá — deixa o upsell na mesa",
      "Cliente contemplado abandonado no pós-venda: contemplação por sorteio/lance, uso da carta e liberação do crédito não têm acompanhamento sistemático; cliente que não é trabalhado no pico de satisfação não vira recompra nem indicação",
      "Dependência da cabeça do corretor: cada consultor tem seu 'sistema' (planilha, caderno, WhatsApp pessoal), então o dono não enxerga o pipeline real nem consegue cobrar cadência sobre lead pago",
      "Pipeline invisível pro dono: previsão de fechamento é 'achismo' do corretor; sem estágio padronizado (lead → simulação → objeção do lance → proposta → adesão), o dono não sabe quantas cotas fecham no mês nem onde o funil trava"
    ],
    "gatilho": "Perda concreta e recente: (1) um corretor-estrela saiu (ou ameaçou sair) levando carteira; (2) o dono viu o CAC subir e a conversão de lead cair por follow-up furado, queimando orçamento de tráfego; (3) acabou de escalar time (contratou 3-5 consultores) e a operação virou caos sem padrão; ou (4) fim de mês/campanha da administradora batendo na trave e o dono descobrindo que dezenas de leads pagos ficaram sem toque. Gatilho sazonal específico: início de ano e datas de campanha das administradoras (quando o volume de lead pago sobe) expõem o gargalo de follow-up.",
    "decisor": "Dono/sócio da corretora ou head/gerente comercial. Público de VENDAS — extrovertido, ativo no Instagram, responde DM rápido, gosta de conversa direta e de número. Costuma ser a própria cara do marketing (aparece nos Reels), então é altamente acessível. Está no Instagram (principal) e no WhatsApp; LinkedIn é secundário e nem sempre ativo. Não delega decisão de ferramenta comercial — ele é o dono da dor e fecha na hora se enxergar ROI.",
    "fonte": [
      "Biblioteca de Anúncios do Meta (facebook.com/ads/library) filtrando 'consórcio', 'alavancagem patrimonial', 'carta de crédito', 'contemplação', 'lance embutido' — quem paga tráfego = tem operação e orçamento; captura nome da página + link do site/perfil",
      "Instagram: hashtags #consorciocontemplado #alavancagempatrimonial #consorcioimobiliario #cartadecredito #lanceembutido e bios que se descrevem como 'especialista em consórcio/patrimônio'; o número de WhatsApp quase sempre está na bio",
      "Diretórios de representantes das administradoras: páginas 'encontre um representante/ponto de venda' de Embracon, Porto, Rodobens, HS, Servopa, Canopus, Âncora — dão razão social, cidade e telefone público (mas raramente o decisor direto; enriquecer depois)",
      "YouTube: canais de educação em consórcio/patrimônio com CTA pra corretora — indica operação madura com máquina de conteúdo",
      "Google Maps: 'escritório de consórcio / consultoria patrimonial' por cidade — dá razão social, telefone da recepção e reviews (volume de reviews ≈ volume de operação)"
    ],
    "canal_mix": "Instagram DM PRIMEIRO — o decisor vive lá, faz o próprio marketing e responde em horas. Em seguida WhatsApp (número quase sempre na bio/site), que é o canal de trabalho real desse público. LinkedIn só como reforço quando o perfil está ativo (muitas vezes não está). Cold call/ponte da recepção funciona porque é gente de telefone, mas entra depois do toque social. E-mail é o canal MAIS FRACO: dono de corretora de vendas não trabalha inbox — e-mail serve só pra formalizar/mandar proposta, nunca pra abrir. Ordem: IG DM → WhatsApp → cold call/ponte → LinkedIn (reforço) → e-mail (proposta) → breakup.",
    "cadencia": [
      "Inverter o D0 padrão: começar por Instagram DM (não LinkedIn) — é onde esse decisor responde em horas, não dias",
      "D0-D2: DM no IG precedida de comentário genuíno num Reel recente dele (aquecer antes de pedir); se abrir, puxa pro WhatsApp na hora",
      "D3-D5: WhatsApp com áudio curto — esse público consome e responde áudio melhor que texto",
      "D6-D8: cold call/ponte na recepção citando 'falei com o [dono] no direct' + LinkedIn como reforço se ativo",
      "E-mail só a partir do D9 e só pra formalizar/mandar proposta, nunca como primeiro toque",
      "Encurtar a janela: breakup no D10-D12, não D14 — quem não respondeu em 10 dias de multicanal social não vai responder",
      "No breakup, usar prova social de outra corretora/operação de vendas comissionadas (peer real, não case genérico)"
    ],
    "script_abertura": "DM Instagram: \"Fala [nome], acompanhei uns conteúdos seus sobre consórcio como alavancagem — dos poucos que explica lance embutido sem enrolar. Pergunta de dono pra dono: se seu melhor consultor saísse amanhã, o histórico e o objetivo dos clientes dele ficavam com você ou iam embora junto? A gente montou uma memória da operação que segura essa carteira na empresa e faz o follow-up dos leads pagos não morrer no WhatsApp. Te mostro em 15 min como fica com a sua operação?\"\n\nWhatsApp (áudio/texto curto): \"[nome], aqui é a Letícia da AI Start. Vi que vocês rodam bastante tráfego pra consórcio. A dor que mais escuto de corretora é lead pago que esfria por follow-up furado e carteira que vaza quando corretor sai — e no consórcio isso mata a recompra na contemplação, que é onde tá o dinheiro. A gente resolve os dois com uma memória da operação. Te mando um exemplo rápido do seu caso?\"",
    "script_ponte": "Recepção/secretária: \"Oi, tudo bem? Aqui é a Letícia da AI Start. Já falei com o [nome do dono/sócio] no direct do Instagram sobre segurar a carteira quando um consultor sai — ele pediu pra eu ligar e alinhar 15 minutos. Ele consegue falar agora ou prefere no fim da tarde? É sobre não perder os leads de tráfego que vocês pagam.\" Se travar: \"pode falar pra ele que é sobre o follow-up dos leads pagos que estão esfriando — ele vai querer ouvir 2 minutos\". (Ancorar no contato social prévio + na dor de dono desarma o gatekeeper.)",
    "filtro": [
      "Vocês têm quantos consultores hoje, e cada um usa o próprio jeito (planilha/WhatsApp pessoal) ou existe um sistema único da corretora? (operação real + time + dor de padrão)",
      "Você (dono/head) topa colocar a operação numa memória central e cobrar cadência por ali, ou o time resiste a mudar de ferramenta? (sponsor + disposição a mudar)",
      "Quando um corretor sai ou um lead pago esfria, vocês perdem o histórico e a recompra desse cliente — isso já aconteceu e custou quanto de comissão futura? (dor concreta: carteira vazando / recompra perdida)",
      "Quanto vocês gastam de tráfego por mês e quantos leads chegam sem receber follow-up? Se recuperássemos X% desses, o R$13.800 se paga? (ticket + ROI ancorado no CAC)"
    ],
    "desqualificar": [
      "Representante autônomo solo (PN sem equipe) — não tem folha pra sustentar o ticket, e a dor de 'carteira vazando' não existe sem time",
      "Corretora que só vende cota transacional barata sem posicionamento de alavancagem/relacional — ciclo curto, pouca necessidade de memória de longo prazo e de recompra",
      "Quem não roda tráfego nem tem captação estruturada (só indicação boca a boca) — sem dor de CAC/lead esfriando",
      "Dono que joga 100% a decisão pro 'sobrinho de TI' e não é o dono da dor comercial — sem sponsor real",
      "Operação recém-aberta (1-2 pessoas, sem faturamento recorrente de comissão) — não cabe no ticket e não tem histórico pra proteger"
    ],
    "ticket_fit": "Paga R$13.800 (Growth Tech): corretora com 5+ consultores, tráfego pago rodando e comissão recorrente — onde perder UMA carteira de corretor ou queimar um mês de CAC já supera esse valor, então o ROI é óbvio e o Growth Tech se paga rápido. NÃO é o alvo: representante autônomo solo, corretora recém-aberta sem folha, ou quem opera só por indicação sem custo de aquisição.",
    "metrica_ancora": "Duas âncoras que abrem porta em número, não em promessa: (1) % de leads pagos sem follow-up / que esfriam — traduz direto em CAC queimado (\"vocês pagam R$X por lead e Y% morre sem toque = R$Z jogados fora/mês\"); (2) recompra/indicação perdida por corretor que sai — quantos clientes e quanto de comissão futura estão presos na cabeça de um único consultor que pode ir embora. No consórcio a segunda âncora pesa mais, porque o LTV está na recompra na contemplação, não na venda inicial.",
    "meta_mes": "Segmento de resposta rápida e decisor acessível, o que compensa a base menor. Estimativa realista no mês: ~120-150 corretoras identificadas (Biblioteca de Anúncios + Instagram + diretórios de administradoras) → ~40-50 leads trabalhados na cadência (2 SDRs) → ~15-20 qualificados (dono acessível + dor de carteira/CAC + roda tráfego) → 6-9 diagnósticos/demos agendados → 2-3 vendas fechadas no mês. Como é um dos segmentos de maior fit para 'operação que não esquece', deve puxar cerca de 1/3 da META de 8 vendas."
  },
  {
    "id": "clinicas",
    "nome": "Clínicas médicas particulares",
    "sub": "que aceitam convênio · fonte: rede credenciada",
    "accent": "teal",
    "icon": "clinic",
    "tagline": "Entrar pelo horário de médico que evapora (no-show) e pelo paciente que devia voltar e sumiu (recall), e vender a clínica que não esquece — memória do paciente e da operação fora da cabeça da secretária. Faturamento/glosa é dor que a gente organiza no processo, NÃO software de TISS: não prometer o que não entrega.",
    "icp": "Clínica de especialidade com 2 a 8 médicos que atende convênio (por isso está na rede credenciada), tem recepção própria e agenda cheia com RETORNO recorrente de paciente. Sweet spot pelo modelo de retorno: dermato, ortopedia, oftalmo, ginecologia, cardio, endócrino, psiquiatria/psicologia, fisio/reabilitação, odonto de alto padrão. Sinais de operação real: aparece em 2+ redes credenciadas, perfil Doctoralia/BoaConsulta com avaliações dos últimos 60 dias (fluxo vivo), Instagram postando, site ou página de agendamento própria, telefone comercial que atende. O que MOVE o ICP não é o convênio em si — é ter volume de agenda e retorno grande o bastante para o no-show e o recall perdido custarem caro.",
    "porque_fit": "A clínica de convênio vive de coisas que hoje moram na cabeça de uma pessoa e que a Memória Organizacional transforma em ativo da clínica: (1) o histórico da relação com o paciente (o que ficou pendente, quando volta, qual convênio, preferência do médico) — se a secretária sai ou falta, a clínica fica cega; (2) o RETORNO de paciente que devia ter sido chamado e não foi — receita recorrente que evapora sem ninguém ver; (3) o no-show, que queima o insumo mais caro da clínica (hora de médico) porque ninguém confirma/lembra e ninguém puxa alguém da fila para a vaga; (4) o WhatsApp caótico onde paciente fica sem resposta e vai para o concorrente. IMPORTANTE para não furar no diagnóstico: Celeridade NÃO é sistema de faturamento/TISS nem recupera glosa automaticamente — a gente organiza o PROCESSO e a memória em volta do faturamento (prazo de recurso não esquecido, conferência com processo), mas quem emite guia/fatura continua sendo o sistema deles. Vender memória + no-show + recall + WhatsApp organizado; tratar glosa como dor de processo, não como feature de billing.",
    "dores": [
      "No-show sem fila de reposição: paciente não aparece e não avisa, a vaga fica vazia porque ninguém puxa outro paciente para o buraco — hora de médico perdida que não volta",
      "Recall morto: o paciente que devia voltar em 3/6 meses (revisão, retorno pós-procedimento, exame de controle) some porque ninguém tem a lista nem foi lembrar — receita recorrente vazando todo mês",
      "Conhecimento da operação preso na secretária: qual convênio, o que ficou pendente, o que o médico prefere, quem já reclamou — se ela tira férias, adoece ou pede demissão, a clínica trava",
      "WhatsApp da clínica num número só para tudo (agendar, remarcar, confirmar, dúvida de convênio, resultado): mensagem se perde, paciente fica sem resposta e agenda no concorrente",
      "Faturamento de convênio sem processo que lembra prazo: recurso de glosa que perde o prazo, repasse que ninguém confere contra o que foi atendido — dinheiro parado por falta de acompanhamento, não por falta de sistema",
      "Troca de recepcionista = reinício do zero: cada saída leva embora o histórico e a clínica reonboarda na marra"
    ],
    "gatilho": "Evento que expõe a fragilidade de 'tudo na cabeça de uma pessoa': a secretária pediu demissão, entrou de férias ou está de atestado e a operação virou caos; o médico reclamou de horário vazio depois de uma semana de faltas; a clínica contratou mais um médico / abriu segunda sala e a operação manual não escalou; um repasse de convênio veio abaixo do esperado e ninguém soube explicar de imediato; troca recente de recepcionista (o conhecimento foi junto). Épocas boas: fechamento de mês (dor de faturamento fresca) e janeiro (planejamento do ano, agenda mais leve para conversar).",
    "decisor": "Médico-dono (clínicas menores) ou administrador/gestor da clínica (porte médio — muitas vezes cônjuge, familiar ou sócio-administrador; é o mais fácil de pegar e quem sente a dor operacional). Praticamente ausente do LinkedIn — está dentro da clínica atendendo ou tocando o operacional. A recepção é o filtro obrigatório. Janela para o dono: início da manhã antes do 1º paciente, horário de almoço ou fim do expediente. Nunca no meio da agenda cheia.",
    "fonte": [
      "Busca de rede credenciada nos sites das operadoras (Amil, SulAmérica, Bradesco Saúde, Unimed) por cidade + especialidade: nome da clínica, especialidade, endereço, telefone comercial público",
      "Doctoralia e BoaConsulta: nome do profissional/clínica, especialidade, endereço, avaliações — usar a data das avaliações para filtrar operação viva (avaliações recentes = fluxo real; perfil parado = descartar)",
      "Google Maps/Perfil da Empresa: telefone, site, horário, volume e recência de avaliações — confirma que a clínica funciona e cruza com o número de agendamento",
      "Instagram da clínica: WhatsApp na bio, nome do responsável às vezes visível, e prova de que há alguém cuidando do digital (porta de entrada secundária)",
      "Site da clínica / página 'quem somos': nomes dos sócios e do administrador, e-mail e WhatsApp direto",
      "Enriquecer depois: cruzar CNPJ para porte/sócios, achar o NOME do dono/administrador para furar a ponte da recepção, e estimar nº de médicos/salas para dimensionar o ticket. NUNCA coletar dado de paciente — só contato público de negócio (LGPD)."
    ],
    "canal_mix": "Ordem invertida em relação ao padrão porque o decisor NÃO vive no LinkedIn. (1) WhatsApp comercial da clínica é o canal principal — é onde a clínica já opera e responde na hora; mas quem lê primeiro é a recepção, então a abertura tem que ganhar a secretária como ponte (aliviar a carga DELA), não pedir venda. (2) Cold call nas janelas certas (antes do 1º paciente / almoço / fim do dia) para pedir a ponte com o dono/administrador. (3) Instagram DM da clínica como aquecimento secundário (respondem DM rápido). (4) E-mail comercial só como reforço/'me manda por escrito'. LinkedIn é último recurso, apenas se o administrador tiver perfil — não é onde essa venda acontece.",
    "cadencia": [
      "D0 — WhatsApp comercial da clínica (não LinkedIn): abertura curta que ganha a recepção como ponte, ancorada em horário vazio (no-show) e paciente que sumiu (recall), pedindo só 15 min com o dono/administrador. Se a clínica for forte no Instagram, espelhar em DM.",
      "D2 — Cold call na janela certa (antes do 1º paciente / almoço / fim do expediente): se cair na recepção, usar o script de ponte e pedir NOME do decisor + melhor horário, não pitchar.",
      "D3 — E-mail comercial curto com 1 número forte de no-show/hora de médico salva + 1 case do setor saúde; deixa por escrito porque o médico gosta de ler no tempo dele.",
      "D5 — Retorno no WhatsApp citando a dor específica mais provável daquela clínica (agenda cheia de especialidade = no-show dói; muito retorno = recall perdido dói), com prova social de saúde.",
      "D7-D8 — Segunda ponte por telefone citando o dono/administrador pelo NOME (já enriquecido) para furar o filtro da recepção.",
      "D10 — Fechamento de conversa: oferecer diagnóstico gratuito de 30 min com o Vinícius, sem compromisso, focado em agenda (no-show + recall) e organização da operação.",
      "D14 — Breakup respeitoso ('paro de insistir, deixo o convite aberto') + nutrição: seguir/comentar o Instagram da clínica e mandar conteúdo útil de vez em quando. Nunca insistir em dia de agenda cheia."
    ],
    "script_abertura": "Oi, é da recepção da [Clínica X]? Aqui é a Letícia. Não é sobre paciente nem convênio, pode ficar tranquila — é rápido pro Dr(a). [nome] ou pra quem cuida da gestão. A gente ajuda clínicas de convênio com duas dores que doem no caixa: o horário do médico que fica vazio quando o paciente falta e não avisa, e o paciente que devia voltar pra revisão e some porque ninguém foi lembrar. E o principal: isso deixa de depender de ficar tudo na cabeça de uma pessoa aí. Consigo 15 minutinhos com quem decide isso? Melhor antes do primeiro paciente ou no fim do dia?",
    "script_ponte": "Para a recepção (o filtro), tratando como aliada: \"Oi, tudo bem? Olha, eu sei que é você que segura a operação aí — e é meio disso que eu queria falar. Não vou te tomar tempo nem vender nada agora. A gente trabalha com clínicas de convênio pra TIRAR da sua cabeça o que hoje só você lembra: quem tem que voltar pra revisão, o que ficou pendente com cada paciente, confirmação de agenda. É pra te ajudar, não pra te substituir — quando você tira férias, a clínica não pode parar. Quem decide esse tipo de coisa aí, o Dr(a). [nome] ou tem um(a) administrador(a)? E qual o melhor horário de falar com essa pessoa sem atrapalhar a agenda?\" Regra: aliviar a carga dela, nunca tratá-la como obstáculo. Sair com o NOME do decisor e a MELHOR JANELA. Se ela disser 'manda por WhatsApp', aceitar e confirmar o contato direto do decisor.",
    "filtro": [
      "A clínica tem operação real — recepção própria e agenda de vários médicos/horários com retorno de paciente? (se é médico sozinho sem estrutura, o fit cai)",
      "Consigo falar com quem decide (médico-dono ou administrador) e essa pessoa admite que hoje depende demais de uma pessoa / de planilha / da memória da secretária?",
      "O jeito atual já falhou de forma concreta — secretária saiu e levou o conhecimento, paciente de retorno que sumiu, WhatsApp que perdeu gente, agenda que não conversa com nada?",
      "A dor tem tamanho de dinheiro — quanto de hora de médico se perde por mês com no-show e quanto de retorno recorrente está vazando? Cabe no ticket com ROI claro em 1-2 meses?"
    ],
    "desqualificar": [
      "Médico autônomo sozinho, sem recepção e sem estrutura — não há operação para dar memória; fit e ticket não fecham",
      "Clínica de baixo fluxo e sem retorno recorrente — sem no-show relevante e sem recall, os dois ângulos fortes somem",
      "Franquia ou clínica de rede grande com sistema e decisão centralizados na matriz — o dono local não decide; descartar ou remapear para a matriz",
      "Perfil claramente inativo/fantasma no diretório: sem avaliações recentes, telefone que não atende, endereço genérico",
      "Decisor que só quer 'sistema de faturamento/TISS mais barato' — NÃO é o que a gente faz; não empurrar Celeridade como billing só para fechar, o diagnóstico vai furar",
      "Quem pede só preço no primeiro contato e some quando você propõe os 15 min de diagnóstico — sem diagnóstico, sem proposta"
    ],
    "ticket_fit": "Paga R$13.800 (Growth Tech) a clínica com 3+ médicos, agenda cheia e retorno recorrente, onde derrubar o no-show e recuperar recall se paga em 1-2 meses de hora de médico salva. Regra de bolso: se a clínica perde algumas horas de médico por semana com faltas + tem lista de retorno que ninguém trabalha, o ticket fecha fácil. NÃO paga: médico autônomo sem estrutura, consultório de baixo fluxo, ou dono que trata a clínica como bico.",
    "metrica_ancora": "Métrica que abre porta e prova ROI, na ordem de credibilidade: (1) % de no-show × valor da consulta × horários/mês = R$ de hora de médico perdida que não volta — abrir sempre por 'Quantas horas de médico vocês perdem por mês com paciente que falta e não avisa?'. (2) Nº de pacientes que deviam voltar (revisão/retorno) e não foram chamados × ticket médio = receita recorrente vazando — 'De cada 10 pacientes que deviam voltar em 6 meses, quantos vocês conseguem trazer de volta hoje?'. Complementar, sem prometer software de billing: dias de atraso no repasse e recursos de glosa perdidos por prazo — enquadrar como 'quanto disso escapa por falta de alguém acompanhando o prazo', não como recuperação automática.",
    "meta_mes": "Com 2 SDRs e cadência D0-D14, ~350-450 clínicas trabalhadas no mês (extração + enriquecimento via diretórios de convênio). Funil realista do segmento (topo frio, decisor difícil, ponte obrigatória da recepção): ~30-40% de conexão real com o decisor (~120-160 conversas) → ~18-22% dessas qualificadas com dor+sponsor+ROI (~28-35 leads qualificados) → ~15-22 diagnósticos agendados com o Vinícius no mês. Ancorado no ângulo forte de no-show/recall (que encurta a objeção de ROI), este segmento deve entregar de forma saudável 3-5 vendas isoladas dentro da meta de 8 (super 13) do mês."
  }
]

const ACC = {
  blue: { hex: '#2222FF', soft: 'rgba(34,34,255,0.06)', ring: 'rgba(34,34,255,0.16)', chip: 'bg-blue/10 text-blue' },
  teal: { hex: '#0E9A8B', soft: 'rgba(20,184,166,0.09)', ring: 'rgba(20,184,166,0.18)', chip: 'bg-teal/10 text-teal' },
}

function Ic({ n, className = 'w-[18px] h-[18px] shrink-0' }) {
  const s = (c) => (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{c}</svg>
  )
  switch (n) {
    case 'target':   return s(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="0.6" fill="currentColor" /></>)
    case 'layers':   return s(<><path d="M12 2 2 7l10 5 10-5-10-5Z" /><path d="M2 17l10 5 10-5" /><path d="M2 12l10 5 10-5" /></>)
    case 'alert':    return s(<><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h16.9a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></>)
    case 'user':     return s(<><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>)
    case 'phone':    return s(<><rect x="5" y="2" width="14" height="20" rx="2.5" /><path d="M12 18h.01" /></>)
    case 'zap':      return s(<><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z" /></>)
    case 'search':   return s(<><circle cx="11" cy="11" r="7" /><path d="m21 21-4.3-4.3" /></>)
    case 'route':    return s(<><circle cx="6" cy="19" r="2.5" /><circle cx="18" cy="5" r="2.5" /><path d="M8.5 19H15a4 4 0 0 0 0-8H9a4 4 0 0 1 0-8h6.5" /></>)
    case 'chat':     return s(<><path d="M21 15a2 2 0 0 1-2 2H8l-4 4V5a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2Z" /></>)
    case 'check':    return s(<><path d="M22 11.1V12a10 10 0 1 1-5.9-9.1" /><path d="m8.5 11.5 3 3L22 4.5" /></>)
    case 'xcircle':  return s(<><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6M9 9l6 6" /></>)
    case 'dollar':   return s(<><path d="M12 1.5v21" /><path d="M17 5.5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></>)
    case 'chart':    return s(<><path d="M3 3v18h18" /><rect x="7" y="11" width="3" height="7" rx="0.5" /><rect x="12" y="7" width="3" height="11" rx="0.5" /><rect x="17" y="4" width="3" height="14" rx="0.5" /></>)
    case 'flag':     return s(<><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1Z" /><path d="M4 22V4" /></>)
    case 'compass':  return s(<><circle cx="12" cy="12" r="10" /><path d="m16.2 7.8-2.9 6.4-6.4 2.9 2.9-6.4 6.4-2.9Z" /></>)
    case 'clinic':   return s(<><path d="M8 2h8M12 2v4M5 8h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z" /><path d="M12 12v4M10 14h4" /></>)
    case 'briefcase':return s(<><rect x="2" y="7" width="20" height="14" rx="2.5" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" /></>)
    case 'shield':   return s(<><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /><path d="m9 12 2 2 4-4" /></>)
    case 'info':     return s(<><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></>)
    case 'scale':    return s(<><path d="M12 3v18M7 21h10M5 7l14-2" /><path d="M5 7 2.5 13a3 3 0 0 0 5 0L5 7ZM19 5l-2.5 6a3 3 0 0 0 5 0L19 5Z" /></>)
    default: return null
  }
}

function SecTitle({ icon, children, hint }) {
  return (
    <div className="flex items-center gap-2.5 mb-3 mt-1">
      <span className="w-8 h-8 rounded-[10px] grid place-items-center bg-blue/10 text-blue"><Ic n={icon} /></span>
      <h3 className="font-display font-bold text-[15px]">{children}</h3>
      {hint && <span className="text-[11px] text-gray font-medium ml-1">{hint}</span>}
    </div>
  )
}

function Bullets({ items, dotClass = 'bg-blue' }) {
  return (
    <ul className="space-y-2">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2.5 text-[13.5px] leading-relaxed text-[#33343f]">
          <span className={'mt-[7px] w-[7px] h-[7px] rounded-[2px] shrink-0 ' + dotClass} />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}

function ScriptBox({ title, body }) {
  return (
    <div className="rounded-card overflow-hidden border border-[#23243a]">
      <div className="flex items-center gap-2 px-4 py-2.5" style={{ background: '#191a30' }}>
        <span className="text-yellow"><Ic n="chat" className="w-[15px] h-[15px]" /></span>
        <span className="text-[11px] font-bold tracking-wider uppercase text-yellow">{title}</span>
      </div>
      <div className="px-4 py-3.5 text-[12.8px] leading-relaxed whitespace-pre-line" style={{ background: '#0f1020', color: '#dfe0f0' }}>{body}</div>
    </div>
  )
}

function MiniCard({ icon, title, children }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 mb-2 text-blue"><Ic n={icon} className="w-4 h-4" /><span className="font-bold text-[13px] text-[#11121A]">{title}</span></div>
      <p className="text-[12.6px] leading-relaxed text-[#3a3b46]">{children}</p>
    </div>
  )
}

function SegmentView({ seg }) {
  const a = ACC[seg.accent]
  return (
    <div className="space-y-6">
      {/* tagline */}
      <div className="card p-4 md:p-5 text-[14.5px] md:text-[16px] font-semibold leading-snug italic"
           style={{ background: `linear-gradient(140deg, ${a.hex}33, rgba(255,255,255,0.22) 62%)`, color: '#1a1b2e' }}>
        {seg.tagline}
      </div>

      {/* ICP + fit */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-5"><SecTitle icon="target">Quem é o alvo (ICP)</SecTitle><p className="text-[13px] leading-relaxed text-[#3a3b46]">{seg.icp}</p></div>
        <div className="card glass-ambar p-5"><SecTitle icon="layers">Por que a Memória Organizacional encaixa</SecTitle><p className="text-[13px] leading-relaxed text-[#3a3b46]">{seg.porque_fit}</p></div>
      </div>

      {/* dores */}
      <div className="card p-5"><SecTitle icon="alert">As dores que abrem a conversa</SecTitle><Bullets items={seg.dores} dotClass={seg.accent === 'teal' ? 'bg-teal' : 'bg-blue'} /></div>

      {/* decisor / canal / gatilho */}
      <div className="grid md:grid-cols-3 gap-4">
        <MiniCard icon="user" title="Decisor">{seg.decisor}</MiniCard>
        <MiniCard icon="phone" title="Mix de canais">{seg.canal_mix}</MiniCard>
        <MiniCard icon="zap" title="Gatilho de compra">{seg.gatilho}</MiniCard>
      </div>

      {/* fonte (briefing IA) */}
      <div className="rounded-card p-5" style={{ background: '#11121A' }}>
        <div className="flex items-center gap-2.5 mb-3 text-white">
          <span className="w-8 h-8 rounded-[10px] grid place-items-center" style={{ background: '#F4F6FA', color: '#FFD000' }}><Ic n="search" /></span>
          <h3 className="font-display font-bold text-[15px]" style={{ color: '#fff' }}>Onde a IA extrai — briefing de prospecção</h3>
        </div>
        <ul className="space-y-2">
          {seg.fonte.map((t, i) => (
            <li key={i} className="flex gap-2.5 text-[13px] leading-relaxed" style={{ color: '#e6e7f0' }}>
              <span className="mt-[7px] w-[7px] h-[7px] rounded-[2px] shrink-0" style={{ background: '#FFD000' }} /><span>{t}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* cadência */}
      <div className="card p-5"><SecTitle icon="route" hint="Sequência multicanal, 5–7 toques">Ajustes na cadência D0–D14</SecTitle><Bullets items={seg.cadencia} dotClass="bg-yellow" /></div>

      {/* scripts */}
      <div>
        <SecTitle icon="chat">Scripts prontos — copiar e adaptar</SecTitle>
        <div className="grid md:grid-cols-2 gap-4">
          <ScriptBox title="Abertura" body={seg.script_abertura} />
          <ScriptBox title="Ponte (gatekeeper / recepção)" body={seg.script_ponte} />
        </div>
      </div>

      {/* filtro + desqualificar */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="card p-5"><SecTitle icon="check">Filtro de qualificação (as 4 perguntas)</SecTitle><Bullets items={seg.filtro} /></div>
        <div className="card glass-vermelho p-5"><SecTitle icon="xcircle">Desqualificar rápido (red flags)</SecTitle><Bullets items={seg.desqualificar} dotClass="bg-red" /></div>
      </div>

      {/* ticket + métrica */}
      <div className="grid md:grid-cols-2 gap-4">
        <MiniCard icon="dollar" title="Quem paga R$13.800 (Growth Tech)">{seg.ticket_fit}</MiniCard>
        <MiniCard icon="chart" title="Métrica-âncora (abre porta em número)">{seg.metrica_ancora}</MiniCard>
      </div>

      {/* meta do mês */}
      <div className="card p-5" style={{ background: `linear-gradient(140deg, ${a.hex}2E, rgba(255,255,255,0.22) 62%)` }}>
        <div className="flex items-center gap-2 mb-2" style={{ color: a.hex }}><Ic n="flag" className="w-4 h-4" /><span className="text-[11px] font-bold uppercase tracking-wider">Meta do mês · funil do segmento</span></div>
        <p className="text-[13.5px] leading-relaxed text-[#33343f]">{seg.meta_mes}</p>
      </div>
    </div>
  )
}

const TABS = [
  { id: 'overview',  label: 'Visão geral',            icon: 'compass' },
  { id: 'consorcio', label: 'Corretoras de Consórcio', icon: 'briefcase' },
  { id: 'clinicas',  label: 'Clínicas médicas',        icon: 'clinic' },
  { id: 'execucao',  label: 'Metas & Execução',        icon: 'flag' },
]

function Callout({ tone = 'blue', icon, title, children }) {
  const map = {
    blue:  { tint: 'glass-azul', bar: '#2222FF' },
    yellow:{ tint: 'glass-ambar', bar: '#E08600' },
    green: { tint: 'glass-verde', bar: '#0FA968' },
  }
  const m = map[tone]
  return (
    <div className={'card p-4 ' + m.tint}>
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5" style={{ color: m.bar }}><Ic n={icon} className="w-[18px] h-[18px]" /></span>
        <p className="text-[13.5px] leading-relaxed text-[#33343f]">{title && <b className="text-[#11121A]">{title} </b>}{children}</p>
      </div>
    </div>
  )
}

function Overview() {
  const rows = [
    ['Quem decide', 'Dono / head comercial — vendedor, ativo no Instagram, responde DM em horas', 'Médico-dono / administrador — quase nunca no LinkedIn; a recepção é o filtro'],
    ['Canal que funciona', 'Instagram DM → WhatsApp primeiro (e-mail é o mais fraco)', 'WhatsApp / telefone da clínica → ponte da recepção (LinkedIn é inútil)'],
    ['Dor que abre porta', 'Lead pago que esfria + carteira que vaza quando o corretor sai + recompra na contemplação perdida', 'No-show (hora de médico vazia) + recall (paciente que devia voltar e sumiu)'],
    ['Perfil de funil', 'Base menor, decisor acessível → resposta rápida, ciclo curto', 'Base grande, decisor difícil → volume alto, ponte obrigatória'],
    ['Cuidado', 'Abrir com a dor de dono, não com credencial de parceria', 'Não prometer TISS / recuperar glosa — organizamos o processo, não é billing'],
  ]
  return (
    <div className="space-y-5">
      <div className="card p-5 md:p-6">
        <SecTitle icon="scale">A leitura estratégica (antes dos scripts)</SecTitle>
        <p className="text-[13.5px] text-gray mb-4 max-w-3xl">O ajuste principal não é cosmético — é de <b className="text-[#11121A]">canal</b> e de <b className="text-[#11121A]">dor</b>. Os dois segmentos operam de formas opostas; usar a mesma abordagem nos dois queima os dois.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr>
                <th className="p-3 text-[12px] font-bold text-white bg-[#11121A] rounded-tl-[10px]" style={{ color: '#fff' }}></th>
                <th className="p-3 text-[12.5px] font-bold bg-blue rounded-none" style={{ color: '#fff' }}><span className="inline-flex items-center gap-1.5"><Ic n="briefcase" className="w-4 h-4" />Corretoras de Consórcio</span></th>
                <th className="p-3 text-[12.5px] font-bold rounded-tr-[10px]" style={{ background: '#0E9A8B', color: '#fff' }}><span className="inline-flex items-center gap-1.5"><Ic n="clinic" className="w-4 h-4" />Clínicas médicas</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className={i % 2 ? 'bg-surface-2' : ''}>
                  <td className="p-3 text-[12.5px] font-bold text-[#11121A] align-top w-[150px]">{r[0]}</td>
                  <td className="p-3 text-[12.5px] text-[#3a3b46] align-top border-l border-border">{r[1]}</td>
                  <td className="p-3 text-[12.5px] text-[#3a3b46] align-top border-l border-border">{r[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <Callout tone="blue" icon="info" title="Sobre a fonte (canais de parceiros / sites de convênios):">
        o diretório te dá o <b className="text-[#11121A]">negócio</b> (nome, especialidade, telefone público), não o <b className="text-[#11121A]">decisor</b>. O fluxo é sempre: fonte → <b className="text-[#11121A]">enriquecer</b> (achar o nome do dono/administrador) → alcançar. Nas clínicas isso significa ligar e usar a recepção como ponte; nas corretoras, o dono se acha no Instagram.
      </Callout>
      <Callout tone="green" icon="scale" title="Os dois se equilibram:">
        consórcio é baixo volume / alta resposta (decisor acessível); clínica é alto volume / resposta difícil (gatekeeper). Rodados juntos, um cobre o buraco do outro no mês — e ambos entram no CRM com <b className="text-[#11121A]">origem separada</b> para medir qual converte melhor.
      </Callout>
      <Callout tone="yellow" icon="shield" title="LGPD por padrão:">
        usar somente contato <b className="text-[#11121A]">público de negócio</b> (o que a clínica ou a corretora já divulga). Nunca coletar dado de paciente ou informação sensível.
      </Callout>
    </div>
  )
}

function Execucao() {
  const cards = [
    { n: '2–3', l: 'vendas de Corretoras de Consórcio (decisor acessível, fecha rápido)', cls: 'text-blue', bg: '' },
    { n: '3–5', l: 'vendas de Clínicas médicas (volume maior, ângulo forte de no-show/recall)', cls: 'text-teal', bg: '' },
    { n: '= 5–8', l: 'cobrem a META (8); com o pipeline atual, miram a SUPER (13)', cls: 'text-green', bg: 'meta' },
  ]
  const brief = [
    ['Consórcio:', ' Biblioteca de Anúncios do Meta ("consórcio", "alavancagem patrimonial", "carta de crédito") + hashtags de Instagram + diretórios de representantes das administradoras. Sinal de fit: roda tráfego pago + tem time visível.'],
    ['Clínicas:', ' busca de rede credenciada (Amil, SulAmérica, Bradesco, Unimed) por cidade + especialidade + Doctoralia/BoaConsulta (filtrar por avaliações recentes = clínica viva). Sinal de fit: 2+ redes + recepção própria + retorno recorrente.'],
    ['Enriquecer sempre:', ' nome do dono/administrador (fura a ponte), nº de consultores/médicos (dimensiona o ticket), WhatsApp/telefone comercial. Tag de origem no CRM por segmento.'],
    ['Só contato público de negócio.', ' Nada de dado de paciente. LGPD respeitada por padrão.'],
  ]
  return (
    <div className="space-y-5">
      <div className="card p-5 md:p-6">
        <SecTitle icon="flag">Como os dois somam na meta do mês</SecTitle>
        <p className="text-[13.5px] text-gray mb-4 max-w-3xl">Cada segmento tem seu funil (nas abas de cada um). Juntos, cobrem a META e miram a SUPER — sem depender de um só.</p>
        <div className="grid sm:grid-cols-3 gap-4">
          {cards.map((c, i) => (
            <div key={i} className={'card p-5 ' + (c.bg === 'meta' ? 'glass-verde' : '')}>
              <div className={'font-display font-black text-[30px] leading-none ' + c.cls}>{c.n}</div>
              <div className="text-[12.5px] font-semibold mt-2 leading-snug text-gray">{c.l}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="card p-5 md:p-6">
        <SecTitle icon="search">Briefing para a IA de prospecção (o que extrair este mês)</SecTitle>
        <ul className="space-y-2.5">
          {brief.map((b, i) => (
            <li key={i} className="flex gap-2.5 text-[13.5px] leading-relaxed text-[#33343f]">
              <span className="mt-[7px] w-[7px] h-[7px] rounded-[2px] shrink-0 bg-blue" /><span><b className="text-[#11121A]">{b[0]}</b>{b[1]}</span>
            </li>
          ))}
        </ul>
      </div>

      <Callout tone="yellow" icon="shield" title="Guardrail que protege a venda:">
        nas clínicas, jamais posicionar o Celeridade como sistema de faturamento/TISS nem prometer recuperar glosa automaticamente. A dor de faturamento entra como <b className="text-[#11121A]">processo que não esquece o prazo</b> — o diagnóstico fura se prometer billing.
      </Callout>
      <Callout tone="blue" icon="info" title="Oferta do mês:">
        foco em <b className="text-[#11121A]">Growth Tech (R$13.800)</b> — diagnóstico + implementação que organiza a operação e sobe o caixa. É o que a gente vende e fala este mês; a conversa começa pela dor do segmento, não pelo produto.
      </Callout>
    </div>
  )
}

export default function EstrategiaJulho2026() {
  const [tab, setTab] = useState('overview')
  return (
    <div className="space-y-6 max-w-[1100px]">
      {/* Cabeçalho */}
      <div className="rounded-card overflow-hidden relative" style={{ background: 'radial-gradient(130% 130% at 88% 0%, #3a37ff, #2222FF 46%, #150da0)' }}>
        <div className="p-6 md:p-8 relative">
          <div className="flex items-center gap-2 mb-2 text-[11px] font-bold uppercase tracking-widest" style={{ color: '#FFD000' }}>
            <Ic n="compass" className="w-4 h-4" /> Foco do mês · prospecção de leads frios por IA
          </div>
          <h2 className="font-display font-black text-[26px] md:text-[34px] leading-tight" style={{ color: '#fff', letterSpacing: '-0.02em' }}>Estratégia Comercial — Julho de 2026</h2>
          <p className="mt-2 text-[14px] md:text-[15.5px] max-w-2xl" style={{ color: '#dcdcff' }}>Dois segmentos, duas abordagens. Playbook aberto a todo o time — para o briefing da IA de prospecção e para a mão da Letícia e do Nathan.</p>
          <div className="flex flex-wrap gap-2 mt-4">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill text-[13px] font-semibold" style={{ background: '#FFD000', color: '#0c0a5e' }}><Ic n="dollar" className="w-4 h-4" /> Meta 8 · Super 13 × R$13.800 (Growth Tech)</span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill text-[13px] font-semibold" style={{ background: '#F4F6FA', color: '#fff', border: '1px solid #E3E9F3' }}>Corretoras de Consórcio</span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-pill text-[13px] font-semibold" style={{ background: '#F4F6FA', color: '#fff', border: '1px solid #E3E9F3' }}>Clínicas médicas particulares</span>
          </div>
        </div>
      </div>

      {/* Abas */}
      <div className="flex flex-wrap gap-2 sticky top-0 z-10 py-2 -my-2 backdrop-blur-md" style={{ background: '#F4F6FA' }}>
        {TABS.map(t => {
          const active = tab === t.id
          return (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={'inline-flex items-center gap-2 px-4 py-2.5 rounded-input text-[13.5px] font-semibold transition-all border ' +
                (active ? 'bg-blue border-blue shadow-[0_8px_24px_rgba(34,34,255,0.22)]' : 'bg-surface border-border hover:border-[#CBD5E1] text-[#475569]')}
              style={active ? { color: '#fff' } : {}}>
              <Ic n={t.icon} className="w-[17px] h-[17px]" /> {t.label}
            </button>
          )
        })}
      </div>

      {/* Conteúdo */}
      <div>
        {tab === 'overview'  && <Overview />}
        {tab === 'consorcio' && <SegmentView seg={SEGMENTS[0]} />}
        {tab === 'clinicas'  && <SegmentView seg={SEGMENTS[1]} />}
        {tab === 'execucao'  && <Execucao />}
      </div>

      <p className="text-[11.5px] text-gray pt-2">Celeridade OS · AI Start — Estratégia comercial de julho/2026. Documento interno, aberto a todo o time. Oferta do mês: Growth Tech (R$13.800).</p>
    </div>
  )
}
