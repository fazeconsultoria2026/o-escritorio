import { createClient } from '@supabase/supabase-js'
import QRCode from 'qrcode'
import { aiActions, aiAgents, createLocalAiFallback, formatAiResponse } from './ai-assistant.js'
import { generatePixPayload, normalizeMerchantText } from './pix.js'
import './style.css'

const env = import.meta.env
const configured = Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY)
const isPublicLeadRoute = new URLSearchParams(location.search).has('captacao')
const supabase = configured
  ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, isPublicLeadRoute
    ? { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } }
    : undefined)
  : null
const app = document.querySelector('#app')
let publicCaptureSlug = ''
let publicPortalLeadSlug = ''
const segments = [
  ['services', 'Serviços e consultoria'], ['clinic', 'Clínica'], ['legal', 'Advocacia'],
  ['accounting', 'Contabilidade'], ['retail', 'Comércio'], ['solar', 'Energia solar'],
  ['real_estate', 'Corretagem de imóveis'], ['vehicle_sales', 'Corretagem e venda de veículos'],
  ['barbershop', 'Barbearia'], ['beauty_salon', 'Salão de beleza'], ['drivers', 'Motoristas e transporte'],
  ['industry', 'Indústria e manufatura'], ['veterinary', 'Veterinário e clínica veterinária'],
  ['pet_shop', 'Pet shop'], ['web_design', 'Web designer'], ['software_development', 'Desenvolvimento de software'],
  ['clinical_labs', 'Análises clínicas e laboratório'], ['music', 'Músicos e eventos'],
  ['other', 'Outro segmento · cadastrar novo'],
]
const leadSources = [
  ['referral', 'Indicação'], ['instagram_traffic', 'Instagram / tráfego'],
  ['coworking_visit', 'Visita à cafeteria / coworking'], ['bpo_outreach', 'Prospecção ativa BPO'],
  ['website_form', 'Site / formulário'], ['partner_network', 'Parceiro da rede'],
]
const leadTemperatures = [['cold', 'Frio'], ['warm', 'Morno'], ['hot', 'Quente']]
const leadStatuses = [
  ['new', 'Novo'], ['contacted', 'Em contato'], ['qualified', 'Qualificado'],
  ['forwarded', 'Encaminhado para parceiro'], ['converted', 'Convertido em oportunidade'],
  ['discarded', 'Descartado'],
]
const publicLeadSources = leadSources.filter(([key]) => key !== 'bpo_outreach')
const leadMessageScripts = [
  ['first_contact', '1º contato / apresentação O Escritório'],
  ['coffee_invite', 'Convite para café / conhecer o coworking'],
  ['proposal_followup', 'Follow-up de proposta'],
  ['after_sales', 'Pós-venda / indicação de parceiro'],
]
const dailyBpoGoals = { lead_created: 10, whatsapp_sent: 15, followup_completed: 5 }
const pilotGoalDefaults = { new_client_goal: 5, active_partner_goal: 10, monthly_revenue_goal: 10000 }
const aiNotebookFields = [
  ['services_pricing', 'Serviços e preços', 'O que a empresa oferece e valores já confirmados.'],
  ['hours_address', 'Horários e endereço', 'Dias, horários e endereço comercial que podem ser usados nas respostas.'],
  ['payment_methods', 'Formas de pagamento e convênios', 'Meios aceitos, parcelamento e convênios confirmados.'],
  ['rules_limits', 'Regras e limites', 'Condições, limites de atendimento e informações que precisam ser confirmadas.'],
]
const createOrganizationOptionValue = '__create_organization__'
const stages = [
  ['lead_received', 'Novos leads'], ['contacted', 'Em contato'], ['qualified', 'Qualificados'],
  ['proposal_sent', 'Proposta enviada'], ['negotiation', 'Negociação'],
]
const stagesBySegment = {
  clinic: [['lead_received','Novo interesse'],['contacted','Contato inicial'],['qualified','Triagem administrativa'],['appointment_scheduled','Agendamento'],['proposal_sent','Confirmação'],['attended','Atendido']],
  legal: [['lead_received','Novo contato'],['conflict_review','Análise de conflito'],['contacted','Consulta agendada'],['proposal_sent','Proposta e contrato'],['documents_pending','Aguardando documentos'],['qualified','Contratação concluída']],
  accounting: [['lead_received','Novo lead'],['contacted','Diagnóstico'],['proposal_sent','Proposta comercial'],['documents_pending','Onboarding e documentos'],['negotiation','Implantação'],['qualified','Carteira ativa']],
  retail: [['lead_received','Novo cliente'],['contacted','Em contato'],['proposal_sent','Orçamento enviado'],['negotiation','Aguardando decisão'],['qualified','Venda confirmada'],['after_sales','Entrega e pós-venda']],
  solar: [['lead_received','Novo contato'],['contacted','Qualificação técnica'],['qualified','Visita técnica'],['proposal_sent','Projeto e proposta'],['negotiation','Financiamento e negociação'],['installation_scheduled','Instalação programada'],['after_sales','Pós-venda']],
  real_estate: [['lead_received','Novo interessado'],['contacted','Perfil e necessidade'],['property_selected','Imóvel selecionado'],['appointment_scheduled','Visita agendada'],['proposal_sent','Proposta ou oferta'],['documents_pending','Documentação'],['negotiation','Negociação'],['deal_closed','Negócio fechado']],
  vehicle_sales: [['lead_received','Novo interessado'],['contacted','Perfil e veículo'],['vehicle_selected','Veículo selecionado'],['appointment_scheduled','Visita ou test drive'],['proposal_sent','Proposta e financiamento'],['negotiation','Negociação'],['documents_pending','Documentação'],['sale_completed','Venda e pós-venda']],
  barbershop: [['lead_received','Novo cliente'],['contacted','Serviço escolhido'],['appointment_scheduled','Horário agendado'],['qualified','Atendimento realizado'],['after_sales','Retorno e fidelização']],
  beauty_salon: [['lead_received','Novo cliente'],['contacted','Serviço escolhido'],['appointment_scheduled','Avaliação ou horário'],['proposal_sent','Orçamento enviado'],['qualified','Atendimento realizado'],['after_sales','Retorno e fidelização']],
  drivers: [['lead_received','Nova solicitação'],['contacted','Rota e necessidade'],['proposal_sent','Cotação enviada'],['negotiation','Aguardando confirmação'],['qualified','Corrida ou serviço agendado'],['after_sales','Concluído e avaliação']],
  industry: [['lead_received','Nova demanda'],['contacted','Levantamento técnico'],['qualified','Especificação validada'],['proposal_sent','Orçamento enviado'],['negotiation','Negociação'],['documents_pending','Pedido formalizado'],['after_sales','Produção, entrega e pós-venda']],
  veterinary: [['lead_received','Novo tutor ou paciente'],['contacted','Triagem'],['appointment_scheduled','Consulta agendada'],['qualified','Atendimento realizado'],['proposal_sent','Plano ou orçamento'],['after_sales','Tratamento e retorno']],
  pet_shop: [['lead_received','Novo cliente'],['contacted','Necessidade identificada'],['proposal_sent','Produto ou orçamento'],['negotiation','Pedido confirmado'],['qualified','Venda concluída'],['after_sales','Entrega e recompra']],
  web_design: [['lead_received','Novo projeto'],['contacted','Briefing'],['qualified','Escopo definido'],['proposal_sent','Proposta enviada'],['negotiation','Ajustes e aprovação'],['documents_pending','Contrato e materiais'],['after_sales','Entrega e suporte']],
  software_development: [['lead_received','Nova demanda'],['contacted','Descoberta técnica'],['qualified','Escopo e viabilidade'],['proposal_sent','Proposta enviada'],['negotiation','Negociação'],['documents_pending','Contrato e acesso'],['after_sales','Desenvolvimento e suporte']],
  clinical_labs: [['lead_received','Solicitação recebida'],['contacted','Exames identificados'],['appointment_scheduled','Coleta agendada'],['qualified','Coleta realizada'],['after_sales','Análise e entrega de resultados']],
  music: [['lead_received','Consulta de disponibilidade'],['contacted','Data e formato definidos'],['qualified','Evento qualificado'],['proposal_sent','Proposta enviada'],['negotiation','Negociação'],['documents_pending','Contrato e sinal'],['after_sales','Evento e relacionamento']],
}
const opportunityFieldsBySegment = {
  services: [['service_type','Tipo de serviço'],['delivery_format','Formato de atendimento','select',['Remoto','Presencial','Híbrido']],['target_date','Prazo desejado','date']],
  clinic: [['service_type','Serviço ou especialidade'],['appointment_preference','Preferência de atendimento','select',['Presencial','Teleatendimento','A combinar']]],
  legal: [['matter_type','Área ou tipo de serviço jurídico'],['service_format','Formato da consulta','select',['Presencial','Remota','A combinar']],['target_date','Prazo de retorno','date']],
  accounting: [['business_stage','Etapa da empresa','select',['Vai abrir','Em operação','Em expansão']],['need_type','Necessidade contábil'],['employee_count','Faixa de colaboradores']],
  retail: [['product_category','Categoria do produto'],['purchase_channel','Canal','select',['Loja física','Online','WhatsApp','A combinar']],['delivery_need','Retirada ou entrega']],
  solar: [['property_type','Tipo de imóvel','select',['Residencial','Comercial','Rural','Industrial']],['monthly_energy_bill','Faixa da conta mensal de energia'],['installation_window','Prazo desejado']],
  real_estate: [['transaction_type','Compra, venda ou locação','select',['Compra','Venda','Locação']],['property_type','Tipo de imóvel'],['preferred_region','Bairro ou região'],['budget_range','Faixa de valor']],
  vehicle_sales: [['transaction_type','Compra, venda ou troca','select',['Compra','Venda','Troca']],['vehicle_type','Tipo de veículo'],['budget_range','Faixa de valor'],['financing_interest','Busca financiamento?','select',['Sim','Não','A avaliar']]],
  barbershop: [['service_type','Serviço desejado'],['appointment_window','Melhor dia ou horário'],['return_frequency','Frequência de retorno']],
  beauty_salon: [['service_type','Serviço ou procedimento'],['appointment_window','Melhor dia ou horário'],['return_frequency','Frequência de retorno']],
  drivers: [['transport_type','Tipo de transporte','select',['Passageiros','Entrega','Carga','Viagem','Outro']],['origin_city','Cidade de origem'],['destination_city','Cidade de destino'],['service_date','Data desejada','date']],
  industry: [['product_line','Produto ou linha de produção'],['estimated_volume','Volume estimado'],['delivery_region','Região de entrega'],['target_date','Prazo desejado','date']],
  veterinary: [['service_type','Serviço solicitado'],['animal_species','Espécie'],['appointment_window','Preferência de horário']],
  pet_shop: [['product_service','Produto ou serviço'],['animal_species','Espécie'],['delivery_region','Retirada ou região de entrega']],
  web_design: [['site_type','Tipo de site ou peça digital'],['project_goal','Objetivo do projeto'],['platform','Plataforma desejada'],['target_date','Prazo desejado','date']],
  software_development: [['project_type','Tipo de sistema ou desenvolvimento'],['required_integrations','Integrações necessárias'],['target_users','Público ou volume estimado'],['target_date','Prazo desejado','date']],
  clinical_labs: [['service_type','Tipo de atendimento ou coleta'],['customer_profile','Perfil','select',['Pessoa física','Empresa','Convênio','A definir']],['schedule_window','Período preferido']],
  music: [['performance_type','Formato da apresentação'],['event_date','Data do evento','date'],['event_city','Cidade do evento'],['audience_size','Público estimado'],['event_structure','Estrutura necessária']],
  other: [['need_category','Produto ou serviço solicitado'],['delivery_format','Formato de atendimento'],['target_date','Prazo desejado','date']],
}
let state = { session: null, orgs: [], orgId: '', aiNotebook: {}, aiNotebookSchemaReady: false, organizationAgents: [], aiAgentSchemaReady: false, aiAgentEditorOpen: false, aiAgentEditingId: '', aiAgentNotice: '', publicPortalPartners: [], publicPortalPartnersStatus: 'loading', publicDemoSegment: 'services', publicDemoAgent: 'receptionist', organizationPixSchemaReady: false, financialHybridSchemaReady: false, publicLeadSlug: '', publicLeadSlugSchemaReady: false, dailyLeadActivity: { lead_created: 0, whatsapp_sent: 0, followup_completed: 0 }, dailyLeadActivitySchemaReady: false, pilotMetrics: null, pilotGoals: { ...pilotGoalDefaults }, pilotSchemaReady: false, partnerLocationSchemaReady: false, partnerPixSchemaReady: false, partnerMatchIndex: [], opportunities: [], tasks: [], contacts: [], contactPrivacySchemaReady: false, leads: [], leadsSchemaReady: true, leadFilters: { search: '', segment: '', source: '', temperature: '', status: '' }, receivables: [], payables: [], receivablesSchemaReady: true, payablesSchemaReady: true, members: [], invitationCode: '', services: [], publicServices: [], editingServiceId: '', partners: [], ownPartnerProfile: null, partnerRequests: [], bookableResources: [], reservations: [], reservationSchemaReady: true, spaceCreditPackages: [], spaceCreditClients: [], spaceCreditContacts: [], creditPackageSchemaReady: false, spaceContactBeneficiarySchemaReady: false, role: '', busy: false, editingContactId: '', pendingQuickSaleContact: false, quickSaleContactId: '', activeView: 'overview' }
state.aiAgentNoticeType = 'error'
state.sidebarCollapsed = false
state.dashboardOutcomeMode = 'lost'
state.opportunityQuickFilter = 'all'
state.opportunityStageFilter = ''
state.leadQuickFilter = 'all'
state.leadStageFilter = ''
let aiAssistant = { selectedRecord: null, agent: 'commercial', result: '', mode: '', history: [], busy: false }
let aiRequestCounter = 0
let publicAgentConversation = []
let publicAgentBusy = false
const publicAiSensitivePattern = /(?:\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b|\+?\d[\d().\s-]{9,}\d)/i

const workspaceViews = {
  overview: { hash: '#overview', label: 'Visão geral', eyebrow: 'PAINEL DE OPERAÇÃO' },
  opportunities: { hash: '#pipeline', label: 'Oportunidades', eyebrow: 'CRM · VENDAS' },
  leads: { hash: '#leads', label: 'Prospecção de Leads', eyebrow: 'CAPTAÇÃO · FRENTE COMERCIAL' },
  contacts: { hash: '#contacts', label: 'Contatos', eyebrow: 'CRM · RELACIONAMENTO' },
  finance: { hash: '#finance', label: 'Financeiro', eyebrow: 'GESTÃO FINANCEIRA' },
  team: { hash: '#team', label: 'Equipe', eyebrow: 'ESPAÇO DE TRABALHO' },
  partners: { hash: '#partners', label: 'Rede de parceiros', eyebrow: 'ECOSSISTEMA' },
  reservations: { hash: '#reservations', label: 'Espaços e reservas', eyebrow: 'AGENDA DE ESPAÇOS' },
  assistant: { hash: '#assistant', label: 'Consultor IA', eyebrow: 'CONSULTORIA · INTELIGÊNCIA ARTIFICIAL' },
  data: { hash: '#data', label: 'Dados, LGPD e Backup', eyebrow: 'PRIVACIDADE · EXPORTAÇÃO' },
}

function workspaceViewFromHash() {
  return Object.entries(workspaceViews).find(([, view]) => view.hash === location.hash)?.[0] || 'overview'
}

function applyWorkspaceView(view = 'overview', { pushHistory = false, scrollToTop = true } = {}) {
  const layout = app.querySelector('.app-shell')
  if (!layout) return
  if (!workspaceViews[view]) view = 'overview'
  const config = workspaceViews[view]
  state.activeView = view
  if (pushHistory && location.hash !== config.hash) history.pushState(null, '', config.hash)

  layout.querySelectorAll('[data-module-view]').forEach((section) => { section.hidden = section.dataset.moduleView !== view })
  layout.querySelectorAll('.nav-item[data-view]').forEach((link) => {
    const active = link.dataset.view === view
    link.classList.toggle('active', active)
    if (active) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  })

  const org = state.orgs.find((item) => item.id === state.orgId)
  const user = (state.session?.user?.email || '').split('@')[0]
  const heading = view === 'overview' ? `Bom trabalho, ${user}.` : config.label
  const descriptions = {
    overview: `Acompanhe o movimento de ${org?.display_name || 'sua empresa'}.`,
    opportunities: `Organize o funil comercial de ${org?.display_name || 'sua empresa'}.`,
    leads: 'Organize a captação, abordagem e encaminhamento de novos contatos.',
    contacts: 'Consulte e atualize os relacionamentos da organização.',
    finance: 'Acompanhe compromissos e registros financeiros da organização.',
    team: 'Gerencie os acessos e convites deste espaço de trabalho.',
    partners: 'Encontre serviços e acompanhe solicitações entre parceiros.',
    reservations: 'Consulte espaços disponíveis e pedidos de reserva.',
    assistant: 'Crie materiais comerciais e operacionais alinhados ao segmento da organização.',
    data: 'Exporte os dados da organização e acompanhe as ações de privacidade.',
  }
  layout.querySelector('[data-page-title]').textContent = config.label
  layout.querySelector('[data-page-eyebrow]').textContent = config.eyebrow
  layout.querySelector('[data-page-heading]').textContent = heading
  layout.querySelector('[data-page-description]').textContent = descriptions[view]
  const createOpportunity = layout.querySelector('#new-opportunity')
  createOpportunity.hidden = !['overview', 'opportunities'].includes(view)
  createOpportunity.setAttribute('aria-label', 'Nova oportunidade')
  if (scrollToTop) window.scrollTo(0, 0)
}

window?.addEventListener('hashchange', () => applyWorkspaceView(workspaceViewFromHash(), { scrollToTop: true }))
window?.addEventListener('popstate', () => {
  if (!state.session && !isPublicLeadRoute && location.hash !== '#login' && app.querySelector('.auth-layout')) {
    returnToPublicPortal()
    return
  }
  applyWorkspaceView(workspaceViewFromHash(), { scrollToTop: true })
})

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
}
function normalizeAiNotebook(value) {
  return Object.fromEntries(aiNotebookFields.map(([key]) => [
    key,
    typeof value?.[key] === 'string' ? value[key].slice(0, 500) : '',
  ]))
}
function message(text, type = 'error') {
  const box = document.querySelector('#notice')
  if (box) { box.textContent = text; box.dataset.type = type; box.hidden = !text }
}
function money(value) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(value || 0))
}
function date(value) {
  return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(new Date(value)) : 'Sem data definida'
}
function stagesForOrg() {
  const segment = state.orgs.find((item) => item.id === state.orgId)?.segment
  return stagesBySegment[segment] || stages
}
function dueByToday(value) {
  if (!value) return false
  const today = new Date()
  const localToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  return String(value).slice(0, 10) <= localToday
}
function segmentLabel(segment, customSegment = '') {
  const key = typeof segment === 'object' ? segment?.segment : segment
  const custom = typeof segment === 'object' ? segment?.custom_segment : customSegment
  return String(custom || '').trim() || segments.find(([value]) => value === key)?.[1] || 'Outro segmento'
}
function leadSegmentLabel(lead) {
  return segmentLabel({ segment: lead.segment, custom_segment: lead.custom_segment })
}
function personalizeAiResponse(text, record) {
  const lead = record?.type === 'lead'
    ? state.leads.find((item) => item.id === record.id)
    : null
  const opportunity = record?.type === 'opportunity'
    ? state.opportunities.find((item) => item.id === record.id)
    : null
  const contact = record?.type === 'contact'
    ? state.contacts.find((item) => item.id === record.id && !item.anonymized_at)
    : opportunity
      ? state.contacts.find((item) => item.id === opportunity.contact_id && !item.anonymized_at) || opportunity.contacts
      : null
  const organization = state.orgs.find((item) => item.id === state.orgId)
  const values = {
    'nome do cliente': lead?.name || contact?.display_name || opportunity?.title || '',
    empresa: lead?.company_name || contact?.company_name || lead?.name || contact?.display_name || '',
    segmento: lead ? leadSegmentLabel(lead) : segmentLabel(organization),
    cidade: lead?.city || contact?.city || opportunity?.details?.event_city || opportunity?.details?.origin_city || opportunity?.details?.destination_city || organization?.city || '',
  }
  return formatAiResponse(text, values)
}

function renderSetup() {
  app.innerHTML = `
    <main class="setup-page">
      <section class="setup-card">
        <img class="setup-logo" src="/logo-o-escritorio.png" alt="O Escritório">
        <p class="eyebrow">GESTÃO CONECTADA · GARANHUNS/PE</p>
        <h1>O Escritório</h1>
        <p class="lead">Uma base de gestão para organizar negócios, clientes e oportunidades em um só lugar.</p>
        <div class="setup-note"><span class="pulse"></span><div><b>Configuração local pendente</b><p>O aplicativo precisa das variáveis do Supabase para iniciar a autenticação. O arquivo <code>.env.local</code> já foi preparado neste projeto.</p></div></div>
        <p class="small muted">Depois de instalar as dependências, inicie o ambiente de desenvolvimento. A migração do banco também precisa ser aplicada ao projeto de desenvolvimento antes de criar empresas.</p>
      </section>
    </main>`
}

function renderPublicLeadCapture(slug) {
  publicCaptureSlug = slug
  const requestedSource = new URLSearchParams(location.search).get('origem')
  const selectedSource = publicLeadSources.some(([key]) => key === requestedSource) ? requestedSource : 'website_form'
  app.innerHTML = `
    <main class="public-capture-page">
      <div class="public-capture-shell">
        <header class="public-capture-brand"><img class="public-capture-logo" src="/logo-o-escritorio.png" alt="O Escritório"><span>GARANHUNS · PERNAMBUCO</span></header>
        <section class="public-capture-card">
          <p class="eyebrow">FALE COM A NOSSA EQUIPE</p>
          <h1>Conte como podemos ajudar seu negócio.</h1>
          <p class="public-capture-intro">Preencha o formulário e nossa equipe entrará em contato para entender sua necessidade.</p>
          <section class="public-agent-chat" aria-labelledby="public-agent-title">
            <div class="public-agent-heading"><div><p class="eyebrow">ATENDIMENTO VIRTUAL</p><h2 id="public-agent-title">Falar com nossa Recepcionista Virtual Agora</h2><p>Faça uma pergunta para iniciar o pré-atendimento. Não informe telefone, e-mail, documentos ou outros dados pessoais no chat.</p></div><span aria-hidden="true">✦</span></div>
            <div id="public-agent-messages" class="public-agent-messages" role="log" aria-live="polite"><p class="public-agent-message assistant">Olá! Posso ajudar a entender sua necessidade e orientar o próximo passo. O que você gostaria de saber?</p></div>
            <div id="public-agent-notice" class="notice" hidden></div>
            <form id="public-agent-form" class="public-agent-form">
              <label for="public-agent-message">Sua mensagem<textarea id="public-agent-message" name="message" rows="2" maxlength="1000" required placeholder="Ex.: Gostaria de entender como funciona o atendimento para minha empresa."></textarea></label>
              <label class="public-agent-consent"><input id="public-agent-consent" name="consent" type="checkbox" required><span>Autorizo o uso das mensagens para responder neste chat. Quando a IA generativa estiver ativa, elas serão enviadas ao Google. A conversa não é salva no banco; o resumo só será registrado se eu enviar o formulário.</span></label>
              <button class="button primary" type="submit">Enviar mensagem</button>
            </form>
            <button type="button" id="public-agent-complete" class="button outline public-agent-complete" disabled>Concluir Triagem e Enviar Meus Dados</button>
            <p class="public-agent-footnote">Quando a IA generativa estiver ativa, somente as mensagens desta conversa serão encaminhadas ao Google. Para enviar seus dados à equipe, revise o formulário abaixo e marque a autorização de contato.</p>
          </section>
          <div id="public-lead-notice" class="notice" hidden></div>
          <form id="public-lead-form" class="public-capture-form">
            <div class="form-row"><label>Nome completo<input name="name" required minlength="2" maxlength="160" autocomplete="name" placeholder="Seu nome"></label><label>Empresa (opcional)<input name="company_name" maxlength="160" autocomplete="organization" placeholder="Nome da empresa"></label></div>
            <div class="form-row"><label>WhatsApp<input name="phone" type="tel" required maxlength="40" autocomplete="tel" placeholder="(87) 99999-9999"></label><label>E-mail (opcional)<input name="email" type="email" maxlength="254" autocomplete="email" placeholder="voce@empresa.com"></label></div>
            <div class="form-row"><label>Cidade<input name="city" required maxlength="100" value="Garanhuns" autocomplete="address-level2"></label><label>UF<input name="state" required minlength="2" maxlength="2" value="PE" autocomplete="address-level1"></label></div>
            <div class="form-row"><label>Segmento<select name="segment" id="public-lead-segment" required>${segments.map(([key, label]) => `<option value="${esc(key)}">${esc(label)}</option>`).join('')}</select></label><label>Como conheceu O Escritório?<select name="source">${publicLeadSources.map(([key, label]) => `<option value="${esc(key)}" ${key === selectedSource ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label></div>
            <label id="public-lead-custom-segment-field" hidden>Qual é o seu segmento?<input name="custom_segment" maxlength="80" placeholder="Descreva o segmento"></label>
            <label>Qual é sua necessidade principal?<textarea name="need" required minlength="5" maxlength="2000" rows="4" placeholder="Descreva brevemente como podemos ajudar"></textarea></label>
            <p class="public-capture-privacy-note">Não envie documentos nem informações pessoais sensíveis; descreva somente o necessário para entendermos sua solicitação.</p>
            <label class="public-consent-field"><input name="consent" type="checkbox" required><span>Autorizo O Escritório a usar estes dados para responder a esta solicitação e entrar em contato sobre a necessidade informada.</span></label>
            <button type="submit" class="button primary">Enviar solicitação</button>
          </form>
          <div id="public-lead-success" class="public-lead-success" hidden><span>✓</span><h2>Solicitação recebida</h2><p>Obrigado pelo contato. Nossa equipe retornará pelo WhatsApp informado.</p></div>
        </section>
        <footer class="public-capture-footer">O Escritório · Gestão, relacionamento e oportunidades conectados.</footer>
      </div>
    </main>`
  document.querySelector('#public-lead-form').elements.segment?.addEventListener('change', updatePublicLeadCustomSegmentField)
  document.querySelector('#public-lead-form')?.addEventListener('submit', submitPublicLead)
  setupPublicAgentChat()
}

function appendPublicAgentMessage(role, text) {
  const messages = document.querySelector('#public-agent-messages')
  const bubble = document.createElement('p')
  bubble.className = `public-agent-message ${role === 'user' ? 'user' : 'assistant'}`
  bubble.textContent = text
  messages.append(bubble)
  messages.scrollTop = messages.scrollHeight
  return bubble
}

function setupPublicAgentChat() {
  publicAgentConversation = []
  publicAgentBusy = false
  document.querySelector('#public-agent-form')?.addEventListener('submit', sendPublicAgentMessage)
  document.querySelector('#public-agent-complete')?.addEventListener('click', completePublicAgentTriage)
}

async function sendPublicAgentMessage(event) {
  event.preventDefault()
  const form = event.currentTarget
  const input = form.elements.message
  const currentMessage = input.value.trim()
  if (publicAgentBusy) return
  if (!/^[0-9a-f]{32}$/.test(publicCaptureSlug)) {
    return setLeadNotice('public-agent-notice', 'Este link de captação não está configurado para o atendimento virtual.')
  }
  if (form.elements.consent.checked !== true) {
    return setLeadNotice('public-agent-notice', 'Autorize o envio das mensagens à IA para usar o atendimento virtual.')
  }
  if (publicAiSensitivePattern.test(currentMessage)) {
    return setLeadNotice('public-agent-notice', 'Não envie telefone, e-mail, CPF/CNPJ nem dados pessoais no chat. Use o formulário para seus dados de contato.')
  }
  if (publicAgentConversation.some((item) => publicAiSensitivePattern.test(item.text))) {
    return setLeadNotice('public-agent-notice', 'Remova dados pessoais da conversa antes de continuar. Use o formulário para seus dados de contato.')
  }

  publicAgentBusy = true
  const button = form.querySelector('[type="submit"]')
  button.disabled = true
  input.disabled = true
  form.elements.consent.disabled = true
  document.querySelector('#public-agent-complete').disabled = true
  setLeadNotice('public-agent-notice', '')
  const userBubble = appendPublicAgentMessage('user', currentMessage)
  try {
    const response = await fetch('/api/public-agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        organizationId: publicCaptureSlug,
        history: publicAgentConversation.slice(-6),
        message: currentMessage,
        consent: true,
      }),
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) {
      userBubble.remove()
      setLeadNotice('public-agent-notice', result.error || 'Não foi possível responder agora. Você pode continuar pelo formulário.')
      return
    }
    if (typeof result.text !== 'string' || !result.text.trim()) {
      userBubble.remove()
      setLeadNotice('public-agent-notice', 'A recepcionista não retornou uma resposta. Você pode continuar pelo formulário.')
      return
    }
    publicAgentConversation.push({ role: 'user', text: currentMessage })
    publicAgentConversation.push({ role: 'model', text: result.text.trim() })
    if (publicAgentConversation.length > 6) publicAgentConversation.splice(0, publicAgentConversation.length - 6)
    appendPublicAgentMessage('assistant', result.text.trim())
    if (result.message) setLeadNotice('public-agent-notice', result.message, 'info')
    document.querySelector('#public-agent-complete').disabled = false
    input.value = ''
  } catch {
    userBubble.remove()
    setLeadNotice('public-agent-notice', 'O atendimento virtual está indisponível neste momento. Você pode continuar pelo formulário.')
  } finally {
    publicAgentBusy = false
    button.disabled = false
    input.disabled = false
    form.elements.consent.disabled = false
    document.querySelector('#public-agent-complete').disabled = publicAgentConversation.length === 0
  }
}

function completePublicAgentTriage() {
  if (!publicAgentConversation.length) return
  const transcript = publicAgentConversation.slice(-6).map((item) => {
    const label = item.role === 'user' ? 'Visitante' : 'Recepcionista virtual'
    return `${label}: ${item.text}`
  }).join('\n')
  const summary = `Resumo da triagem com a recepcionista virtual:\n${transcript}`.slice(0, 1900)
  const need = document.querySelector('#public-lead-form').elements.need
  need.value = need.value.trim() ? `${need.value.trim()}\n\n${summary}`.slice(0, 2000) : summary
  need.focus()
  need.scrollIntoView({ behavior: 'smooth', block: 'center' })
  setLeadNotice('public-lead-notice', 'Resumo preenchido no formulário. Confira as informações, complete seus dados e autorize o contato antes de enviar.', 'success')
}

function updatePublicLeadCustomSegmentField() {
  const form = document.querySelector('#public-lead-form')
  const field = document.querySelector('#public-lead-custom-segment-field')
  const input = form.elements.custom_segment
  const isCustom = form.elements.segment.value === 'other'
  field.hidden = !isCustom
  input.required = isCustom
}

async function submitPublicLead(event) {
  event.preventDefault()
  const form = event.currentTarget
  const values = new FormData(form)
  const segment = String(values.get('segment') || '')
  const customSegment = String(values.get('custom_segment') || '').trim()
  const source = form.querySelector('select[name="source"]')?.value || String(values.get('source') || '')
  const requestType = String(values.get('request_type') || '').trim()
  const need = String(values.get('need') || '').trim()
  const submittedNeed = requestType ? `${requestType}: ${need}` : need
  if (!/^[0-9a-f]{32}$/.test(publicCaptureSlug)) return setLeadNotice('public-lead-notice', 'A captação pública não está configurada para esta organização.')
  if (!segments.some(([key]) => key === segment)) return setLeadNotice('public-lead-notice', 'Selecione um segmento válido.')
  if (segment === 'other' && (customSegment.length < 2 || customSegment.length > 80)) return setLeadNotice('public-lead-notice', 'Informe o nome do segmento personalizado (2 a 80 caracteres).')
  if (!publicLeadSources.some(([key]) => key === source)) return setLeadNotice('public-lead-notice', 'Selecione uma origem válida.')
  if (values.get('consent') !== 'on') return setLeadNotice('public-lead-notice', 'É necessário autorizar o uso dos dados para enviar a solicitação.')

  const button = form.querySelector('[type="submit"]')
  button.disabled = true
  try {
    const { error } = await supabase.rpc('submit_public_lead', {
      p_slug: publicCaptureSlug,
      p_name: String(values.get('name') || '').trim(),
      p_company_name: String(values.get('company_name') || '').trim() || null,
      p_phone: String(values.get('phone') || '').trim(),
      p_email: String(values.get('email') || '').trim().toLowerCase() || null,
      p_city: String(values.get('city') || '').trim(),
      p_state: String(values.get('state') || '').trim().toUpperCase(),
      p_segment: segment,
      p_custom_segment: segment === 'other' ? customSegment : null,
      p_source: source,
      p_need: submittedNeed,
      p_consent: true,
    })
    if (error) {
      const errorText = error.code === 'PGRST202'
        ? 'A captação pública ainda não está ativada. A organização precisa aplicar a migration do formulário público.'
        : error.message || 'Não foi possível enviar a solicitação.'
      return setLeadNotice('public-lead-notice', errorText)
    }
    form.hidden = true
    document.querySelector('#public-lead-success').hidden = false
    setLeadNotice('public-lead-notice', '')
  } catch (error) {
    setLeadNotice('public-lead-notice', error.message || 'Não foi possível enviar a solicitação. Tente novamente.')
  } finally {
    button.disabled = false
  }
}

function renderAuth() {
  app.innerHTML = `
    <main class="auth-layout">
      <aside class="auth-aside"><img class="auth-brand-logo" src="/logo-o-escritorio.png" alt="O Escritório"><p class="eyebrow">GARANHUNS · PERNAMBUCO</p><h1>Seu negócio<br>em movimento.</h1><p>Gestão, relacionamento e oportunidades conectados em um ecossistema empresarial.</p><div class="aside-foot">O ESCRITÓRIO <span>·</span> PLATAFORMA DE GESTÃO</div></aside>
      <section class="auth-main"><div class="auth-form-wrap"><button type="button" class="portal-back-link" id="back-public-portal">← Voltar ao portal</button><p class="eyebrow">ACESSO À PLATAFORMA</p><h2>Bem-vindo</h2><p class="muted">Entre na sua conta ou crie seu acesso para começar.</p>
        <div id="notice" class="notice" hidden></div>
        <form id="auth-form" class="form-stack"><label>E-mail<input name="email" type="email" autocomplete="email" placeholder="voce@empresa.com" required></label><label>Senha<input name="password" type="password" minlength="8" autocomplete="current-password" placeholder="Mínimo de 8 caracteres" required></label><button class="button primary" type="submit" data-mode="login">Entrar</button><button class="button quiet" type="button" id="signup">Criar uma conta</button><button class="button quiet" type="button" id="password-reset-request">Esqueci minha senha</button></form>
        <p class="tiny muted">Ao criar uma conta, você concorda em usar dados reais somente após a validação do ambiente de desenvolvimento.</p>
      </div></section>
    </main>`
  document.querySelector('#auth-form')?.addEventListener('submit', authenticate)
  document.querySelector('#signup')?.addEventListener('click', signup)
  document.querySelector('#password-reset-request')?.addEventListener('click', requestPasswordReset)
  document.querySelector('#back-public-portal')?.addEventListener('click', returnToPublicPortal)
}

function returnToPublicPortal() {
  history.replaceState(null, '', `${location.pathname}${location.search}`)
  renderPublicPortal()
}

function renderPortalPartnerCards() {
  if (state.publicPortalPartnersStatus === 'loading') return '<div class="portal-partner-empty">Carregando perfis publicados…</div>'
  if (state.publicPortalPartnersStatus === 'error') return '<div class="portal-partner-empty">O catálogo público estará disponível após aplicar a migration do Portal Institucional.</div>'
  if (!state.publicPortalPartners.length) return '<div class="portal-partner-empty">Os perfis publicados da rede aparecerão aqui.</div>'
  return state.publicPortalPartners.map((partner) => {
    const areas = [...(partner.categories || []), ...(partner.service_regions || [])]
    return `<article class="portal-partner-card"><span class="portal-partner-segment">${esc(segmentLabel(partner.segment, partner.custom_segment))}</span><h3>${esc(partner.public_name)}</h3><p>${esc(partner.summary || 'Organização parceira do ecossistema.')}</p>${partner.city ? `<small>${esc(partner.city)}${partner.state ? `/${esc(partner.state)}` : ''}</small>` : ''}${areas.length ? `<div class="portal-partner-tags">${areas.slice(0, 5).map((item) => `<span>${esc(item)}</span>`).join('')}</div>` : ''}</article>`
  }).join('')
}

async function loadPublicPortalPartners() {
  if (!configured) return
  const { data, error } = await supabase.rpc('get_public_portal_partners')
  if (error) {
    state.publicPortalPartnersStatus = 'error'
  } else {
    state.publicPortalPartners = data || []
    state.publicPortalPartnersStatus = 'ready'
  }
  const container = document.querySelector('#portal-partner-cards')
  if (container) container.innerHTML = renderPortalPartnerCards()
}

async function loadPublicPortalLeadSlug() {
  const note = document.querySelector('.portal-slug-note')
  const submitButton = document.querySelector('#public-lead-form [type="submit"]')
  if (!configured || !note || !submitButton) return
  note.textContent = 'Carregando a organização responsável pela captação...'
  const { data, error } = await supabase.rpc('get_public_portal_lead_slug')
  if (error) {
    note.textContent = 'O formulário estará disponível após aplicar as migrations de captação pública e do portal no Supabase.'
    return
  }
  if (typeof data !== 'string' || !/^[0-9a-f]{32}$/.test(data)) {
    note.textContent = 'Não foi encontrada uma organização principal chamada “O Escritório” para receber as solicitações.'
    return
  }
  publicPortalLeadSlug = data
  publicCaptureSlug = data
  note.hidden = true
  submitButton.disabled = false
}

function portalDemoPrompts(agent) {
  const prompts = {
    receptionist: ['Quais serviços vocês oferecem?', 'Como posso agendar uma conversa?', 'Que informações preciso trazer?'],
    commercial: ['Como funciona a contratação?', 'Quais informações ajudam a preparar uma proposta?', 'Quero conhecer as opções para minha empresa.'],
    after_sales: ['Como peço um retorno da equipe?', 'Quero acompanhar meu atendimento.', 'Como posso compartilhar uma sugestão?'],
  }
  return prompts[agent] || prompts.receptionist
}

function updatePortalDemoPrompts() {
  const container = document.querySelector('#portal-demo-prompts')
  if (!container) return
  container.innerHTML = portalDemoPrompts(state.publicDemoAgent)
    .map((prompt) => `<button type="button" class="portal-prompt" data-prompt="${esc(prompt)}">${esc(prompt)}</button>`)
    .join('')
  container.querySelectorAll('.portal-prompt').forEach((button) => {
    button?.addEventListener('click', () => runPortalTestDrive(button.dataset.prompt))
  })
}

function runPortalTestDrive(question) {
  const segment = segmentLabel(state.publicDemoSegment)
  const agentLabel = aiAgents.find(([key]) => key === state.publicDemoAgent)?.[1] || aiAgents[0][1]
  const responses = {
    receptionist: `Olá! Sou a Recepcionista & Pré-Atendimento de demonstração para ${segment}. Posso ajudar a entender sua necessidade e indicar o próximo passo. Para começar: qual serviço ou informação você procura?`,
    commercial: `Olá! Sou o Consultor Comercial de demonstração para ${segment}. Para sugerir um caminho adequado, quero entender seu objetivo, o prazo desejado e o que é mais importante na escolha. A equipe confirma valores e disponibilidade antes de qualquer proposta.`,
    after_sales: `Olá! Sou o agente de Pós-Venda / Retorno de demonstração para ${segment}. Quero saber se sua necessidade foi resolvida e como podemos melhorar. Se preferir, posso encaminhar seu pedido de retorno à equipe.`,
  }
  const response = document.querySelector('#portal-testdrive-response')
  response.innerHTML = `<b>${esc(agentLabel)}</b><p>${esc(responses[state.publicDemoAgent] || responses.receptionist)}</p><small>Exemplo local para: “${esc(question)}”</small>`
}

function setupPublicPortalInteractions() {
  document.querySelectorAll('.portal-login-action').forEach((button) => {
    button?.addEventListener('click', () => {
      history.pushState(null, '', `${location.pathname}${location.search}#login`)
      renderAuth()
    })
  })
  document.querySelector('#portal-agent-select')?.addEventListener('change', (event) => {
    state.publicDemoAgent = event.currentTarget.value
    updatePortalDemoPrompts()
  })
  document.querySelector('#portal-segment-select')?.addEventListener('change', (event) => {
    state.publicDemoSegment = event.currentTarget.value
  })
  document.querySelector('#portal-testdrive-form')?.addEventListener('submit', (event) => {
    event.preventDefault()
    const question = String(new FormData(event.currentTarget).get('question') || '').trim()
    if (question.length < 5) return
    runPortalTestDrive(question)
  })
  updatePortalDemoPrompts()
  document.querySelectorAll('[data-request-type]').forEach((button) => {
    button?.addEventListener('click', () => {
      const form = document.querySelector('#public-lead-form')
      form.elements.request_type.value = button.dataset.requestType
      form.querySelector('select[name="source"]').value = button.dataset.requestType === 'Agendamento de visita' ? 'coworking_visit' : 'website_form'
      const need = form.elements.need
      if (!need.value) need.value = button.dataset.requestType === 'Agendamento de visita'
        ? 'Gostaria de agendar um café e conhecer o coworking.'
        : 'Gostaria de receber informações sobre os planos e serviços.'
      if (button.tagName === 'BUTTON') form.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  })
  document.querySelector('#public-lead-form').elements.segment?.addEventListener('change', updatePublicLeadCustomSegmentField)
  document.querySelector('#public-lead-form')?.addEventListener('submit', submitPublicLead)
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      })
    }, { threshold: 0.12 })
    document.querySelectorAll('.portal-reveal').forEach((section) => observer.observe(section))
  } else {
    document.querySelectorAll('.portal-reveal').forEach((section) => section.classList.add('is-visible'))
  }
}

const portalSpaceCategories = [
  ['all', 'Todos os Espaços'],
  ['coworking', 'Mesas & Coworking'],
  ['meeting', 'Salas de Reunião'],
  ['podcast', 'Estúdio de Podcast'],
  ['cafe', 'Cafeteria & Networking'],
]
const portalSpaceCards = [
  {
    category: 'coworking',
    title: 'Mesas & Coworking',
    eyebrow: 'FOCO E CONEXÕES',
    description: 'Um ponto de apoio para trabalhar com conforto e trocar ideias ao longo do dia.',
    details: 'Estações compartilhadas · disponibilidade sob consulta',
    photo: 'photo-1497366754035-f200968a6e72',
    alt: 'Ambiente moderno de coworking com mesas compartilhadas',
    fallback: 'Mesas para trabalhar, ideias para circular',
  },
  {
    category: 'meeting',
    title: 'Salas de Reunião',
    eyebrow: 'ENCONTROS PRODUTIVOS',
    description: 'Receba clientes e reúna sua equipe em um ambiente profissional.',
    details: 'Capacidade e recursos disponíveis sob consulta',
    photo: 'photo-1524758631624-e2822e304c36',
    alt: 'Sala de reunião iluminada e preparada para uma conversa de equipe',
    fallback: 'Um lugar para boas conversas',
  },
  {
    category: 'podcast',
    title: 'Estúdio de Podcast',
    eyebrow: 'IDEIAS EM VOZ ALTA',
    description: 'Grave conversas, conteúdos e projetos autorais em um espaço dedicado.',
    details: 'Agenda, equipamentos e apoio sob consulta',
    photo: 'photo-1590602847861-f357a9332bbc',
    alt: 'Microfone profissional em um estúdio de podcast',
    fallback: 'Seu próximo episódio começa aqui',
  },
  {
    category: 'cafe',
    title: 'Cafeteria & Networking',
    eyebrow: 'CAFÉ E COMUNIDADE',
    description: 'Uma pausa acolhedora para conversar, conhecer pessoas e fazer conexões.',
    details: 'Aberta ao público · consulte horários',
    photo: 'photo-1554118811-1e0d58224f24',
    alt: 'Cafeteria aconchegante com mesas para conversar',
    fallback: 'Café passado, conversa boa',
  },
]
const portalAgentPortraits = [
  {
    photo: 'photo-1544005313-94ddf0286df2',
    alt: 'Retrato profissional representando a recepção e o pré-atendimento',
    fallback: 'R',
  },
  {
    photo: 'photo-1500648767791-00dcc994a43e',
    alt: 'Retrato profissional representando a consultoria comercial',
    fallback: 'C',
  },
  {
    photo: 'photo-1534528741775-53994a69daeb',
    alt: 'Retrato profissional representando o relacionamento pós-venda',
    fallback: 'P',
  },
]
function unsplashPhoto(photo, width, height) {
  return `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=${width}&h=${height}&q=82`
}
function setupPortalPhotography() {
  const heroCopy = document.querySelector('.portal-hero-copy')
  if (heroCopy) {
    heroCopy?.insertAdjacentHTML('afterbegin', '<img class="portal-hero-logo" src="/logo-o-escritorio.png" alt="O Escritório">')
    document.querySelector('.portal-hero-actions')?.insertAdjacentHTML('beforeend', '<button type="button" class="button portal-button-light portal-login-action">Entrar no Sistema</button>')
  }

  const agents = document.querySelectorAll('.portal-agent-card')
  agents.forEach((card, index) => {
    const portrait = portalAgentPortraits[index]
    if (!portrait) return
    card?.insertAdjacentHTML('afterbegin', `<div class="portal-agent-photo"><img src="${unsplashPhoto(portrait.photo, 180, 180)}" alt="${esc(portrait.alt)}" loading="lazy"><span aria-hidden="true">${portrait.fallback}</span></div>`)
  })

  const spaceGrid = document.querySelector('.portal-space-grid')
  if (spaceGrid) {
    spaceGrid.innerHTML = portalSpaceCards.map((space) => `<article class="portal-space-photo-card" data-space-category="${space.category}"><div class="portal-photo-frame"><img src="${unsplashPhoto(space.photo, 900, 600)}" alt="${esc(space.alt)}" loading="lazy"><span class="portal-photo-fallback">${esc(space.fallback)}</span></div><div class="portal-space-photo-copy"><small>${esc(space.eyebrow)}</small><h3>${esc(space.title)}</h3><p>${esc(space.description)}</p><span class="portal-space-details">${esc(space.details)}</span><button type="button" class="button outline" data-request-type="Agendamento de visita">Reservar / Conhecer</button></div></article>`).join('')
    spaceGrid?.insertAdjacentHTML('beforebegin', `<div class="portal-space-filters" role="group" aria-label="Filtrar espaços">${portalSpaceCategories.map(([key, label], index) => `<button type="button" class="portal-space-filter ${index === 0 ? 'active' : ''}" data-space-filter="${key}" aria-pressed="${index === 0}">${label}</button>`).join('')}</div>`)
    document.querySelectorAll('.portal-space-filter').forEach((button) => {
      button?.addEventListener('click', () => {
        const filter = button.dataset.spaceFilter
        document.querySelectorAll('.portal-space-filter').forEach((item) => {
          const active = item === button
          item.classList.toggle('active', active)
          item.setAttribute('aria-pressed', String(active))
        })
        document.querySelectorAll('.portal-space-photo-card').forEach((card) => {
          card.hidden = filter !== 'all' && card.dataset.spaceCategory !== filter
        })
      })
    })
  }

  const spaceSection = document.querySelector('#espacos')
  if (spaceSection) {
    spaceSection?.insertAdjacentHTML('afterend', `
      <section class="portal-section portal-gallery portal-reveal" id="espacos-galeria">
        <div class="portal-shell">
          <div class="portal-section-heading"><p class="portal-kicker">UM ESPAÇO PARA CADA MOMENTO</p><h2>Escolha o espaço ideal para sua rotina.</h2><p>Um ambiente acolhedor para produzir, encontrar pessoas e dar forma às suas ideias.</p></div>
          <div class="portal-gallery-grid">
            <figure class="portal-gallery-photo portal-gallery-featured"><div class="portal-photo-frame"><img src="${unsplashPhoto('photo-1521737711867-e3b97375f902', 1100, 1000)}" alt="Equipe colaborando em torno de uma mesa de trabalho" loading="lazy"><span class="portal-photo-fallback">Ideias que crescem melhor em conjunto</span></div><figcaption><small>TRABALHO EM COMUNIDADE</small><b>Um lugar para fazer acontecer.</b></figcaption></figure>
            <figure class="portal-gallery-photo"><div class="portal-photo-frame"><img src="${unsplashPhoto('photo-1497366216548-37526070297c', 700, 520)}" alt="Espaço de trabalho organizado e iluminado" loading="lazy"><span class="portal-photo-fallback">Um ambiente pronto para receber você</span></div><figcaption><small>ROTINA COM FOCO</small></figcaption></figure>
            <figure class="portal-gallery-photo"><div class="portal-photo-frame"><img src="${unsplashPhoto('photo-1517248135467-4c7edcad34c4', 700, 520)}" alt="Cafeteria preparada para conversas e encontros" loading="lazy"><span class="portal-photo-fallback">Café e boas conversas</span></div><figcaption><small>CAFÉ E NETWORKING</small></figcaption></figure>
            <figure class="portal-gallery-photo"><div class="portal-photo-frame"><img src="${unsplashPhoto('photo-1598488035139-bdbb2231ce04', 700, 520)}" alt="Microfone e equipamentos em estúdio de gravação" loading="lazy"><span class="portal-photo-fallback">Conteúdo com voz própria</span></div><figcaption><small>ESTÚDIO DE PODCAST</small></figcaption></figure>
            <figure class="portal-gallery-photo"><div class="portal-photo-frame"><img src="${unsplashPhoto('photo-1556761175-b413da4baf72', 700, 520)}" alt="Equipe reunida para planejar um projeto" loading="lazy"><span class="portal-photo-fallback">Encontros que aproximam</span></div><figcaption><small>REUNIÕES DE EQUIPE</small></figcaption></figure>
          </div>
        </div>
      </section>
      <section class="portal-section portal-testimonials portal-reveal" aria-labelledby="portal-testimonials-title">
        <div class="portal-shell">
          <div class="portal-section-heading"><p class="portal-kicker">COOPERATIVA DE OPERAÇÕES</p><h2 id="portal-testimonials-title">Quando as conexões fazem parte da rotina.</h2><p>Exemplos ilustrativos de como ERP, BPO e espaço físico podem trabalhar juntos. Depoimentos reais serão publicados com autorização.</p></div>
          <div class="portal-testimonial-grid">
            <article><span>01 · GESTÃO CONECTADA</span><blockquote>O ERP organiza contatos e próximos passos para a equipe acompanhar cada oportunidade com mais clareza.</blockquote><small>Exemplo ilustrativo · ERP + CRM</small></article>
            <article><span>02 · OPERAÇÃO COMPARTILHADA</span><blockquote>O apoio BPO pode ajudar a manter a rotina comercial e administrativa em movimento.</blockquote><small>Exemplo ilustrativo · BPO</small></article>
            <article><span>03 · ESPAÇO E COMUNIDADE</span><blockquote>Uma mesa, uma sala ou um café podem aproximar pessoas e abrir espaço para novas conversas.</blockquote><small>Exemplo ilustrativo · Coworking</small></article>
          </div>
        </div>
      </section>`)
  }

  document.querySelectorAll('.portal-photo-frame img, .portal-agent-photo img').forEach((image) => {
    image?.addEventListener('error', () => image.closest('.portal-photo-frame, .portal-agent-photo')?.classList.add('is-fallback'), { once: true })
  })
}

function renderPublicPortal() {
  publicPortalLeadSlug = ''
  publicCaptureSlug = ''
  state.publicPortalPartners = []
  state.publicPortalPartnersStatus = 'loading'
  app.innerHTML = `
    <main class="public-portal">
      <header class="portal-header"><div class="portal-header-inner"><a class="portal-logo" href="#inicio" aria-label="O Escritório, início"><img src="/logo-o-escritorio.png" alt="O Escritório"></a><nav class="portal-navigation" aria-label="Navegação principal"><a href="#ecossistema">Ecossistema</a><a href="#agentes-ia">Agentes IA</a><a href="#espacos">Espaços</a><a href="#planos">Planos</a><a href="#parceiros">Parceiros</a><a href="#contato">Contato</a></nav><button type="button" class="button primary portal-login-action">Entrar no Sistema</button></div></header>
      <section class="portal-hero" id="inicio"><div class="portal-shell portal-hero-grid"><div class="portal-hero-copy portal-reveal"><p class="portal-kicker"><span></span> GARANHUNS · PERNAMBUCO</p><h1>Seu próximo passo começa <em>em boa companhia.</em></h1><p class="portal-hero-description">Gestão, inteligência artificial, serviços compartilhados e espaço para fazer bons negócios crescerem juntos.</p><div class="portal-seal-list"><span>18 CRMs Segmentados</span><span>BPO Compartilhado</span><span>Coworking & Estúdio Podcast</span><span>Rede de Cooperação</span></div><div class="portal-hero-actions"><a class="button portal-button-gold" href="#agentes-ia">Testar Agente IA Agora</a><a class="button portal-button-light" href="#contato" data-request-type="Agendamento de visita">Agendar Café / Visita</a></div></div><div class="portal-hero-art portal-reveal" aria-label="Ecossistema de gestão e negócios"><div class="portal-art-orbit"></div><article class="portal-art-card portal-art-primary"><span>O ESCRITÓRIO · GARANHUNS/PE</span><b>Negócios conectados.<br>Oportunidades em movimento.</b><small>Gestão · IA · BPO · Espaço</small></article><article class="portal-art-card portal-art-floating portal-art-agents"><span>✦</span><b>Agentes especialistas</b><small>18 segmentos · 3 perfis</small></article><article class="portal-art-card portal-art-floating portal-art-network"><span>◇</span><b>Rede de cooperação</b><small>Uma comunidade que soma</small></article></div></div></section>
      <section class="portal-section portal-ecosystem portal-reveal" id="ecossistema"><div class="portal-shell"><div class="portal-section-heading"><p class="portal-kicker">UM ECOSSISTEMA PARA FAZER ACONTECER</p><h2>Empresa, operação e comunidade na mesma direção.</h2><p>O Escritório conecta ferramentas de gestão, serviços especializados e um espaço físico de trabalho em uma estrutura feita para apoiar cada fase do negócio.</p></div><div class="portal-ecosystem-grid"><article><span>01</span><h3>Gestão que acompanha seu segmento</h3><p>CRM, funil, contatos, tarefas e financeiro reunidos em um só espaço de trabalho.</p></article><article><span>02</span><h3>Operação compartilhada</h3><p>Apoio BPO e uma rede de especialistas para complementar o que sua equipe precisa.</p></article><article><span>03</span><h3>Encontros que viram oportunidades</h3><p>Coworking, cafeteria, salas e estúdio para trabalhar, reunir e criar.</p></article></div></div></section>
      <section class="portal-section portal-agents-section portal-reveal" id="agentes-ia"><div class="portal-shell"><div class="portal-section-heading"><p class="portal-kicker">FÁBRICA DE AGENTES ESPECIALISTAS · PRONTOS DE FÁBRICA</p><h2>Uma equipe de IA preparada para o seu segmento.</h2><p>Os três perfis nativos ajudam no primeiro atendimento, na conversa comercial e no relacionamento depois da venda. Escolha o segmento e experimente uma demonstração local.</p></div><div class="portal-agent-cards">${aiAgents.map(([key, label, description], index) => `<article class="portal-agent-card"><span class="portal-agent-number">0${index + 1}</span><div class="portal-agent-icon">${['◌', '↗', '↺'][index]}</div><h3>${esc(label)}</h3><p>${esc(description)}</p></article>`).join('')}</div><div class="portal-testdrive"><div class="portal-testdrive-heading"><div><p class="portal-kicker">TEST-DRIVE AO VIVO</p><h3>Converse com um agente de demonstração</h3><p>Esta prévia roda neste navegador, não envia a pergunta para a Google e não salva o que você digitar.</p></div><span class="portal-live-indicator">DEMO LOCAL</span></div><div class="portal-testdrive-controls"><label>Segmento<select id="portal-segment-select">${segments.map(([key, label]) => `<option value="${esc(key)}" ${key === state.publicDemoSegment ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label><label>Perfil do agente<select id="portal-agent-select">${aiAgents.map(([key, label]) => `<option value="${key}" ${key === state.publicDemoAgent ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label></div><div class="portal-prompt-list" id="portal-demo-prompts"></div><form id="portal-testdrive-form" class="portal-testdrive-form"><label for="portal-testdrive-question">Ou escreva sua pergunta</label><div><input id="portal-testdrive-question" name="question" minlength="5" maxlength="300" required placeholder="Ex.: Como posso agendar uma visita?"><button class="button portal-button-navy" type="submit">Perguntar</button></div></form><div class="portal-testdrive-response" id="portal-testdrive-response" role="status" aria-live="polite"><span>Escolha uma pergunta acima para ver um exemplo de resposta.</span></div></div></div></section>
      <section class="portal-section portal-spaces portal-reveal" id="espacos"><div class="portal-shell"><div class="portal-section-heading"><p class="portal-kicker">ESTRUTURA FÍSICA · GARANHUNS/PE</p><h2>Espaço para trabalhar, reunir e criar.</h2><p>Uma estrutura acolhedora para sua rotina profissional, seus encontros e suas ideias.</p></div><div class="portal-space-grid"><article class="portal-space-card"><span class="portal-space-icon">☕</span><div><small>UM BOM COMEÇO</small><h3>Cafeteria Aberta</h3><p>Um lugar para uma pausa, uma conversa e novas conexões.</p></div></article><article class="portal-space-card"><span class="portal-space-icon">▦</span><div><small>ENCONTROS PRODUTIVOS</small><h3>Salas de Reunião</h3><p>Ambiente profissional para receber clientes e reunir sua equipe.</p></div></article><article class="portal-space-card"><span class="portal-space-icon">⌂</span><div><small>SUA ROTINA DE TRABALHO</small><h3>Mesas Privativas</h3><p>Um ponto de apoio para manter o foco e avançar no dia.</p></div></article><article class="portal-space-card"><span class="portal-space-icon">♫</span><div><small>IDEIAS EM VOZ ALTA</small><h3>Estúdio de Podcast</h3><p>Estrutura para gravar conversas, conteúdos e projetos autorais.</p></div></article></div><a class="portal-inline-link" href="#contato" data-request-type="Agendamento de visita">Venha conhecer o espaço <span>→</span></a></div></section>
      <section class="portal-section portal-plans portal-reveal" id="planos"><div class="portal-shell"><div class="portal-section-heading"><p class="portal-kicker">PLANOS & COOPERATIVA DE OPERAÇÕES</p><h2>Comece pelo que precisa. Cresça com a rede.</h2><p>Escolha um ponto de partida; nossa equipe conversa com você para confirmar escopo, disponibilidade e condições.</p></div><div class="portal-plan-grid"><article class="portal-plan-card"><span class="portal-plan-label">COMECE A CONECTAR</span><h3>Plano Start</h3><p class="portal-plan-subtitle">Cafeteria & Rede</p><ul><li>Acesso à comunidade de negócios</li><li>Cafeteria e conexões no coworking</li><li>Entrada na rede de parceiros</li></ul><strong>Sob consulta</strong><button class="button portal-button-light" data-request-type="Solicitação de proposta">Tenho interesse</button></article><article class="portal-plan-card portal-plan-featured"><span class="portal-plan-label">GESTÃO PARA CRESCER</span><h3>Plano Crescimento</h3><p class="portal-plan-subtitle">ERP + IA + Banco de Horas</p><ul><li>Gestão e CRM segmentado</li><li>Agentes de IA por segmento</li><li>Banco de horas para espaços</li></ul><strong>Sob consulta</strong><button class="button portal-button-gold" data-request-type="Solicitação de proposta">Tenho interesse</button></article><article class="portal-plan-card"><span class="portal-plan-label">OPERAÇÃO COMPLETA</span><h3>Plano Full</h3><p class="portal-plan-subtitle">BPO + Estúdio</p><ul><li>Apoio BPO compartilhado</li><li>Estúdio e espaços de trabalho</li><li>Atendimento alinhado à operação</li></ul><strong>Sob consulta</strong><button class="button portal-button-light" data-request-type="Solicitação de proposta">Tenho interesse</button></article></div></div></section>
      <section class="portal-section portal-partners portal-reveal" id="parceiros"><div class="portal-shell"><div class="portal-section-heading"><p class="portal-kicker">PARCEIROS ATIVOS NO ECOSSISTEMA</p><h2>Boas conexões ampliam possibilidades.</h2><p>Conheça organizações que publicaram seus serviços na rede de cooperação.</p></div><div class="portal-partner-grid" id="portal-partner-cards">${renderPortalPartnerCards()}</div></div></section>
      <section class="portal-contact portal-reveal" id="contato"><div class="portal-shell portal-contact-grid"><div class="portal-contact-copy"><p class="portal-kicker">VAMOS CONVERSAR?</p><h2>Seu próximo passo merece uma boa conversa.</h2><p>Agende um café, conheça o coworking ou conte o que sua empresa precisa. A equipe retorna pelo WhatsApp informado.</p><div class="portal-contact-promise"><span>✓</span><p><b>Atendimento com contexto.</b><small>Sua solicitação chega à equipe responsável pelo portal.</small></p></div><button type="button" class="button portal-login-action">Já tem acesso? Entrar no Sistema</button></div><section class="portal-contact-form-card"><p class="portal-kicker">VISITA OU PROPOSTA</p><h3>Conte um pouco sobre sua necessidade</h3>${publicPortalLeadSlug ? '' : '<p class="portal-slug-note">O formulário será ativado quando o endereço público da organização principal for configurado no site.</p>'}<div id="public-lead-notice" class="notice" hidden></div><form id="public-lead-form" class="public-capture-form"><label>Tipo de solicitação<select name="request_type"><option value="Agendamento de visita">Agendar visita / café</option><option value="Solicitação de proposta">Solicitar proposta</option></select></label><div class="form-row"><label>Nome completo<input name="name" required minlength="2" maxlength="160" autocomplete="name" placeholder="Seu nome"></label><label>Empresa (opcional)<input name="company_name" maxlength="160" autocomplete="organization" placeholder="Nome da empresa"></label></div><div class="form-row"><label>WhatsApp<input name="phone" type="tel" required maxlength="40" autocomplete="tel" placeholder="(87) 99999-9999"></label><label>E-mail (opcional)<input name="email" type="email" maxlength="254" autocomplete="email" placeholder="voce@empresa.com"></label></div><div class="form-row"><label>Cidade<input name="city" required maxlength="100" value="Garanhuns" autocomplete="address-level2"></label><label>UF<input name="state" required minlength="2" maxlength="2" value="PE" autocomplete="address-level1"></label></div><div class="form-row"><label>Segmento<select name="segment" id="public-lead-segment" required>${segments.map(([key, label]) => `<option value="${esc(key)}">${esc(label)}</option>`).join('')}</select></label><label>Origem<select name="source">${publicLeadSources.map(([key, label]) => `<option value="${esc(key)}">${esc(label)}</option>`).join('')}</select></label></div><label id="public-lead-custom-segment-field" hidden>Qual é o seu segmento?<input name="custom_segment" maxlength="80" placeholder="Descreva o segmento"></label><label>Como podemos ajudar?<textarea name="need" required minlength="5" maxlength="1900" rows="3" placeholder="Descreva brevemente sua necessidade"></textarea></label><label class="public-consent-field"><input name="consent" type="checkbox" required><span>Autorizo O Escritório a usar estes dados para responder a esta solicitação e entrar em contato sobre a necessidade informada.</span></label><button type="submit" class="button primary" ${publicPortalLeadSlug ? '' : 'disabled'}>Enviar solicitação</button></form><div id="public-lead-success" class="public-lead-success" hidden><span>✓</span><h2>Solicitação recebida</h2><p>Obrigado pelo contato. Nossa equipe retornará pelo WhatsApp informado.</p></div></section></div></section>
      <footer class="portal-footer"><div class="portal-shell"><img src="/logo-o-escritorio.png" alt="O Escritório"><span>GARANHUNS · PERNAMBUCO</span><small>Gestão, relacionamento e oportunidades conectados em um ecossistema empresarial.</small><button type="button" class="button portal-login-action">Entrar no Sistema</button><small>© ${new Date().getFullYear()} O Escritório. Todos os direitos reservados.</small></div></footer>
    </main>`
  setupPortalPhotography()
  setupPublicPortalInteractions()
  void loadPublicPortalLeadSlug()
  void loadPublicPortalPartners()
}

function renderPasswordRecovery() {
  app.innerHTML = `
    <main class="auth-layout">
      <aside class="auth-aside"><img class="auth-brand-logo" src="/logo-o-escritorio.png" alt="O Escritório"><p class="eyebrow">GARANHUNS · PERNAMBUCO</p><h1>Seu negócio<br>em movimento.</h1><p>Gestão, relacionamento e oportunidades conectados em um ecossistema empresarial.</p><div class="aside-foot">O ESCRITÓRIO <span>·</span> PLATAFORMA DE GESTÃO</div></aside>
      <section class="auth-main"><div class="auth-form-wrap"><p class="eyebrow">RECUPERAÇÃO DE ACESSO</p><h2>Crie uma nova senha</h2><p class="muted">Escolha uma senha com pelo menos 8 caracteres.</p>
        <div id="notice" class="notice" hidden></div>
        <form id="password-recovery-form" class="form-stack"><label>Nova senha<input name="password" type="password" minlength="8" autocomplete="new-password" placeholder="Mínimo de 8 caracteres" required></label><label>Confirme a nova senha<input name="password_confirmation" type="password" minlength="8" autocomplete="new-password" placeholder="Digite a senha novamente" required></label><button class="button primary" type="submit">Salvar nova senha</button></form>
      </div></section>
    </main>`
  document.querySelector('#password-recovery-form')?.addEventListener('submit', updateRecoveredPassword)
}

async function requestPasswordReset() {
  const email = new FormData(document.querySelector('#auth-form')).get('email')
  if (!email) return message('Informe seu e-mail para receber o link de recuperação.')
  const button = document.querySelector('#password-reset-request')
  button.disabled = true; button.textContent = 'Enviando…'
  const redirectTo = `${location.origin}${location.pathname}#reset-password`
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
  button.disabled = false; button.textContent = 'Esqueci minha senha'
  if (error) return message(error.message)
  message('Se este e-mail estiver cadastrado, você receberá um link para criar uma nova senha.', 'success')
}

async function updateRecoveredPassword(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const password = form.get('password')
  if (password !== form.get('password_confirmation')) return message('As senhas não coincidem.')
  const button = event.currentTarget.querySelector('button[type="submit"]')
  button.disabled = true; button.textContent = 'Salvando…'
  const { error } = await supabase.auth.updateUser({ password })
  button.disabled = false; button.textContent = 'Salvar nova senha'
  if (error) return message(error.message)
  await supabase.auth.signOut()
  renderAuth()
  message('Senha atualizada. Entre usando sua nova senha.', 'success')
}

async function authenticate(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const button = event.currentTarget.querySelector('[type="submit"]')
  button.disabled = true; button.textContent = 'Entrando…'
  const { error } = await supabase.auth.signInWithPassword({ email: form.get('email'), password: form.get('password') })
  button.disabled = false; button.textContent = 'Entrar'
  if (error) message(error.message)
}
async function signup() {
  const form = new FormData(document.querySelector('#auth-form'))
  const email = form.get('email'); const password = form.get('password')
  if (!email || !password || password.length < 8) return message('Informe um e-mail e uma senha com pelo menos 8 caracteres.')
  const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin } })
  if (error) return message(error.message)
  if (!data.session) message('Conta criada. Confirme o e-mail enviado pelo Supabase e depois entre.', 'success')
}

async function loadOrganizations() {
  const previousOrgId = state.orgId
  const { data, error } = await supabase.from('organization_memberships')
    .select('role, organization_id, organizations(id, display_name, segment, custom_segment)')
    .eq('active', true).order('created_at')
  if (error) throw error
  state.orgs = (data || []).filter((row) => row.organizations).map((row) => ({ ...row.organizations, role: row.role }))
  if (!state.orgId || !state.orgs.some((org) => org.id === state.orgId)) state.orgId = state.orgs[0]?.id || ''
  if (state.orgId !== previousOrgId) resetAiAgentEditor()
  state.role = state.orgs.find((org) => org.id === state.orgId)?.role || ''
  state.aiNotebook = normalizeAiNotebook(null)
  state.aiNotebookSchemaReady = false
  if (state.orgId) {
    const notebook = await supabase.from('organizations').select('ai_company_notebook').eq('id', state.orgId).maybeSingle()
    if (notebook.error && !['42703', 'PGRST204'].includes(notebook.error.code)) throw notebook.error
    if (!notebook.error) {
      state.aiNotebook = normalizeAiNotebook(notebook.data?.ai_company_notebook)
      state.aiNotebookSchemaReady = true
    }
  }
  state.organizationPixSchemaReady = false
  const organizationPix = state.orgId
    ? await supabase.from('organizations').select('pix_key,pix_key_type,pix_beneficiary_name').eq('id', state.orgId).maybeSingle()
    : { data: null, error: null }
  if (organizationPix.error && !['42703', 'PGRST204'].includes(organizationPix.error.code)) throw organizationPix.error
  if (!organizationPix.error) {
    state.organizationPixSchemaReady = true
    const organization = state.orgs.find((item) => item.id === state.orgId)
    if (organization) Object.assign(organization, organizationPix.data || {})
  }
  await loadOrganizationAgents()
}
async function loadOrganizationAgents() {
  state.organizationAgents = []
  state.aiAgentSchemaReady = false
  if (!state.orgId) return
  const { data, error } = await supabase.from('ai_agents')
    .select('id,organization_id,name,role_type,segment,tone,knowledge_base,is_public_default,active,created_at')
    .eq('organization_id', state.orgId)
    .order('created_at')
  if (error && ['42P01', 'PGRST202', 'PGRST205'].includes(error.code)) return
  if (error) throw error
  state.organizationAgents = data || []
  state.aiAgentSchemaReady = true
}
function resetAiAgentEditor() {
  state.aiAgentEditorOpen = false
  state.aiAgentEditingId = ''
  state.aiAgentNotice = ''
  state.aiAgentNoticeType = 'error'
}
async function loadPublicLeadSlug() {
  state.publicLeadSlug = ''
  state.publicLeadSlugSchemaReady = false
  if (!state.orgId) return
  const { data, error } = await supabase.from('organizations')
    .select('public_lead_slug').eq('id', state.orgId).maybeSingle()
  if (error && ['42703', 'PGRST204'].includes(error.code)) return
  if (error) throw error
  state.publicLeadSlug = data?.public_lead_slug || ''
  state.publicLeadSlugSchemaReady = /^[0-9a-f]{32}$/.test(state.publicLeadSlug)
}
async function loadMembers() {
  if (!state.orgId) return
  const { data, error } = await supabase.from('organization_memberships').select('user_id,role,active,created_at,user_profiles!organization_memberships_user_profiles_fkey(display_name)').eq('organization_id', state.orgId).eq('active', true).order('created_at')
  if (error) throw error
  state.members = data || []
}
function teamMembersContent(members) {
  if (!members.length) return '<div class="tasks-empty">Nenhum integrante ativo listado.</div>'
  const labels = { owner: 'Proprietário', admin: 'Administrador', member: 'Integrante', viewer: 'Leitura' }
  return members.map((item, index) => `<article class="team-member-row"><div class="contact-avatar">${item.user_id === state.session.user.id ? 'V' : '•'}</div><div class="team-member-copy"><b>${item.user_id === state.session.user.id ? 'Você' : `Integrante ${index}`}</b><span>Entrada em ${date(item.created_at)}</span></div><span class="role-badge">${labels[item.role] || item.role}</span></article>`).join('')
}
async function acceptOrganizationInvite(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const { data, error } = await supabase.rpc('accept_organization_invite', { p_invite_id: String(form.get('invite_id') || '').trim() })
  if (error) return message(error.code === '42501' ? 'Confirme o e-mail da sua conta antes de aceitar o convite.' : dbError(error))
  resetAiAssistant()
  resetAiAgentEditor()
  state.orgId = data; state.invitationCode = ''
  await loadWorkspace()
}
async function createTeamInvite(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const { data, error } = await supabase.rpc('create_organization_invite', { p_org_id: state.orgId, p_email: String(form.get('email') || '').trim().toLowerCase(), p_role: form.get('role') })
  if (error) {
    const box = document.querySelector('#team-invite-notice'); box.textContent = dbError(error); box.dataset.type = 'error'; box.hidden = false
    return
  }
  state.invitationCode = data; state.showInviteForm = false
  await refreshWorkspace()
}
async function copyInvitationCode() {
  try { await navigator.clipboard.writeText(state.invitationCode); message('Código de convite copiado.', 'success') }
  catch { message('Não foi possível copiar automaticamente. Selecione e copie o código exibido.', 'error') }
}

function renderEmptyOrg() {
  app.innerHTML = `<main class="empty-layout"><div class="empty-card"><img class="setup-logo" src="/logo-o-escritorio.png" alt="O Escritório"><p class="eyebrow">PRIMEIRO PASSO</p><h1>Vamos organizar sua empresa.</h1><p class="muted">Crie o espaço da organização que será usado para seus contatos, equipe e oportunidades. Se recebeu um convite, aceite-o abaixo.</p><div id="notice" class="notice" hidden></div><form id="org-form" class="form-stack"><label>Nome da empresa ou atividade<input name="name" required minlength="2" maxlength="120" placeholder="Ex.: Faze Consultoria"></label><label>Segmento<select name="segment" id="org-segment">${segments.map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label><label id="custom-segment-field" hidden>Nome do novo segmento<input name="custom_segment" maxlength="80" placeholder="Ex.: Fotografia e produção audiovisual"></label><button class="button primary" type="submit">Criar espaço de gestão</button></form><div class="join-invite"><h2>Entrar por convite</h2><p>Use o código recebido da pessoa administradora da organização.</p><form id="accept-invite-form" class="form-stack"><label>Código do convite<input name="invite_id" required placeholder="Cole o código de convite"></label><button class="button outline" type="submit">Aceitar convite</button></form></div><button id="logout" class="link-button">Sair da conta</button></div></main>`
  document.querySelector('#org-segment')?.addEventListener('change', updateCustomSegmentField)
  document.querySelector('#org-form')?.addEventListener('submit', createOrganization)
  document.querySelector('#accept-invite-form')?.addEventListener('submit', acceptOrganizationInvite)
  document.querySelector('#logout')?.addEventListener('click', () => supabase.auth.signOut())
}

async function createOrganization(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const { data, error } = await supabase.rpc('create_organization_with_segment_label', { p_name: form.get('name'), p_segment: form.get('segment'), p_custom_segment: form.get('segment') === 'other' ? form.get('custom_segment') : null })
  if (error) {
    const notice = document.querySelector('#organization-create-notice')
    if (!notice) return message(dbError(error))
    notice.textContent = dbError(error)
    notice.dataset.type = 'error'
    notice.hidden = false
    return
  }
  document.querySelector('#organization-create-dialog')?.close()
  resetAiAssistant()
  resetAiAgentEditor()
  state.orgId = data
  await loadWorkspace()
}
function openOrganizationCreateDialog() {
  const form = document.querySelector('#organization-create-form')
  form.reset()
  document.querySelector('#organization-create-notice').hidden = true
  updateOrganizationCreateCustomSegmentField()
  document.querySelector('#organization-create-dialog').showModal()
}
function closeOrganizationCreateDialog() { document.querySelector('#organization-create-dialog')?.close() }
function updateOrganizationCreateCustomSegmentField() {
  const field = document.querySelector('#organization-create-custom-segment-field')
  const input = field.querySelector('[name="custom_segment"]')
  const isCustom = document.querySelector('#organization-create-segment').value === 'other'
  field.hidden = !isCustom
  input.required = isCustom
}
function updateCustomSegmentField() {
  const field = document.querySelector('#custom-segment-field')
  const input = field.querySelector('[name="custom_segment"]')
  const isCustom = document.querySelector('#org-segment').value === 'other'
  field.hidden = !isCustom
  input.required = isCustom
}

async function loadOpportunities() {
  if (!state.orgId) return
  const { data, error } = await supabase.from('opportunities')
    .select('id,contact_id,title,stage,status,expected_value,source,next_action_at,details,loss_reason,created_at,contacts(display_name,company_name)')
    .eq('organization_id', state.orgId).order('updated_at', { ascending: false }).limit(200)
  if (error) throw error
  state.opportunities = data || []
}

async function loadTasks() {
  if (!state.orgId) return
  const { data, error } = await supabase.from('tasks')
    .select('id,title,description,due_at,status,opportunity_id,assigned_to,opportunities(title)')
    .eq('organization_id', state.orgId).eq('status', 'open')
    .order('due_at', { ascending: true, nullsFirst: false }).limit(100)
  if (error) throw error
  state.tasks = data || []
}

async function loadContacts() {
  if (!state.orgId) { state.contacts = []; return }
  const { data, error } = await supabase.from('contacts')
    .select('id,display_name,company_name,contact_kind,email,phone,source,notes,contact_consent_at,anonymized_at,created_at')
    .eq('organization_id', state.orgId).order('created_at', { ascending: false }).limit(300)
  if (error && ['42703', 'PGRST204'].includes(error.code)) {
    const fallback = await supabase.from('contacts')
      .select('id,display_name,company_name,contact_kind,email,phone,source,notes,contact_consent_at,created_at')
      .eq('organization_id', state.orgId).order('created_at', { ascending: false }).limit(300)
    if (fallback.error) throw fallback.error
    state.contacts = (fallback.data || []).map((contact) => ({ ...contact, anonymized_at: null }))
    state.contactPrivacySchemaReady = false
    return
  }
  if (error) throw error
  state.contactPrivacySchemaReady = true
  state.contacts = data || []
}
async function loadLeads() {
  if (!state.orgId) { state.leads = []; return }
  const rows = []
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await supabase.from('leads')
      .select('id,organization_id,name,company_name,phone,email,city,state,segment,custom_segment,source,temperature,status,assigned_to,notes,converted_contact_id,converted_opportunity_id,created_at,updated_at')
      .eq('organization_id', state.orgId)
      .order('created_at', { ascending: false })
      .range(offset, offset + 499)
    if (error && ['42P01', 'PGRST205'].includes(error.code)) {
      state.leads = []
      state.leadsSchemaReady = false
      return
    }
    if (error) throw error
    rows.push(...(data || []))
    if ((data || []).length < 500) break
  }
  state.leads = rows
  state.leadsSchemaReady = true
}
async function loadLeadDailyActivity() {
  state.dailyLeadActivity = { lead_created: 0, whatsapp_sent: 0, followup_completed: 0 }
  state.dailyLeadActivitySchemaReady = false
  if (!state.orgId) return

  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  const types = Object.keys(dailyBpoGoals)
  const results = await Promise.all(types.map((activityType) => supabase.from('lead_activity_events')
    .select('id', { count: 'exact', head: true })
    .eq('organization_id', state.orgId)
    .eq('activity_type', activityType)
    .gte('created_at', start.toISOString())
    .lt('created_at', end.toISOString())))
  const missing = results.find(({ error }) => error && ['42P01', 'PGRST205'].includes(error.code))
  if (missing) return
  const failure = results.find(({ error }) => error)
  if (failure?.error) throw failure.error
  state.dailyLeadActivity = Object.fromEntries(types.map((type, index) => [type, results[index].count || 0]))
  state.dailyLeadActivitySchemaReady = true
}
async function loadServiceCatalog() {
  if (!state.orgId) return
  const { data, error } = await supabase.from('service_catalog').select('id,name,description,price_from,active,created_at').eq('organization_id', state.orgId).order('created_at', { ascending: false }).limit(200)
  if (error) throw error
  state.services = data || []
}
async function loadReceivables() {
  if (!state.orgId) return
  const { data, error } = await supabase.from('receivables').select('id,contact_id,opportunity_id,description,amount,due_date,status,paid_at,created_at,payment_method,origin_category,pix_payload,external_payment_id,payment_url,partner_organization_id,split_type,hub_commission_percent,hub_amount,partner_amount,contacts(display_name,company_name),opportunities(title)').eq('organization_id', state.orgId).order('due_date', { ascending: true }).limit(300)
  if (error && ['42P01','PGRST205'].includes(error.code)) { state.receivables = []; state.receivablesSchemaReady = false; state.financialHybridSchemaReady = false; return }
  if (error && ['42703','PGRST204'].includes(error.code)) {
    const legacy = await supabase.from('receivables')
      .select('id,contact_id,opportunity_id,description,amount,due_date,status,paid_at,created_at,contacts(display_name,company_name),opportunities(title)')
      .eq('organization_id', state.orgId).order('due_date', { ascending: true }).limit(300)
    if (legacy.error) throw legacy.error
    state.financialHybridSchemaReady = false
    state.receivablesSchemaReady = true
    state.receivables = legacy.data || []
    return
  }
  if (error) throw error
  state.financialHybridSchemaReady = true
  state.receivablesSchemaReady = true; state.receivables = data || []
}
async function loadPayables() {
  if (!state.orgId) return
  const { data, error } = await supabase.from('payables').select('id,supplier_name,description,amount,due_date,status,paid_at,created_at').eq('organization_id', state.orgId).order('due_date', { ascending: true }).limit(300)
  if (error && ['42P01','PGRST205'].includes(error.code)) { state.payables = []; state.payablesSchemaReady = false; return }
  if (error) throw error
  state.payablesSchemaReady = true; state.payables = data || []
}

async function loadPartnerNetwork() {
  state.partnerLocationSchemaReady = false
  state.partnerPixSchemaReady = false
  if (!state.orgId) return
  const [profileWithLocation, sent, received] = await Promise.all([
    supabase.from('partner_profiles').select('organization_id,public_name,summary,categories,service_regions,city,state,public_contact,status,pix_key,pix_key_type,pix_beneficiary_name').eq('organization_id', state.orgId).maybeSingle(),
    supabase.from('partner_requests').select('id,requesting_organization_id,partner_organization_id,need_summary,status,created_at').eq('requesting_organization_id', state.orgId).order('created_at', { ascending: false }).limit(50),
    supabase.from('partner_requests').select('id,requesting_organization_id,partner_organization_id,need_summary,status,created_at').eq('partner_organization_id', state.orgId).order('created_at', { ascending: false }).limit(50),
  ])
  let ownProfile = profileWithLocation
  state.partnerLocationSchemaReady = !profileWithLocation.error
  state.partnerPixSchemaReady = !profileWithLocation.error
  if (profileWithLocation.error && ['42703', 'PGRST204'].includes(profileWithLocation.error.code)) {
    state.partnerLocationSchemaReady = false
    state.partnerPixSchemaReady = false
    ownProfile = await supabase.from('partner_profiles')
      .select('organization_id,public_name,summary,categories,service_regions,public_contact,status')
      .eq('organization_id', state.orgId).maybeSingle()
  }
  const failure = ownProfile.error || (profileWithLocation.error && !['42703', 'PGRST204'].includes(profileWithLocation.error.code)) || sent.error || received.error
  if (failure) throw failure
  let directory
  try {
    directory = await fetchAllRows(() => supabase.from('partner_profiles')
      .select('organization_id,public_name,summary,categories,service_regions,city,state,public_contact,status,pix_key,pix_key_type,pix_beneficiary_name,organizations(display_name,segment,custom_segment)')
      .eq('status', 'published').order('organization_id'))
  } catch (error) {
    if (!['42703', 'PGRST204'].includes(error.code)) throw error
    state.partnerLocationSchemaReady = false
    state.partnerPixSchemaReady = false
    directory = await fetchAllRows(() => supabase.from('partner_profiles')
      .select('organization_id,public_name,summary,categories,service_regions,public_contact,status,organizations(display_name,segment,custom_segment)')
      .eq('status', 'published').order('organization_id'))
  }
  const published = directory || []
  state.partners = published.filter((profile) => profile.organization_id !== state.orgId)
  const publicIds = state.partners.map((profile) => profile.organization_id)
  if (publicIds.length) {
    const data = await fetchAllRows(() => supabase.from('service_catalog')
      .select('id,organization_id,name,description,price_from')
      .in('organization_id', publicIds).eq('active', true).order('name').order('id'))
    const profileByOrg = new Map(state.partners.map((profile) => [profile.organization_id, profile]))
    state.publicServices = data.map((service) => ({ ...service, partner: profileByOrg.get(service.organization_id) }))
  } else state.publicServices = []
  refreshPartnerMatchIndex()
  state.ownPartnerProfile = ownProfile.data || null
  state.partnerRequests = [
    ...(sent.data || []).map((item) => ({ ...item, direction: 'sent' })),
    ...(received.data || []).map((item) => ({ ...item, direction: 'received' })),
  ].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
}

async function loadReservations() {
  if (!state.orgId) return
  state.spaceCreditPackages = []
  state.spaceCreditClients = []
  state.spaceCreditContacts = []
  state.creditPackageSchemaReady = false
  state.spaceContactBeneficiarySchemaReady = false
  const expiration = await supabase.rpc('expire_space_credit_packages')
  if (expiration.error && !['PGRST202', '42883'].includes(expiration.error.code)) throw expiration.error
  const clientsPromise = ['owner', 'admin'].includes(state.role)
    ? supabase.rpc('list_space_credit_clients', { p_organization_id: state.orgId })
    : Promise.resolve({ data: [], error: null })
  const creditContactsPromise = state.contactPrivacySchemaReady
    ? fetchAllRows(() => supabase.from('contacts')
      .select('id,display_name,company_name,contact_kind,anonymized_at')
      .eq('organization_id', state.orgId).is('anonymized_at', null)
      .order('display_name', { ascending: true }))
    : Promise.resolve([])
  const [resources, reservations, packages, clients, creditContacts] = await Promise.all([
    supabase.from('bookable_resources').select('id,organization_id,organization_label,name,space_type,description,capacity,hourly_rate,opening_time,closing_time,active').order('name').limit(200),
    supabase.from('space_reservations').select('id,resource_id,requesting_organization_id,beneficiary_contact_id,starts_at,ends_at,status,purpose,created_at,credit_package_id,billed_hours,check_in_code,checked_in_at,bookable_resources(name,organization_id,organization_label,space_type,hourly_rate)').order('starts_at', { ascending: true }).limit(200),
    supabase.from('space_credit_packages').select('id,organization_id,client_organization_id,contact_id,client_organization_label,package_name,package_period,resource_type,total_hours,used_hours,valid_until,status').order('valid_until', { ascending: true }).limit(500),
    clientsPromise,
    creditContactsPromise,
  ])
  const reservationMissingColumns = reservations.error && ['42703', 'PGRST204'].includes(reservations.error.code)
  const packageContactColumnMissing = packages.error && ['42703', 'PGRST204'].includes(packages.error.code)
  let reservationRows = reservations
  if (reservationMissingColumns) {
    reservationRows = await supabase.from('space_reservations')
      .select('id,resource_id,requesting_organization_id,starts_at,ends_at,status,purpose,created_at,bookable_resources(name,organization_id,organization_label,space_type,hourly_rate)')
      .order('starts_at', { ascending: true }).limit(200)
  }
  let packageRows = packages
  if (packageContactColumnMissing) {
    packageRows = await supabase.from('space_credit_packages')
      .select('id,organization_id,client_organization_id,client_organization_label,package_name,package_period,resource_type,total_hours,used_hours,valid_until,status')
      .order('valid_until', { ascending: true }).limit(500)
  }
  const missing = [resources.error, reservationRows.error].find((error) => error && ['42P01','PGRST205'].includes(error.code))
  if (missing) { state.reservationSchemaReady = false; state.bookableResources = []; state.reservations = []; return }
  if (resources.error) throw resources.error
  if (reservationRows.error) throw reservationRows.error
  if (packageRows.error && !['42P01', 'PGRST205'].includes(packageRows.error.code)) throw packageRows.error
  if (clients.error && !['PGRST202', '42883'].includes(clients.error.code)) throw clients.error
  state.reservationSchemaReady = true
  state.bookableResources = resources.data || []
  state.reservations = reservationRows.data || []
  state.spaceContactBeneficiarySchemaReady = !reservationMissingColumns && !packageContactColumnMissing
  state.creditPackageSchemaReady = !packageRows.error && !reservationMissingColumns && !packageContactColumnMissing
  state.spaceCreditPackages = state.creditPackageSchemaReady ? packageRows.data || [] : []
  state.spaceCreditClients = clients.data || []
  state.spaceCreditContacts = creditContacts
}

async function loadPilotDashboard() {
  state.pilotMetrics = null
  state.pilotGoals = { ...pilotGoalDefaults }
  state.pilotSchemaReady = false
  if (!state.orgId) return

  const [metrics, goals] = await Promise.all([
    supabase.rpc('get_pilot_dashboard_metrics', { p_organization_id: state.orgId }),
    supabase.from('organization_pilot_goals')
      .select('new_client_goal,active_partner_goal,monthly_revenue_goal')
      .eq('organization_id', state.orgId)
      .maybeSingle(),
  ])
  const errors = [metrics.error, goals.error].filter(Boolean)
  if (errors.some((error) => ['42P01', 'PGRST202', 'PGRST205'].includes(error.code))) return
  if (errors.length) throw errors[0]
  if (!metrics.data || !goals.data) throw new Error('Os dados do Painel Piloto não foram retornados.')

  state.pilotMetrics = metrics.data
  state.pilotGoals = goals.data
  state.pilotSchemaReady = true
}

function dashboardGaugeContent(paidThisMonth) {
  const realized = paidThisMonth.reduce((sum, item) => sum + Number(item.amount || 0), 0)
  const goal = state.pilotSchemaReady ? Number(state.pilotGoals.monthly_revenue_goal) : 0
  const percentage = goal > 0 ? Math.min(Math.round(realized / goal * 100), 100) : 0
  const segmentCount = 10
  const segmentAngle = Math.PI / segmentCount
  const gap = 0.055
  const segments = Array.from({ length: segmentCount }, (_, index) => {
    const start = Math.PI - index * segmentAngle - gap / 2
    const end = Math.PI - (index + 1) * segmentAngle + gap / 2
    const x1 = 110 + 83 * Math.cos(start)
    const y1 = 101 - 83 * Math.sin(start)
    const x2 = 110 + 83 * Math.cos(end)
    const y2 = 101 - 83 * Math.sin(end)
    const active = goal > 0 && index < Math.round(percentage / 10)
    return `<path class="goal-gauge-segment ${active ? 'active' : ''}" d="M ${x1.toFixed(2)} ${y1.toFixed(2)} A 83 83 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)}"/>`
  }).join('')
  return `<section class="dashboard-card dashboard-gauge-card"><div class="dashboard-card-heading"><div><p class="eyebrow">META DO MÊS</p><h2>Receita recebida</h2></div><span class="dashboard-card-icon lavender">◎</span></div><svg class="goal-gauge" viewBox="0 0 220 126" role="img" aria-label="${goal > 0 ? `${percentage}% da meta de receita mensal` : 'Meta mensal indisponível'}">${segments}<text class="goal-gauge-percent" x="110" y="91" text-anchor="middle">${goal > 0 ? `${percentage}%` : '—'}</text><text class="goal-gauge-caption" x="110" y="110" text-anchor="middle">${goal > 0 ? 'da meta mensal' : 'meta indisponível'}</text></svg><div class="goal-gauge-summary"><div><span>Realizado</span><b>${money(realized)}</b></div><div><span>Meta</span><b>${goal > 0 ? money(goal) : 'Não definida'}</b></div></div></section>`
}

function dashboardFunnelContent(openOpportunities, closedOpportunities) {
  const won = closedOpportunities.filter((item) => item.status === 'won').length
  const lost = closedOpportunities.filter((item) => item.status === 'lost').length
  const total = openOpportunities.length + won + lost
  const maximum = Math.max(1, total)
  const top = 28
  const bottom = 184
  const plotHeight = bottom - top
  const yAt = (value) => bottom - value / maximum * plotHeight
  const bars = [
    { label: 'Oportunidades', value: total, start: 0, end: total, type: 'total' },
    { label: 'Ganhos', value: won, start: total, end: total - won, type: 'won' },
    { label: 'Perdidas', value: lost, start: total - won, end: openOpportunities.length, type: 'lost' },
    { label: 'Em aberto', value: openOpportunities.length, start: 0, end: openOpportunities.length, type: 'total' },
  ]
  const svgBars = bars.map((bar, index) => {
    const x = 48 + index * 132
    const width = 58
    const y1 = yAt(bar.start)
    const y2 = yAt(bar.end)
    const height = Math.max(2, Math.abs(y2 - y1))
    const y = Math.min(y1, y2)
    const labelValue = bar.type === 'won' || bar.type === 'lost' ? `−${bar.value}` : String(bar.value)
    const fill = bar.type === 'won' ? '#00B85C' : bar.type === 'lost' ? '#FF5A36' : '#0F1E2E'
    const connector = index < bars.length - 1
      ? `<line class="waterfall-connector" x1="${x + width}" y1="${yAt(bar.end)}" x2="${x + 132}" y2="${yAt(bar.end)}"/>`
      : ''
    return `${connector}<g class="waterfall-bar"><rect class="waterfall-track" x="${x}" y="${top}" width="${width}" height="${plotHeight}" rx="7"/><rect class="waterfall-value ${bar.type}" x="${x}" y="${y}" width="${width}" height="${height}" rx="7"/><text class="waterfall-value-label" x="${x + width / 2}" y="${Math.max(16, y - 8)}" text-anchor="middle">${labelValue}</text><text class="waterfall-category-label" x="${x + width / 2}" y="211" text-anchor="middle">${esc(bar.label)}</text></g>`
  }).join('')
  return `<section class="dashboard-card waterfall-card"><div class="dashboard-card-heading"><div><p class="eyebrow">MOVIMENTO DO FUNIL</p><h2>Oportunidades e resultados</h2><p>Composição atual do pipeline</p></div><span class="dashboard-card-icon">↗</span></div><div class="waterfall-chart-scroll"><svg class="waterfall-chart" viewBox="0 0 560 226" role="img" aria-label="Gráfico de cascata: ${total} oportunidades, ${won} ganhos, ${lost} perdidos e ${openOpportunities.length} em aberto"><defs><pattern id="waterfall-hatch" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#f4f5f7"/><line x1="0" y1="0" x2="0" y2="8" stroke="#d7dce3" stroke-width="3"/></pattern></defs>${svgBars}<line class="waterfall-baseline" x1="30" y1="${bottom}" x2="530" y2="${bottom}"/></svg></div><div class="chart-legend"><span><i class="navy"></i>Pipeline</span><span><i class="green"></i>Ganhos</span><span><i class="coral"></i>Perdas</span></div></section>`
}

function dashboardStageNetworkContent(openOpportunities, activeStages) {
  const stageValues = activeStages.map(([key, label]) => {
    const opportunities = openOpportunities.filter((item) => item.stage === key)
    return {
      label,
      count: opportunities.length,
      riskCount: opportunities.filter((item) => dueByToday(item.next_action_at)).length,
      value: opportunities.reduce((sum, item) => sum + Number(item.expected_value || 0), 0),
    }
  })
  const maxStageCount = Math.max(1, ...stageValues.map((item) => item.count))
  const stageRows = stageValues.map((item, index) => {
    const previousCount = index ? stageValues[index - 1].count : null
    const conversion = index === 0
      ? 'Etapa inicial'
      : previousCount ? `${Math.round(item.count / previousCount * 100)}% vs. anterior` : 'Sem base anterior'
    return `<div class="pipeline-stage-row"><div class="pipeline-stage-heading"><b>${esc(item.label)}</b><span>${item.count}</span>${item.riskCount ? `<small class="risk-badge">${item.riskCount} em risco</small>` : ''}</div><progress value="${item.count}" max="${maxStageCount}" aria-label="${esc(item.label)}: ${item.count} oportunidades"></progress><div class="pipeline-stage-meta"><span>${money(item.value)}</span><small>${conversion}</small></div></div>`
  }).join('')
  const stageContent = stageValues.length
    ? stageRows
    : '<p class="chart-empty">Não há etapas comerciais configuradas.</p>'
  const stageRisk = stageValues.reduce((sum, item) => sum + item.riskCount, 0)
  return `<section class="dashboard-card pipeline-stage-card"><div class="dashboard-card-heading"><div><p class="eyebrow">CARTEIRA COMERCIAL</p><h2>Pipeline por etapa</h2></div><span class="dashboard-card-icon">▤</span></div><div class="pipeline-stage-list">${stageContent}</div><p class="pipeline-stage-summary">${stageRisk ? `${stageRisk} oportunidade(s) com follow-up vencido ou para hoje` : 'Conversão observada entre as etapas atuais'}</p></section>`
}

function dashboardPartnerGoalContent() {
  const current = state.pilotSchemaReady
    ? Number(state.pilotMetrics.active_partners || 0)
    : state.partners.length
  const goal = state.pilotSchemaReady ? Number(state.pilotGoals.active_partner_goal || 0) : 0
  const scale = Math.max(1, current, goal)
  const chartTop = 28
  const baseline = 155
  const chartHeight = baseline - chartTop
  const currentHeight = current / scale * chartHeight
  const goalHeight = goal / scale * chartHeight
  const currentPercent = goal > 0 ? Math.round(current / goal * 100) : null
  return `<section class="dashboard-card partner-goal-card"><div class="dashboard-card-heading"><div><p class="eyebrow">REDE DO ESCRITÓRIO</p><h2>Parceiros vs. meta</h2></div><span class="dashboard-card-icon">◇</span></div><div class="partner-goal-chart-wrap"><svg class="partner-goal-chart" viewBox="0 0 250 205" role="img" aria-label="${current} parceiros ativos${goal > 0 ? ` de uma meta de ${goal}` : ', meta não definida'}"><defs><pattern id="partner-goal-hatch" width="8" height="8" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#f4f5f7"/><line x1="0" y1="0" x2="0" y2="8" stroke="#d7dce3" stroke-width="3"/></pattern></defs><line class="partner-goal-baseline" x1="32" y1="${baseline}" x2="218" y2="${baseline}"/><rect class="partner-goal-bar actual" x="66" y="${baseline - currentHeight}" width="48" height="${Math.max(2, currentHeight)}" rx="8"/><rect class="partner-goal-bar target" x="136" y="${baseline - goalHeight}" width="48" height="${Math.max(2, goalHeight)}" rx="8"/><text class="partner-goal-value" x="90" y="${Math.max(18, baseline - currentHeight - 9)}" text-anchor="middle">${currentPercent === null ? current : `${currentPercent}%`}</text><text class="partner-goal-value" x="160" y="${Math.max(18, baseline - goalHeight - 9)}" text-anchor="middle">${goal > 0 ? '100%' : '—'}</text><text class="partner-goal-label" x="90" y="177" text-anchor="middle">Atual</text><text class="partner-goal-label" x="160" y="177" text-anchor="middle">Meta</text></svg></div><div class="partner-goal-summary"><span><b>${current}</b> parceiro(s) ativo(s)</span><span><b>${goal > 0 ? goal : '—'}</b> ${goal > 0 ? 'na meta' : 'meta não definida'}</span></div><div class="partner-network-stats"><span>Pedidos enviados <b>${state.partnerRequests.filter((item) => item.direction === 'sent').length}</b></span><span>Recebidos <b>${state.partnerRequests.filter((item) => item.direction === 'received').length}</b></span><span>Concluídos <b>${state.partnerRequests.filter((item) => item.direction === 'received' && item.status === 'completed').length}</b></span></div></section>`
}

function dashboardVelocityContent(openOpportunities) {
  const ages = openOpportunities
    .map((item) => (Date.now() - new Date(item.created_at).getTime()) / 86400000)
    .filter((days) => Number.isFinite(days) && days >= 0)
  const averageDays = ages.length ? Math.round(ages.reduce((sum, days) => sum + days, 0) / ages.length) : null
  const today = new Date()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const overdueTasks = state.tasks.filter((task) => task.due_at && String(task.due_at).slice(0, 10) < todayKey).length
  return `<section class="dashboard-card velocity-card"><div class="dashboard-card-heading"><div><p class="eyebrow">RITMO DA OPERAÇÃO</p><h2>Velocidade operacional</h2></div><span class="dashboard-card-icon">◷</span></div><div class="velocity-metrics"><article class="velocity-metric"><span class="velocity-icon">⌁</span><small>Tempo no funil · média</small><b>${averageDays === null ? '—' : `${averageDays} dias`}</b><span>${ages.length} oportunidade(s) em aberto</span></article><article class="velocity-metric"><span class="velocity-icon alert">!</span><small>Pendências vencidas</small><b>${overdueTasks}</b><span>${state.tasks.length} tarefa(s) em aberto</span></article></div></section>`
}

function dashboardOutcomeDonutContent(mode = state.dashboardOutcomeMode) {
  const closed = state.opportunities.filter((item) => item.status === (mode === 'won' ? 'won' : 'lost'))
  const groups = new Map()
  closed.forEach((item) => {
    const reason = mode === 'won'
      ? (stagesForOrg().find(([key]) => key === item.stage)?.[1] || 'Etapa registrada')
      : String(item.loss_reason || '').trim() || 'Motivo não informado'
    groups.set(reason, (groups.get(reason) || 0) + 1)
  })
  const entries = [...groups.entries()].sort((a, b) => b[1] - a[1])
  const total = entries.reduce((sum, [, count]) => sum + count, 0)
  const colors = ['#10B981', '#7C3AED', '#F06548', '#38BDF8', '#F59E0B', '#64748B']
  const circumference = 2 * Math.PI * 48
  let offset = 0
  const segments = entries.map(([label, count], index) => {
    const length = total ? count / total * circumference : 0
    const circle = `<circle class="outcome-donut-segment" cx="60" cy="60" r="48" fill="none" stroke="${colors[index % colors.length]}" stroke-width="17" stroke-dasharray="${length} ${circumference - length}" stroke-dashoffset="${-offset}"/>`
    offset += length
    return { label, count, color: colors[index % colors.length], circle }
  })
  const legend = segments.map(({ label, count, color }) => `<li><span style="--legend-color:${color}"></span><b>${esc(label)}</b><small>${total ? Math.round(count / total * 100) : 0}% · ${count}</small></li>`).join('')
  return `<section class="dashboard-card outcome-chart-card"><div class="dashboard-card-heading"><div><p class="eyebrow">RESULTADOS REGISTRADOS</p><h2>Ganhos vs. perdidos</h2></div><span class="dashboard-card-icon coral">◔</span></div><div class="outcome-toggle" role="group" aria-label="Escolher resultados para detalhar"><button type="button" class="${mode === 'won' ? 'active' : ''}" data-outcome-mode="won" aria-pressed="${mode === 'won'}">Ganhos</button><button type="button" class="${mode === 'lost' ? 'active' : ''}" data-outcome-mode="lost" aria-pressed="${mode === 'lost'}">Perdidos</button></div><div class="outcome-chart-content"><div class="outcome-donut-wrap"><svg class="outcome-donut" viewBox="0 0 120 120" role="img" aria-label="${total} oportunidades ${mode === 'won' ? 'ganhas agrupadas por etapa final' : 'perdidas agrupadas por motivo'}"><circle class="outcome-donut-track" cx="60" cy="60" r="48" fill="none" stroke-width="17"/>${segments.map((segment) => segment.circle).join('')}<text x="60" y="59" text-anchor="middle">${total}</text><text class="outcome-donut-caption" x="60" y="75" text-anchor="middle">${mode === 'won' ? 'ganhos' : 'perdidos'}</text></svg></div>${total ? `<ul class="outcome-legend">${legend}</ul>` : `<p class="chart-empty">Ainda não há oportunidades ${mode === 'won' ? 'ganhas' : 'perdidas'} para detalhar.</p>`}</div><p class="outcome-chart-note">${mode === 'won' ? 'Ganhos agrupados pela etapa registrada ao encerrar.' : 'Perdas agrupadas pelo motivo informado no encerramento.'}</p></section>`
}

function dashboardChartsContent(openOpportunities, closedOpportunities, activeStages, paidThisMonth) {
  return `<section class="dashboard-executive" data-module-view="overview"><div class="dashboard-chart-row dashboard-primary-row">${dashboardFunnelContent(openOpportunities, closedOpportunities)}${dashboardGaugeContent(paidThisMonth)}</div><div class="dashboard-chart-row dashboard-insight-row">${dashboardStageNetworkContent(openOpportunities, activeStages)}${dashboardPartnerGoalContent()}${dashboardVelocityContent(openOpportunities)}</div><div class="dashboard-outcome-row" id="outcome-chart-container">${dashboardOutcomeDonutContent()}</div></section>`
}

function renderWorkspace() {
  const org = state.orgs.find((item) => item.id === state.orgId)
  const canCreate = ['owner', 'admin', 'member'].includes(state.role)
  const organizations = `${state.orgs.map((item) => `<option value="${item.id}" ${item.id === state.orgId ? 'selected' : ''}>${esc(item.display_name)}</option>`).join('')}<option value="${createOrganizationOptionValue}">＋ Criar nova organização</option>`
  const openOpportunities = state.opportunities.filter((item) => item.status === 'open')
  const wonOpportunities = state.opportunities.filter((item) => item.status === 'won')
  const closedOpportunities = state.opportunities.filter((item) => item.status === 'won' || item.status === 'lost')
  const activeStages = stagesForOrg()
  const grouped = activeStages.map(([key, label]) => {
    const rows = openOpportunities.filter((item) => item.stage === key)
    return `<section class="stage-column" data-stage="${key}"><header><span>${label}</span><b>${rows.length}</b></header><div class="stage-cards">${rows.length ? rows.map(opportunityCard).join('') : '<div class="stage-empty">Nenhuma oportunidade</div>'}</div></section>`
  }).join('')
  const total = openOpportunities.reduce((sum, item) => sum + Number(item.expected_value || 0), 0)
  const wonTotal = wonOpportunities.reduce((sum, item) => sum + Number(item.expected_value || 0), 0)
  const taskRows = state.tasks.length ? state.tasks.map(taskCard).join('') : '<div class="tasks-empty">Nenhum acompanhamento em aberto. Use “Adicionar acompanhamento” em uma oportunidade para criar o primeiro.</div>'
  const closedRows = closedOpportunities.length ? closedOpportunities.slice(0, 10).map(closedOpportunityRow).join('') : '<div class="tasks-empty">Ainda não há oportunidades encerradas.</div>'
  const today = new Date(); const localToday = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`
  const openReceivables = state.receivables.filter((item) => item.status === 'open')
  const overdueReceivables = openReceivables.filter((item) => item.due_date < localToday)
  const openPayables = state.payables.filter((item) => item.status === 'open')
  const overduePayables = openPayables.filter((item) => item.due_date < localToday)
  const paidThisMonth = state.receivables.filter((item) => item.status === 'paid' && item.paid_at && new Date(item.paid_at).getMonth() === today.getMonth() && new Date(item.paid_at).getFullYear() === today.getFullYear())
  const gettingStartedSteps = [
    { title: 'Cadastre seu primeiro contato', description: 'Organize clientes e pessoas importantes.', done: state.contacts.length > 0, view: 'contacts' },
    { title: 'Registre uma oportunidade', description: 'Leve uma necessidade para o funil comercial.', done: state.opportunities.length > 0, view: 'opportunities' },
    { title: 'Apresente um serviço', description: 'Cadastre uma oferta para sua empresa.', done: state.services.length > 0, view: 'partners' },
    { title: 'Convide alguém para a equipe', description: 'Compartilhe a operação com outra pessoa.', done: state.members.length > 1, view: 'team' },
  ]
  const setupProgress = gettingStartedSteps.filter((step) => step.done).length
  const gettingStartedContent = `<section class="getting-started" data-module-view="overview"><div class="getting-started-heading"><div><p class="eyebrow">CONFIGURAÇÃO INICIAL</p><h2>Prepare seu espaço de trabalho</h2><p>Quatro passos para começar a organizar a operação da empresa.</p></div><b>${setupProgress} de ${gettingStartedSteps.length}</b></div><div class="getting-started-grid">${gettingStartedSteps.map((step, index) => `<article class="getting-started-step ${step.done ? 'complete' : ''}"><span class="step-marker">${step.done ? '✓' : index + 1}</span><div><b>${esc(step.title)}</b><span>${esc(step.description)}</span></div><button type="button" class="button quiet getting-started-open" data-view="${step.view}">${step.done ? 'Revisar' : 'Abrir'}</button></article>`).join('')}</div></section>`
  const attentionItems = [
    { title: 'Acompanhamentos vencidos ou para hoje', count: state.tasks.filter((item) => dueByToday(item.due_at)).length, description: 'Tarefas abertas com prazo até hoje.', view: 'overview' },
    { title: 'Follow-ups comerciais para hoje', count: openOpportunities.filter((item) => dueByToday(item.next_action_at)).length, description: 'Oportunidades com próximo contato vencido ou marcado para hoje.', view: 'opportunities' },
    { title: 'Cobranças vencidas', count: overdueReceivables.length, description: 'Valores a receber que passaram do vencimento.', view: 'finance' },
    { title: 'Contas vencidas', count: overduePayables.length, description: 'Despesas em aberto que passaram do vencimento.', view: 'finance' },
    { title: 'Pedidos de parceiros aguardando resposta', count: state.partnerRequests.filter((item) => item.direction === 'received' && item.status === 'submitted').length, description: 'Solicitações recebidas ainda não respondidas.', view: 'partners' },
    { title: 'Reservas aguardando confirmação', count: state.reservations.filter((item) => item.status === 'requested').length, description: 'Pedidos de espaço ainda pendentes.', view: 'reservations' },
  ].filter((item) => item.count > 0)
  const attentionContent = `<section class="operations-alerts" data-module-view="overview"><div class="panel-heading"><div><h2>Pendências da operação</h2><p>Itens que precisam de acompanhamento</p></div><span>${attentionItems.reduce((sum, item) => sum + item.count, 0)} pendência(s)</span></div>${attentionItems.length ? `<div class="operations-alert-grid">${attentionItems.map((item) => `<article class="operations-alert"><div class="operations-alert-count">${item.count}</div><div class="operations-alert-copy"><b>${esc(item.title)}</b><span>${esc(item.description)}</span></div><button type="button" class="button outline operations-alert-open" data-view="${item.view}">Abrir</button></article>`).join('')}</div>` : '<div class="operations-clear"><span>✓</span><div><b>Nenhuma pendência urgente</b><small>Não há itens vencidos ou aguardando resposta agora.</small></div></div>'}</section>`
  app.innerHTML = `
    <div class="app-shell">
  <aside class="sidebar">
    <div class="side-label">ESPAÇO DE TRABALHO</div>
    <label class="org-select-label"><select id="org-select">${organizations}</select></label>
    <nav class="side-nav">
      <a class="nav-item" data-view="overview" href="#overview"><span>▦</span><b>Visão geral</b></a>
      <a class="nav-item" data-view="opportunities" href="#pipeline"><span>◉</span><b>Oportunidades</b></a>
      <a class="nav-item" data-view="contacts" href="#contacts"><span>♙</span><b>Contatos</b></a>
      <a class="nav-item" data-view="finance" href="#finance"><span>R$</span><b>Financeiro</b></a>
      <a class="nav-item" data-view="team" href="#team"><span>♧</span><b>Equipe</b></a>
      <a class="nav-item" data-view="partners" href="#partners"><span>◇</span><b>Rede de parceiros</b></a>
      <a class="nav-item" data-view="reservations" href="#reservations"><span>▣</span><b>Espaços e reservas</b></a>
    </nav>
  </aside>

  <main class="main-content">
    <header class="topbar">
      <div class="topbar-brand">
        <img src="/logo-o-escritorio.png" alt="O Escritório">
      </div>

      <span data-page-title hidden></span>
      <div class="side-brand" hidden></div>
      <div class="sidebar-bottom" hidden></div>

      <div class="topbar-actions">
        <button type="button" class="top-tool-btn" id="open-spotlight-search" title="Busca Rápida (Ctrl+K)" aria-label="Buscar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        </button>

        <div class="top-notif-wrap">
          <button type="button" class="top-tool-btn" id="toggle-notifications" title="Notificações e Alertas" aria-label="Notificações">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
            ${(state.tasks.length + openReceivables.length) > 0 ? `<span class="notif-dot">${state.tasks.length + openReceivables.length}</span>` : ''}
          </button>
          <div class="notif-dropdown" id="notif-dropdown" hidden>
            <div class="notif-head"><b>Central de Avisos</b><span>${state.tasks.length + openReceivables.length} pendente(s)</span></div>
            <div class="notif-body">
              <p><b>${state.tasks.length}</b> tarefa(s) de acompanhamento em aberto</p>
              <p><b>${openReceivables.length}</b> cobrança(s) aguardando recebimento</p>
              <p><b>${openOpportunities.length}</b> oportunidade(s) ativas no funil</p>
            </div>
          </div>
        </div>

        <button type="button" class="top-tool-btn" id="toggle-fullscreen" title="Expandir Tela Cheia" aria-label="Tela Cheia">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
        </button>

        <button type="button" class="top-guide-pill" id="open-quick-guide" title="Abrir Assistente Rápido IA">
          <span>◈</span> Guia IA
        </button>

        <div class="topbar-user">
          <div class="avatar">${esc((state.session.user.email || 'U')[0].toUpperCase())}</div>
          <div class="user-meta">
            <b>${esc(state.session.user.email)}</b>
            <span>${esc(state.role)}</span>
          </div>
          <button id="logout" class="top-tool-btn" title="Sair da conta" aria-label="Sair">↗</button>
        </div>
      </div>
    </header>

    <dialog id="quick-guide-dialog" class="guide-dialog">
      <div class="guide-box">
        <div class="guide-head">
          <div>
            <span class="guide-badge">COPILOTO O ESCRITÓRIO</span>
            <h3>Assistente Rápido IA</h3>
          </div>
          <button type="button" class="icon-button" id="close-quick-guide">×</button>
        </div>
        <div class="guide-messages" id="guide-messages">
          <div class="guide-msg bot">Olá! Sou o assistente rápido de <b>O Escritório</b>. Pergunte como usar qualquer módulo do sistema ou peça dicas comerciais para seus clientes e parceiros.</div>
        </div>
        <form id="quick-guide-form" class="guide-form">
          <input id="quick-guide-input" type="text" required placeholder="Ex.: Como cadastrar um pacote de horas ou abordar um cliente?">
          <button type="submit" class="button primary">Enviar</button>
        </form>
      </div>
    </dialog>

    <dialog id="spotlight-dialog" class="spotlight-dialog">
      <div class="spotlight-box">
        <div class="spotlight-input-row">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input id="spotlight-input" type="search" placeholder="Ir para módulo, buscar contato ou oportunidade..." autocomplete="off">
          <button type="button" class="icon-button" id="close-spotlight">×</button>
        </div>
        <div class="spotlight-results" id="spotlight-results">
          <a href="#overview" class="spot-item" data-close-spot><b>Visão geral</b><span>Painel executivo e indicadores</span></a>
          <a href="#pipeline" class="spot-item" data-close-spot><b>Oportunidades</b><span>Funil comercial e negociações</span></a>
          <a href="#contacts" class="spot-item" data-close-spot><b>Contatos</b><span>Agenda de clientes e empresas</span></a>
          <a href="#finance" class="spot-item" data-close-spot><b>Financeiro</b><span>Pix nativo, vendas rápidas e contas</span></a>
          <a href="#reservations" class="spot-item" data-close-spot><b>Espaços e reservas</b><span>Salas, estúdio e banco de horas</span></a>
          <a href="#partners" class="spot-item" data-close-spot><b>Rede de parceiros</b><span>Ecossistema e pedidos de serviço</span></a>
          <a href="#leads" class="spot-item" data-close-spot><b>Prospecção de leads</b><span>Captação e roteiros WhatsApp</span></a>
          <a href="#assistant" class="spot-item" data-close-spot><b>Consultor IA</b><span>Agentes especialistas e Caderno da Empresa</span></a>
        </div>
      </div>
    </dialog>

    <div class="page-content">

<div class="page-heading"><div><p class="eyebrow" data-page-eyebrow>PAINEL DE OPERAÇÃO</p><h1 data-page-heading>Bom trabalho, ${esc((state.session.user.email || '').split('@')[0])}.</h1><p class="muted" data-page-description>Acompanhe o movimento de ${esc(org?.display_name || 'sua empresa')}.</p></div><button class="button primary" id="new-opportunity" ${canCreate ? '' : 'disabled'}>＋ &nbsp;Nova oportunidade</button></div>
      <div id="notice" class="notice" hidden></div><section class="metric-grid"><article class="metric-card"><span>Oportunidades abertas</span><strong>${openOpportunities.length}</strong><small>Em andamento no funil</small></article><article class="metric-card"><span>Valor potencial aberto</span><strong>${money(total)}</strong><small>Estimativa das negociações em andamento</small></article><article class="metric-card"><span>Negócios ganhos</span><strong>${wonOpportunities.length}</strong><small>${money(wonTotal)} em valor estimado</small></article><article class="metric-card accent"><span>Acompanhamentos abertos</span><strong>${state.tasks.length}</strong><small>Tarefas pendentes</small></article></section>${gettingStartedContent}${attentionContent}
      <section class="pipeline-panel" id="pipeline"><div class="panel-heading"><div><h2>Funil de oportunidades</h2><p>Etapas adaptadas para ${esc(segmentLabel(org))}; arraste os cartões ou escolha uma etapa</p></div><button class="button outline" id="refresh">Atualizar ↻</button></div><div class="pipeline-board">${grouped}</div></section>
      <section class="tasks-panel"><div class="panel-heading"><div><h2>Acompanhamentos</h2><p>Tarefas em aberto ligadas às oportunidades</p></div></div><div class="tasks-list">${taskRows}</div></section>
      <section class="tasks-panel results-panel"><div class="panel-heading"><div><h2>Resultados encerrados</h2><p>Oportunidades ganhas ou perdidas recentemente</p></div></div><div class="results-list">${closedRows}</div></section>
      <section class="receivables-panel" id="finance">
        <div class="panel-heading"><div><h2>Valores a receber</h2><p>Pix Copia e Cola/QR, dinheiro físico e registros manuais; as baixas são confirmadas pela equipe.</p></div><div class="finance-toolbar"><button class="button outline" id="new-receivable" ${canCreate ? '' : 'disabled'}>＋ Nova cobrança</button><button class="button primary" id="new-quick-sale" ${canCreate && state.financialHybridSchemaReady ? '' : 'disabled'}>Venda rápida / avulso</button></div></div>
        ${state.financialHybridSchemaReady ? `<div class="receivables-summary"><article><span>Em aberto</span><b>${money(openReceivables.reduce((sum,item) => sum + Number(item.amount),0))}</b><small>${openReceivables.length} cobrança(s)</small></article><article><span>Em atraso</span><b>${money(overdueReceivables.reduce((sum,item) => sum + Number(item.amount),0))}</b><small>${overdueReceivables.length} cobrança(s)</small></article><article><span>Recebido neste mês</span><b>${money(paidThisMonth.reduce((sum,item) => sum + Number(item.amount),0))}</b><small>${paidThisMonth.length} recebimento(s) registrado(s)</small></article></div><div class="receivables-list">${state.receivables.length ? state.receivables.map(receivableCard).join('') : '<div class="tasks-empty">Nenhuma cobrança registrada.</div>'}</div>` : '<div class="reservation-setup"><b>Financeiro híbrido aguardando ativação</b><p>Aplique a migration <code>20261221180000_financial_hybrid_pix_split.sql</code> no Supabase para habilitar Pix, vendas rápidas e splits.</p></div>'}
      </section>
      ${organizationPixSettingsContent(org)}
      ${paymentProviderStatusContent()}
      <section class="payables-panel"><div class="panel-heading"><div><h2>Contas a pagar</h2><p>Despesas previstas e pagamentos informados pela equipe</p></div><button class="button outline" id="new-payable" ${canCreate ? '' : 'disabled'}>＋ Nova conta</button></div>${state.payablesSchemaReady ? `<div class="receivables-summary"><article><span>A pagar</span><b>${money(openPayables.reduce((sum,item) => sum + Number(item.amount),0))}</b><small>${openPayables.length} conta(s)</small></article><article><span>Em atraso</span><b>${money(overduePayables.reduce((sum,item) => sum + Number(item.amount),0))}</b><small>${overduePayables.length} conta(s)</small></article><article><span>Pagas neste mês</span><b>${money(state.payables.filter((item) => item.status==='paid' && item.paid_at && new Date(item.paid_at).getMonth()===today.getMonth() && new Date(item.paid_at).getFullYear()===today.getFullYear()).reduce((sum,item) => sum + Number(item.amount),0))}</b><small>Registro manual</small></article></div><div class="receivables-list">${state.payables.length ? state.payables.map(payableCard).join('') : '<div class="tasks-empty">Nenhuma conta a pagar cadastrada.</div>'}</div>` : '<div class="reservation-setup"><b>Contas a pagar aguardando ativação</b><p>A tabela de contas a pagar ainda não está disponível neste banco. Sincronize a migração financeira antes de usar esta área.</p></div>'}</section>
      <section class="contacts-panel" id="contacts"><div class="panel-heading"><div><h2>Agenda de contatos</h2><p>Contatos e empresas deste espaço de trabalho</p></div><button class="button primary" id="new-contact" ${canCreate ? '' : 'disabled'}>＋ Novo contato</button></div><div class="contacts-toolbar"><input id="contact-search" type="search" placeholder="Buscar por nome, empresa ou e-mail" aria-label="Buscar contatos"><span>${state.contacts.length} contatos</span></div><div class="contacts-list" id="contacts-list">${contactsContent(state.contacts, canCreate)}</div></section>
      <section class="team-panel" id="team"><div class="panel-heading"><div><h2>Equipe e convites</h2><p>${state.members.length} integrante(s) ativo(s) neste espaço de trabalho</p></div><button class="button outline" id="new-team-invite" ${['owner','admin'].includes(state.role) ? '' : 'disabled'}>Convidar integrante</button></div><div class="team-summary">${teamMembersContent(state.members)}</div><form id="team-invite-form" class="team-invite-form" ${state.showInviteForm ? '' : 'hidden'}><div id="team-invite-notice" class="notice" hidden></div><div class="form-row"><label>E-mail do convidado<input name="email" type="email" required maxlength="254" placeholder="pessoa@empresa.com"></label><label>Acesso<select name="role"><option value="member">Integrante</option><option value="admin">Administrador</option><option value="viewer">Somente leitura</option></select></label></div><p class="tiny muted">O código de convite será mostrado aqui. Compartilhe-o com a pessoa por seu canal habitual; a plataforma não envia e-mail automaticamente. O convidado precisa confirmar o e-mail da conta antes de aceitar.</p><button class="button primary" type="submit">Criar convite</button></form>${state.invitationCode ? `<div class="invite-code-card"><div><b>Convite criado</b><span>Compartilhe este código com o e-mail indicado. A pessoa deve entrar na conta com esse mesmo e-mail.</span><code>${esc(state.invitationCode)}</code></div><button class="button outline" id="copy-invitation">Copiar código</button></div>` : ''}<div class="team-accept"><div><b>Recebeu um convite?</b><span>Insira o código para entrar neste espaço. O convite só funciona para o e-mail ao qual foi enviado.</span></div><form id="workspace-accept-invite" class="inline-invite-form"><input name="invite_id" required placeholder="Código do convite"><button class="button outline" type="submit">Aceitar convite</button></form></div></section>
      <section class="partners-panel" id="partners"><div class="panel-heading"><div><h2>Rede de parceiros</h2><p>Encontre serviços dentro do ecossistema e apresente sua própria organização</p></div><button class="button primary" id="manage-partner-profile" ${['owner','admin'].includes(state.role) ? '' : 'disabled'}>${state.ownPartnerProfile ? 'Editar meu perfil' : 'Criar meu perfil'}</button></div><div class="own-profile-note">${state.ownPartnerProfile ? `<b>${esc(state.ownPartnerProfile.public_name || org?.display_name)}</b><span>${state.ownPartnerProfile.status === 'published' ? 'Perfil publicado no catálogo' : 'Perfil em rascunho, ainda não aparece para parceiros'}</span>` : '<span>Publique um perfil para que outras organizações encontrem seus serviços.</span>'}</div><div class="panel-heading service-catalog-heading"><div><h2>Meus serviços</h2><p>Ofertas e valores iniciais desta organização. Ao publicar o perfil, serviços ativos aparecem para os parceiros.</p></div><button class="button outline" id="new-service" ${['owner','admin'].includes(state.role) ? '' : 'disabled'}>Adicionar serviço</button></div><div class="service-catalog-list">${serviceCatalogContent(state.services)}</div><div class="panel-heading public-catalog-heading"><div><h2>Serviços dos parceiros</h2><p>Ofertas ativas de organizações com perfil publicado</p></div><span>${state.publicServices.length} serviços</span></div><div class="public-service-grid">${state.publicServices.length ? state.publicServices.map(publicServiceCard).join('') : '<div class="tasks-empty">Ainda não há serviços públicos cadastrados por parceiros.</div>'}</div><div class="partner-grid">${state.partners.length ? state.partners.map((partner) => partnerCard(partner, canCreate)).join('') : '<div class="tasks-empty">Ainda não há perfis publicados de outras organizações. Convide parceiros para apresentarem seus serviços aqui.</div>'}</div><div class="panel-heading request-heading"><div><h2>Pedidos de serviço</h2><p>Pedidos enviados e recebidos por esta organização</p></div></div><div class="request-list">${partnerRequestsContent(state.partnerRequests)}</div></section>
      <section class="reservations-panel" id="reservations"><div class="panel-heading"><div><h2>Espaços e reservas</h2><p>Salas de reunião, mesas privativas e estúdio de podcast</p></div><button class="button primary" id="new-resource" ${['owner','admin'].includes(state.role) ? '' : 'disabled'}>Cadastrar espaço</button></div>${state.reservationSchemaReady ? `<div class="reservation-columns"><div><h3>Espaços disponíveis</h3><div class="resource-grid">${state.bookableResources.filter((resource) => resource.active).length ? state.bookableResources.filter((resource) => resource.active).map(resourceCard).join('') : '<div class="tasks-empty">Nenhum espaço cadastrado ainda. Cadastre as salas, mesas ou o estúdio disponíveis.</div>'}</div></div><div><h3>Reservas e solicitações</h3><div class="reservation-list">${state.reservations.length ? state.reservations.map(reservationCard).join('') : '<div class="tasks-empty">Nenhuma reserva neste espaço de trabalho.</div>'}</div></div></div><section class="credit-packages-section"><div class="panel-heading"><div><h2>Pacotes e Banco de Horas</h2><p>Créditos concedidos a empresas clientes e parceiras</p></div><button type="button" class="button outline" id="new-credit-package" ${state.creditPackageSchemaReady && ['owner','admin'].includes(state.role) ? '' : 'disabled'}>＋ Conceder pacote</button></div>${state.creditPackageSchemaReady ? spaceCreditPackagesContent() : '<div class="reservation-setup"><b>Pacotes aguardando ativação</b><p>Aplique a migration <code>20261220190000_space_credits_vouchers.sql</code> no Supabase para habilitar pacotes, abatimentos e vouchers de check-in.</p></div>'}</section>` : '<div class="reservation-setup"><b>Preparando agenda de reservas</b><p>A estrutura segura de reservas está no repositório. Aplique a nova migração SQL no projeto Supabase para ativar este módulo.</p></div>'}</section>
      ${leadsPanelContent(canCreate)}
      ${dataManagementPanel()}
      <p class="privacy-note">Os dados são isolados por organização. Um pedido só é enviado após você autorizar o compartilhamento do texto com o parceiro escolhido.</p></div></main></div>
    <dialog id="opportunity-dialog"><form id="opportunity-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">CRM · NOVO REGISTRO</p><h2>Nova oportunidade</h2></div><button type="button" class="icon-button" id="close-dialog" aria-label="Fechar">×</button></div><div id="dialog-notice" class="notice" hidden></div><label>Vincular contato existente<select name="contact_id" id="opportunity-contact"><option value="">Cadastrar um novo contato</option>${state.contacts.map((contact) => `<option value="${contact.id}">${esc(contact.display_name)}${contact.company_name ? ` · ${esc(contact.company_name)}` : ''}</option>`).join('')}</select></label><div id="opportunity-new-contact-fields"><label>Nome do contato<input name="contact_name" required maxlength="160" placeholder="Nome da pessoa ou empresa"></label><label>Empresa (opcional)<input name="company_name" maxlength="160" placeholder="Razão ou nome comercial"></label></div><div id="opportunity-segment-fields"></div><label>O que essa pessoa precisa?<input name="title" required maxlength="180" placeholder="Ex.: Consultoria para abertura de empresa"></label><div class="form-row"><label>Etapa<select name="stage">${stagesForOrg().map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label><label>Valor estimado (R$)<input name="expected_value" type="number" min="0" step="0.01" value="0"></label></div><div class="form-row"><label>Origem<input name="source" placeholder="Indicação, evento…"></label><label>Próximo contato<input name="next_action_at" type="date"></label></div><p class="tiny muted">Informe apenas dados operacionais necessários. Não registre prontuários, dados sensíveis ou informações sigilosas neste CRM.</p><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-dialog">Cancelar</button><button class="button primary" type="submit">Salvar oportunidade</button></div></form></dialog>
    <dialog id="task-dialog"><form id="task-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">CRM · ACOMPANHAMENTO</p><h2>Nova tarefa</h2><p id="task-opportunity-label" class="muted"></p></div><button type="button" class="icon-button" id="close-task-dialog" aria-label="Fechar">×</button></div><div id="task-notice" class="notice" hidden></div><input name="opportunity_id" type="hidden"><label>O que precisa ser feito?<input name="title" required maxlength="180" placeholder="Ex.: Ligar para apresentar a proposta"></label><label>Observações (opcional)<textarea name="description" rows="3" maxlength="2000" placeholder="Detalhes para orientar o acompanhamento"></textarea></label><div class="form-row"><label>Responsável<select name="assigned_to"><option value="">Sem responsável</option>${state.members.map((member) => `<option value="${member.user_id}">${esc(memberDisplayName(member.user_id))} · ${esc(memberRoleLabel(member.role))}</option>`).join('')}</select></label><label>Prazo<input name="due_at" type="date"></label></div><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-task-dialog">Cancelar</button><button class="button primary" type="submit">Salvar acompanhamento</button></div></form></dialog>
    <dialog id="outcome-dialog"><form id="outcome-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">CRM · ENCERRAMENTO</p><h2>Registrar resultado</h2><p id="outcome-opportunity-label" class="muted"></p></div><button type="button" class="icon-button" id="close-outcome-dialog" aria-label="Fechar">×</button></div><div id="outcome-notice" class="notice" hidden></div><input name="opportunity_id" type="hidden"><label>Resultado<select name="status" id="outcome-status"><option value="won">Ganha</option><option value="lost">Perdida</option></select></label><label id="loss-reason-field">Motivo da perda (opcional)<textarea name="loss_reason" rows="3" maxlength="1000" placeholder="Ex.: Prazo, preço ou escolha por outro fornecedor"></textarea></label><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-outcome-dialog">Cancelar</button><button class="button primary" type="submit">Salvar resultado</button></div></form></dialog>
    <dialog id="contact-dialog"><form id="contact-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">CRM · CONTATOS</p><h2 id="contact-dialog-title">Novo contato</h2></div><button type="button" class="icon-button" id="close-contact-dialog" aria-label="Fechar">×</button></div><div id="contact-notice" class="notice" hidden></div><label>Nome<input name="display_name" required minlength="1" maxlength="160" placeholder="Nome da pessoa ou empresa"></label><label>Empresa (opcional)<input name="company_name" maxlength="160" placeholder="Nome comercial"></label><div class="form-row"><label>E-mail<input name="email" type="email" maxlength="254" placeholder="contato@empresa.com"></label><label>Telefone<input name="phone" type="tel" maxlength="40" placeholder="(87) 99999-9999"></label></div><div class="form-row"><label>Origem<input name="source" maxlength="160" placeholder="Indicação, evento…"></label><label class="consent-field"><input name="consent" type="checkbox">Tenho autorização para registrar e usar este e-mail ou telefone.</label></div><label>Observações (opcional)<textarea name="notes" rows="3" maxlength="2000" placeholder="Informações comerciais necessárias"></textarea></label><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-contact-dialog">Cancelar</button><button class="button primary" type="submit">Salvar contato</button></div></form></dialog>
    <dialog id="receivable-dialog"><form id="receivable-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">FINANCEIRO · CONTAS A RECEBER</p><h2>Nova cobrança</h2></div><button type="button" class="icon-button" id="close-receivable" aria-label="Fechar">×</button></div><div id="receivable-notice" class="notice" hidden></div><label>Descrição<input name="description" required minlength="2" maxlength="240" placeholder="Ex.: Parcela de consultoria"></label><div class="form-row"><label>Valor (R$)<input name="amount" type="number" required min="0.01" step="0.01" placeholder="0,00"></label><label>Vencimento<input name="due_date" type="date" required></label></div><label>Contato (opcional)<select name="contact_id"><option value="">Sem vínculo</option>${state.contacts.map((contact) => `<option value="${contact.id}">${esc(contact.display_name)}${contact.company_name ? ` · ${esc(contact.company_name)}` : ''}</option>`).join('')}</select></label><label>Oportunidade (opcional)<select name="opportunity_id"><option value="">Sem vínculo</option>${state.opportunities.map((item) => `<option value="${item.id}">${esc(item.title)}</option>`).join('')}</select></label><p class="tiny muted">Esta tela registra valores e recebimentos informados pela equipe. Ela não movimenta dinheiro nem confirma pagamentos automaticamente.</p><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-receivable">Cancelar</button><button class="button primary" type="submit">Registrar cobrança</button></div></form></dialog>
    <dialog id="payable-dialog"><form id="payable-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">FINANCEIRO · CONTAS A PAGAR</p><h2>Nova conta</h2></div><button type="button" class="icon-button" id="close-payable" aria-label="Fechar">×</button></div><div id="payable-notice" class="notice" hidden></div><label>Fornecedor<input name="supplier_name" required minlength="2" maxlength="160" placeholder="Ex.: Fornecedor de materiais"></label><label>Descrição<input name="description" required minlength="2" maxlength="240" placeholder="Ex.: Parcela de aluguel"></label><div class="form-row"><label>Valor (R$)<input name="amount" type="number" required min="0.01" step="0.01" placeholder="0,00"></label><label>Vencimento<input name="due_date" type="date" required></label></div><p class="tiny muted">Registro de planejamento e baixa manual, sem pagamento automático.</p><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-payable">Cancelar</button><button class="button primary" type="submit">Registrar conta</button></div></form></dialog>
    <dialog id="quick-sale-dialog"><form id="quick-sale-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">FINANCEIRO · VENDA RÁPIDA</p><h2>Recebimento avulso / cafeteria</h2></div><button type="button" class="icon-button" id="close-quick-sale" aria-label="Fechar">×</button></div><div id="quick-sale-notice" class="notice" hidden></div><label>Contato cadastrado no CRM<select name="contact_id" required><option value="">Selecione um contato ativo</option>${state.contacts.filter((contact) => !contact.anonymized_at).map((contact) => `<option value="${contact.id}">${esc(contact.company_name ? `${contact.company_name} · ${contact.display_name}` : contact.display_name)}</option>`).join('')}</select></label><button type="button" class="button quiet quick-sale-new-contact">＋ Cadastrar contato em um clique</button><label>Descrição<input name="description" required minlength="2" maxlength="240" placeholder="Ex.: Café e consumo no balcão"></label><div class="form-row"><label>Categoria<select name="origin_category"><option value="cafeteria_pos">Cafeteria / Consumo</option><option value="space_single_use">Uso avulso Espaço / Estúdio</option><option value="plan_subscription">Plano / assinatura</option><option value="bpo_service">Serviço BPO</option><option value="partner_intermediation">Intermediação Parceiro</option><option value="other">Outro</option></select></label><label>Valor (R$)<input name="amount" type="number" required min="0.01" step="0.01" placeholder="0,00"></label></div><div class="form-row"><label>Forma de pagamento<select name="payment_method"><option value="pix_native">Pix Nativo (QR Code)</option><option value="cash">Dinheiro Físico</option><option value="card_manual">Cartão Presencial</option></select></label><label>Vencimento<input name="due_date" type="date" required></label></div><label class="consent-field"><input name="received_now" type="checkbox">Recebido agora (baixa manual imediata)</label><div class="quick-sale-split"><label>Split Livre de Parceiro<select name="split_type"><option value="none">Sem split</option><option value="hub_receives">O Escritório recebe e controla o repasse</option><option value="partner_receives">Parceiro recebe</option></select></label><div class="quick-sale-split-fields" hidden><label>Parceiro<select name="partner_organization_id" disabled><option value="">Selecione um parceiro publicado</option>${state.partners.map((partner) => `<option value="${partner.organization_id}">${esc(partner.public_name || partner.organizations?.display_name || 'Parceiro')}</option>`).join('')}</select></label><label>Comissão do O Escritório (%)<input name="hub_commission_percent" type="number" min="0" max="100" step="0.01" value="0" disabled></label><p class="tiny muted">O banco calcula a comissão e a parte do parceiro. Ao baixar um recebimento com repasse, a conta a pagar correspondente é criada automaticamente.</p></div></div><p class="tiny muted">A venda avulsa exige vínculo a um contato cadastrado. O Pix gera apenas a cobrança; confira o recebimento e registre a baixa manualmente.</p><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-quick-sale">Cancelar</button><button class="button primary" type="submit">Registrar venda / cobrança</button></div></form></dialog>
    <dialog id="pix-dialog" class="pix-dialog"><section class="pix-charge-card"><div class="dialog-heading"><div><p class="eyebrow">PIX NATIVO · BR CODE</p><h2>Cobrança Pix</h2></div><button type="button" class="icon-button" id="close-pix" aria-label="Fechar">×</button></div><div id="pix-charge-notice" class="notice" hidden></div><div class="pix-charge-details" id="pix-charge-details"></div><canvas id="pix-qr" width="240" height="240" aria-label="QR Code Pix para pagamento"></canvas><label>Pix Copia e Cola<textarea id="pix-payload" rows="4" readonly></textarea></label><p class="tiny muted">A cobrança não comprova pagamento. Confirme no banco e registre a baixa no Financeiro. O link abre o WhatsApp com o texto preenchido, mas não envia automaticamente.</p><div class="pix-charge-actions"><button type="button" class="button outline" id="copy-pix">Copiar Pix Copia e Cola</button><button type="button" class="button primary" id="send-pix-whatsapp">Enviar Cobrança no WhatsApp</button></div></section></dialog>
    <dialog id="partner-profile-dialog"><form id="partner-profile-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">REDE · PERFIL PÚBLICO</p><h2>Apresente seus serviços</h2><p class="muted">As informações publicadas ficam visíveis para organizações parceiras.</p></div><button type="button" class="icon-button" id="close-partner-profile" aria-label="Fechar">×</button></div><div id="partner-profile-notice" class="notice" hidden></div><label>Nome público<input name="public_name" required maxlength="160" placeholder="Ex.: Faze Consultoria"></label><label>Resumo dos serviços<textarea name="summary" rows="4" maxlength="1000" placeholder="Conte como sua organização pode ajudar outras empresas"></textarea></label><label>Especialidades, separadas por vírgula<input name="categories" maxlength="500" placeholder="Contabilidade, abertura de empresas"></label><label>Cidades atendidas, separadas por vírgula<input name="service_regions" maxlength="500" placeholder="Garanhuns, Recife"></label><div class="form-row"><label>Cidade da sede<input name="city" required maxlength="100" placeholder="Garanhuns"></label><label>UF<input name="state" required minlength="2" maxlength="2" pattern="[A-Za-z]{2}" placeholder="PE"></label></div><label>Contato público (opcional)<input name="public_contact" maxlength="200" placeholder="E-mail, telefone ou site que pode ser compartilhado"></label><fieldset class="profile-pix-fields" ${state.partnerPixSchemaReady ? '' : 'disabled'}><legend>Pix para cobranças recebidas pelo parceiro</legend><div class="form-row"><label>Tipo da chave<select name="pix_key_type"><option value="cpf">CPF</option><option value="cnpj">CNPJ</option><option value="email">E-mail</option><option value="phone">Telefone</option><option value="random">Aleatória</option></select></label><label>Chave Pix<input name="pix_key" maxlength="77" placeholder="Opcional"></label></div><label>Nome do recebedor<input name="pix_beneficiary_name" maxlength="25" placeholder="Sem acentos, até 25 caracteres"></label>${state.partnerPixSchemaReady ? '' : '<small>Aplique a migration financeira híbrida para cadastrar os dados Pix do parceiro.</small>'}</fieldset><label>Visibilidade<select name="status"><option value="draft">Manter como rascunho</option><option value="published">Publicar no catálogo</option><option value="paused">Pausar publicação</option></select></label><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-partner-profile">Cancelar</button><button class="button primary" type="submit">Salvar perfil</button></div></form></dialog>
    <dialog id="partner-request-dialog"><form id="partner-request-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">REDE · NOVO PEDIDO</p><h2 id="partner-request-title">Solicitar serviço</h2></div><button type="button" class="icon-button" id="close-partner-request" aria-label="Fechar">×</button></div><div id="partner-request-notice" class="notice" hidden></div><input name="lead_id" type="hidden"><label>Parceiro<select name="partner_organization_id" required><option value="">Selecione um parceiro</option></select></label><label>O que sua organização precisa?<textarea name="need_summary" rows="5" required minlength="5" maxlength="1000" placeholder="Descreva o serviço ou a necessidade. Não inclua dados pessoais ou sigilosos."></textarea></label><label class="consent-field"><input name="approved_share" type="checkbox" required>Autorizo compartilhar este texto com o parceiro selecionado para tratar do pedido.</label><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-partner-request">Cancelar</button><button class="button primary" type="submit">Enviar pedido</button></div></form></dialog>
    <dialog id="resource-dialog"><form id="resource-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">ESPAÇO FÍSICO · CADASTRO</p><h2>Disponibilizar espaço</h2></div><button type="button" class="icon-button" id="close-resource" aria-label="Fechar">×</button></div><div id="resource-notice" class="notice" hidden></div><label>Nome do espaço<input name="name" required minlength="2" maxlength="160" placeholder="Ex.: Sala Ipê"></label><div class="form-row"><label>Tipo<select name="space_type"><option value="meeting_room">Sala de reunião</option><option value="private_desk">Mesa privativa</option><option value="podcast_studio">Estúdio de podcast</option></select></label><label>Capacidade (pessoas)<input name="capacity" type="number" min="1" max="100" value="4" required></label></div><label>Descrição<textarea name="description" rows="3" maxlength="1000" placeholder="Equipamentos, estrutura e orientações"></textarea></label><div class="form-row"><label>Valor por hora (R$)<input name="hourly_rate" type="number" min="0" step="0.01" value="0" required></label><label>Disponível das<input name="opening_time" type="time" value="08:00" required></label></div><label>Até<input name="closing_time" type="time" value="18:00" required></label><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-resource">Cancelar</button><button class="button primary" type="submit">Salvar espaço</button></div></form></dialog>
    <dialog id="reservation-dialog"><form id="reservation-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">AGENDA · SOLICITAÇÃO</p><h2 id="reservation-title">Reservar espaço</h2></div><button type="button" class="icon-button" id="close-reservation" aria-label="Fechar">×</button></div><div id="reservation-notice" class="notice" hidden></div><input name="resource_id" type="hidden"><label>Data e hora inicial<input name="starts_at" type="datetime-local" required></label><label>Data e hora final<input name="ends_at" type="datetime-local" required></label><label id="reservation-beneficiary-contact-field" hidden>Contato atendido<select name="beneficiary_contact_id" disabled><option value="">Selecione um contato ativo</option></select></label><label>Forma de cobrança<select name="billing_method"><option value="one_off">Avulsa (cobrança separada)</option><option value="credits">Abatida do Banco de Horas</option></select></label><label id="reservation-package-field" hidden>Pacote de horas<select name="credit_package_id" disabled><option value="">Selecione um pacote</option></select></label><div id="reservation-billing-preview" class="billing-preview" aria-live="polite"></div><label>Finalidade<textarea name="purpose" rows="3" required minlength="3" maxlength="500" placeholder="Ex.: reunião com cliente ou gravação de episódio"></textarea></label><p class="tiny muted">A reserva fica pendente até a confirmação da equipe do espaço. As horas do pacote só são descontadas quando a equipe confirma a reserva.</p><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-reservation">Cancelar</button><button class="button primary" type="submit">Solicitar reserva</button></div></form></dialog>
    <dialog id="credit-package-dialog"><form id="credit-package-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">ESPAÇO FÍSICO · BANCO DE HORAS</p><h2 id="credit-package-title">Conceder pacote</h2></div><button type="button" class="icon-button" id="close-credit-package" aria-label="Fechar">×</button></div><div id="credit-package-notice" class="notice" hidden></div><label>Tipo de beneficiário<select name="beneficiary_type"><option value="contact">Contato cadastrado no CRM</option><option value="organization">Empresa parceira da rede</option></select></label><label id="credit-package-contact-field">Contato do CRM<select name="contact_id" required><option value="">Selecione um contato ativo</option></select></label><label id="credit-package-organization-field" hidden>Empresa parceira<select name="client_organization_id" disabled><option value="">Selecione uma empresa</option></select></label><p id="credit-package-beneficiary-help" class="tiny muted" aria-live="polite"></p><label>Nome do pacote<input name="package_name" required minlength="2" maxlength="160" placeholder="Ex.: Coworking Flex 20h"></label><div class="form-row"><label>Periodicidade<select name="package_period"><option value="monthly">Mensal</option><option value="one_off">Avulso</option></select></label><label>Espaços permitidos<select name="resource_type"><option value="all">Todos os espaços</option><option value="meeting_room">Sala de reunião</option><option value="private_desk">Mesa privativa</option><option value="podcast_studio">Estúdio de podcast</option></select></label></div><div class="form-row"><label>Total de horas<input name="total_hours" type="number" min="0.01" max="100000" step="0.01" required placeholder="20"></label><label>Válido até<input name="valid_until" type="date" required></label></div><p class="tiny muted">Renovações criam um novo pacote e preservam o histórico e o saldo anterior. A cobrança continua sendo administrada pela equipe, sem serviços pagos externos.</p><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-credit-package">Cancelar</button><button class="button primary" type="submit">Conceder horas</button></div></form></dialog>
    <dialog id="voucher-dialog" class="voucher-dialog"><section class="voucher-card"><div class="dialog-heading"><div><p class="eyebrow">O ESCRITÓRIO · VOUCHER DE RESERVA</p><h2>Check-in do espaço</h2></div><button type="button" class="icon-button" id="close-voucher" aria-label="Fechar">×</button></div><div id="voucher-details" class="voucher-details"></div><canvas id="voucher-qr" width="220" height="220" aria-label="QR Code para validar o check-in"></canvas><p class="tiny muted">A equipe autorizada pode escanear este QR Code para validar o check-in. O código é válido apenas para esta reserva.</p></section></dialog>
    <dialog id="organization-create-dialog"><form id="organization-create-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">ESPAÇO DE TRABALHO</p><h2>Nova organização</h2></div><button type="button" class="icon-button" id="close-organization-create" aria-label="Fechar">×</button></div><div id="organization-create-notice" class="notice" hidden></div><label>Nome da empresa ou atividade<input name="name" required minlength="2" maxlength="120" placeholder="Ex.: Faze Consultoria"></label><label>Segmento<select name="segment" id="organization-create-segment">${segments.map(([key, label]) => `<option value="${esc(key)}">${esc(label)}</option>`).join('')}</select></label><label id="organization-create-custom-segment-field" hidden>Nome do novo segmento<input name="custom_segment" maxlength="80" placeholder="Ex.: Fotografia e produção audiovisual"></label><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-organization-create">Cancelar</button><button class="button primary" type="submit">Criar organização</button></div></form></dialog>
    <dialog id="service-dialog"><form id="service-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">CATÁLOGO DA ORGANIZAÇÃO</p><h2 id="service-dialog-title">Adicionar serviço</h2></div><button type="button" class="icon-button" id="close-service" aria-label="Fechar">×</button></div><div id="service-notice" class="notice" hidden></div><label>Nome do serviço<input name="name" required maxlength="160" placeholder="Ex.: Consultoria para abertura de empresa"></label><label>Descrição<textarea name="description" rows="4" maxlength="1000" placeholder="Explique o que está incluído e para quem é indicado"></textarea></label><label>Preço inicial (opcional)<input name="price_from" type="number" min="0" step="0.01" placeholder="0,00"></label><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-service">Cancelar</button><button class="button primary" type="submit">Salvar serviço</button></div></form></dialog>`
  app.querySelector('.metric-grid')?.insertAdjacentHTML('afterend', pilotDashboardContent())
  app.querySelector('.metric-grid')?.insertAdjacentHTML('afterend', dashboardChartsContent(openOpportunities, closedOpportunities, activeStages, paidThisMonth))
  const shell = app.querySelector('.app-shell')
  shell.classList.toggle('sidebar-collapsed', state.sidebarCollapsed)
  const sideBrand = app.querySelector('.side-brand')
  sideBrand?.insertAdjacentHTML('beforeend', '<button type="button" class="sidebar-toggle" id="sidebar-toggle" aria-label="Recolher menu" aria-expanded="true" title="Recolher menu"><span aria-hidden="true">‹</span></button>')
  app.querySelector('#sidebar-toggle')?.addEventListener('click', (event) => {
    state.sidebarCollapsed = !state.sidebarCollapsed
    shell.classList.toggle('sidebar-collapsed', state.sidebarCollapsed)
    event.currentTarget.setAttribute('aria-expanded', String(!state.sidebarCollapsed))
    event.currentTarget.setAttribute('aria-label', state.sidebarCollapsed ? 'Expandir menu' : 'Recolher menu')
    event.currentTarget.title = state.sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'
    event.currentTarget.querySelector('span').textContent = state.sidebarCollapsed ? '›' : '‹'
  })
  app.querySelectorAll('.metric-card').forEach((card, index) => {
    const icons = ['▦', '↗', '✓', '◷']
    const labels = ['Funil ativo', 'Valor potencial', 'Negócios ganhos', 'Acompanhamento']
    const label = card.querySelector('span')
    const labelRow = document.createElement('div')
    labelRow.className = 'metric-label-row'
    const icon = document.createElement('span')
    icon.className = `metric-icon metric-icon-${index}`
    icon.setAttribute('aria-hidden', 'true')
    icon.textContent = icons[index]
    const title = document.createElement('span')
    title.className = 'metric-title'
    title.textContent = label.textContent
    labelRow.append(icon, title)
    label.replaceWith(labelRow)
    const badge = document.createElement('span')
    const overdue = index === 3 && state.tasks.some((task) => dueByToday(task.due_at))
    const arrows = ['→', '↗', '↑', overdue ? '↓' : '→']
    badge.className = `metric-badge ${index === 2 ? 'positive' : overdue ? 'negative' : 'neutral'}`
    badge.innerHTML = `<span class="metric-badge-arrow" aria-hidden="true">${arrows[index]}</span>${overdue ? 'Prazo hoje ou vencido' : labels[index]}`
    card.append(badge)
  })
  const opportunityPills = `<div class="record-filter-bar opportunity-record-filters"><div class="record-filter-pills" role="group" aria-label="Filtrar oportunidades"><button type="button" class="filter-pill ${state.opportunityQuickFilter === 'all' ? 'active' : ''}" data-opportunity-filter="all" aria-pressed="${state.opportunityQuickFilter === 'all'}">Todos</button><button type="button" class="filter-pill ${state.opportunityQuickFilter === 'risk' ? 'active' : ''}" data-opportunity-filter="risk" aria-pressed="${state.opportunityQuickFilter === 'risk'}">Em risco / Quentes</button><button type="button" class="filter-pill ${state.opportunityQuickFilter === 'stage' ? 'active' : ''}" data-opportunity-filter="stage" aria-pressed="${state.opportunityQuickFilter === 'stage'}">Por etapa</button></div><label class="filter-stage-select" ${state.opportunityQuickFilter === 'stage' ? '' : 'hidden'}>Etapa<select id="opportunity-stage-filter"><option value="">Todas as etapas</option>${activeStages.map(([key, label]) => `<option value="${esc(key)}" ${state.opportunityStageFilter === key ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label><span class="filter-result-count">${openOpportunities.length} oportunidade(s)</span></div>`
  app.querySelector('.pipeline-panel .panel-heading')?.insertAdjacentHTML('afterend', opportunityPills)
  const leadFilters = app.querySelector('.leads-panel .lead-filters')
  if (leadFilters) {
    const leadPills = `<div class="record-filter-bar lead-quick-filters"><div class="record-filter-pills" role="group" aria-label="Filtrar leads"><button type="button" class="filter-pill ${state.leadQuickFilter === 'all' ? 'active' : ''}" data-lead-filter="all" aria-pressed="${state.leadQuickFilter === 'all'}">Todos</button><button type="button" class="filter-pill ${state.leadQuickFilter === 'hot' ? 'active' : ''}" data-lead-filter="hot" aria-pressed="${state.leadQuickFilter === 'hot'}">Em risco / Quentes</button><button type="button" class="filter-pill ${state.leadQuickFilter === 'stage' ? 'active' : ''}" data-lead-filter="stage" aria-pressed="${state.leadQuickFilter === 'stage'}">Por etapa</button></div><label class="filter-stage-select" ${state.leadQuickFilter === 'stage' ? '' : 'hidden'}>Etapa<select id="lead-quick-stage-filter"><option value="">Todas as etapas</option>${leadStatuses.map(([key, label]) => `<option value="${key}" ${state.leadStageFilter === key ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label></div>`
    leadFilters?.insertAdjacentHTML('beforebegin', leadPills)
  }
  app.querySelector('.own-profile-note')?.insertAdjacentHTML('afterend', partnerRecommendationPanel())
  app.querySelector('.side-nav')?.insertAdjacentHTML('beforeend', '<a class="nav-item" data-view="leads" href="#leads"><span>◎</span>Prospecção de Leads</a>')
  app.querySelector('.side-nav')?.insertAdjacentHTML('beforeend', '<a class="nav-item" data-view="assistant" href="#assistant"><span>✦</span>Consultor IA</a>')
  app.querySelector('.side-nav')?.insertAdjacentHTML('beforeend', '<a class="nav-item" data-view="data" href="#data"><span>▤</span>Dados, LGPD e Backup</a>')
  app.querySelectorAll('.nav-item[data-view]').forEach((link) => {
    const icon = link.querySelector('span')
    icon?.classList.add('nav-icon')
    const labelNode = Array.from(link.childNodes).find((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim())
    const label = labelNode?.textContent.trim() || link.textContent.trim()
    if (labelNode) {
      const labelElement = document.createElement('span')
      labelElement.className = 'nav-label'
      labelElement.textContent = label
      labelNode.replaceWith(labelElement)
    }
    link.setAttribute('aria-label', label)
    link.title = label
  })
  app.querySelector('.page-content')?.insertAdjacentHTML('beforeend', aiAssistantPanelContent())
  app?.insertAdjacentHTML('beforeend', leadDialogsContent())
  app?.insertAdjacentHTML('beforeend', leadMatchingDialogContent())
  app?.insertAdjacentHTML('beforeend', dataPrivacyDialogsContent())
  setupWorkspaceViews()
  setupPilotDashboardInteractions()
  setupPartnerMatchingInteractions()
  setupLeadInteractions(canCreate)
  setupDataInteractions()
  setupAiAssistantInteractions()
  document.querySelector('#org-select')?.addEventListener('change', async (event) => {
    if (event.currentTarget.value === createOrganizationOptionValue) {
      event.currentTarget.value = state.orgId
      openOrganizationCreateDialog()
      return
    }
    state.orgId = event.target.value
    resetAiAssistant()
    resetAiAgentEditor()
    state.role = state.orgs.find((item) => item.id === state.orgId)?.role || ''
    await refreshWorkspace()
  })
  document.querySelector('#organization-create-form')?.addEventListener('submit', createOrganization)
  document.querySelector('#organization-create-segment')?.addEventListener('change', updateOrganizationCreateCustomSegmentField)
  document.querySelector('#close-organization-create')?.addEventListener('click', closeOrganizationCreateDialog)
  document.querySelector('#cancel-organization-create')?.addEventListener('click', closeOrganizationCreateDialog)
  document.querySelector('#logout')?.addEventListener('click', () => supabase.auth.signOut())
  document.querySelector('#new-opportunity')?.addEventListener('click', () => openOpportunityDialog())
  document.querySelector('#opportunity-contact')?.addEventListener('change', updateNewOpportunityContactFields)
  document.querySelector('#close-dialog')?.addEventListener('click', closeDialog)
  document.querySelector('#cancel-dialog')?.addEventListener('click', closeDialog)
  document.querySelector('#opportunity-form')?.addEventListener('submit', saveOpportunity)
  document.querySelector('#task-form')?.addEventListener('submit', saveTask)
  document.querySelector('#close-task-dialog')?.addEventListener('click', closeTaskDialog)
  document.querySelector('#cancel-task-dialog')?.addEventListener('click', closeTaskDialog)
  document.querySelector('#outcome-form')?.addEventListener('submit', saveOutcome)
  document.querySelector('#close-outcome-dialog')?.addEventListener('click', closeOutcomeDialog)
  document.querySelector('#cancel-outcome-dialog')?.addEventListener('click', closeOutcomeDialog)
  document.querySelector('#outcome-status')?.addEventListener('change', updateLossReasonVisibility)
  document.querySelectorAll('.record-outcome').forEach((button) => button?.addEventListener('click', () => openOutcomeDialog(button.dataset.id)))
  document.querySelector('#new-contact')?.addEventListener('click', () => openContactDialog())
  document.querySelector('#close-contact-dialog')?.addEventListener('click', () => { state.pendingQuickSaleContact = false; closeContactDialog() })
  document.querySelector('#cancel-contact-dialog')?.addEventListener('click', () => { state.pendingQuickSaleContact = false; closeContactDialog() })
  document.querySelector('#contact-dialog')?.addEventListener('close', () => { state.pendingQuickSaleContact = false })
  document.querySelector('#contact-form')?.addEventListener('submit', saveContact)
  document.querySelector('#contact-search')?.addEventListener('input', filterContacts)
  document.querySelectorAll('.edit-contact').forEach((button) => button?.addEventListener('click', () => openContactDialog(button.dataset.id)))
  document.querySelector('#new-receivable')?.addEventListener('click', openReceivableDialog)
  document.querySelectorAll('.create-receivable-from-opportunity').forEach((button) => button?.addEventListener('click', () => openReceivableDialog(button.dataset.id)))
  document.querySelector('#close-receivable')?.addEventListener('click', closeReceivableDialog)
  document.querySelector('#cancel-receivable')?.addEventListener('click', closeReceivableDialog)
  document.querySelector('#receivable-form')?.addEventListener('submit', saveReceivable)
  document.querySelectorAll('.mark-receivable-paid').forEach((button) => button?.addEventListener('click', () => markReceivablePaid(button.dataset.id)))
  document.querySelectorAll('.view-pix-charge').forEach((button) => button?.addEventListener('click', () => {
    const item = state.receivables.find((receivable) => receivable.id === button.dataset.id)
    if (item) void showPixDialog(item)
  }))
  document.querySelector('#new-quick-sale')?.addEventListener('click', () => openQuickSaleDialog())
  document.querySelector('#close-quick-sale')?.addEventListener('click', closeQuickSaleDialog)
  document.querySelector('#cancel-quick-sale')?.addEventListener('click', closeQuickSaleDialog)
  document.querySelector('#quick-sale-form')?.addEventListener('submit', saveQuickSale)
  document.querySelector('#quick-sale-form').elements.payment_method?.addEventListener('change', updateQuickSalePaymentFields)
  document.querySelector('#quick-sale-form').elements.split_type?.addEventListener('change', updateQuickSaleSplitFields)
  document.querySelector('.quick-sale-new-contact')?.addEventListener('click', () => {
    state.pendingQuickSaleContact = true
    closeQuickSaleDialog()
    openContactDialog()
  })
  document.querySelector('#organization-pix-form')?.addEventListener('submit', saveOrganizationPixSettings)
  document.querySelector('#close-pix')?.addEventListener('click', closePixDialog)
  document.querySelector('#copy-pix')?.addEventListener('click', copyPixPayload)
  document.querySelector('#send-pix-whatsapp')?.addEventListener('click', sendPixChargeWhatsApp)
  document.querySelector('#new-payable')?.addEventListener('click', openPayableDialog)
  document.querySelector('#close-payable')?.addEventListener('click', closePayableDialog)
  document.querySelector('#cancel-payable')?.addEventListener('click', closePayableDialog)
  document.querySelector('#payable-form')?.addEventListener('submit', savePayable)
  document.querySelectorAll('.mark-payable-paid').forEach((button) => button?.addEventListener('click', () => markPayablePaid(button.dataset.id)))
  document.querySelector('#new-team-invite')?.addEventListener('click', () => { state.showInviteForm = !state.showInviteForm; renderWorkspace() })
  document.querySelector('#team-invite-form')?.addEventListener('submit', createTeamInvite)
  document.querySelector('#workspace-accept-invite')?.addEventListener('submit', acceptOrganizationInvite)
  document.querySelector('#copy-invitation')?.addEventListener('click', copyInvitationCode)
  document.querySelector('#manage-partner-profile')?.addEventListener('click', openPartnerProfileDialog)
  document.querySelector('#close-partner-profile')?.addEventListener('click', closePartnerProfileDialog)
  document.querySelector('#cancel-partner-profile')?.addEventListener('click', closePartnerProfileDialog)
  document.querySelector('#partner-profile-form')?.addEventListener('submit', savePartnerProfile)
  document.querySelectorAll('.request-partner').forEach((button) => button?.addEventListener('click', () => openPartnerRequestDialog(button.dataset.id)))
  document.querySelectorAll('.request-catalog-service').forEach((button) => button?.addEventListener('click', () => openPartnerRequestDialog(button.dataset.org, button.dataset.need)))
  document.querySelectorAll('.partner-request-response').forEach((button) => button?.addEventListener('click', () => respondToPartnerRequest(button.dataset.id, button.dataset.response)))
  document.querySelector('#close-partner-request')?.addEventListener('click', closePartnerRequestDialog)
  document.querySelector('#cancel-partner-request')?.addEventListener('click', closePartnerRequestDialog)
  document.querySelector('#partner-request-form')?.addEventListener('submit', savePartnerRequest)
  document.querySelector('#new-resource')?.addEventListener('click', openResourceDialog)
  document.querySelector('#close-resource')?.addEventListener('click', closeResourceDialog)
  document.querySelector('#cancel-resource')?.addEventListener('click', closeResourceDialog)
  document.querySelector('#resource-form')?.addEventListener('submit', saveResource)
  document.querySelectorAll('.book-resource').forEach((button) => button?.addEventListener('click', () => openReservationDialog(button.dataset.id)))
  document.querySelector('#close-reservation')?.addEventListener('click', closeReservationDialog)
  document.querySelector('#cancel-reservation')?.addEventListener('click', closeReservationDialog)
  document.querySelector('#reservation-form')?.addEventListener('submit', saveReservation)
  document.querySelector('#reservation-form')?.addEventListener('input', updateReservationBillingPreview)
  document.querySelector('#reservation-form')?.addEventListener('change', updateReservationBillingPreview)
  document.querySelector('#new-credit-package')?.addEventListener('click', () => openCreditPackageDialog())
  document.querySelector('#close-credit-package')?.addEventListener('click', closeCreditPackageDialog)
  document.querySelector('#cancel-credit-package')?.addEventListener('click', closeCreditPackageDialog)
  document.querySelector('#credit-package-form')?.addEventListener('submit', saveCreditPackage)
  document.querySelector('#credit-package-form [name="beneficiary_type"]')?.addEventListener('change', updateCreditPackageBeneficiaryFields)
  document.querySelectorAll('.renew-credit-package').forEach((button) => button?.addEventListener('click', () => openCreditPackageDialog(
    button.dataset.clientId,
    button.dataset.packageName,
    button.dataset.packageId,
    button.dataset.beneficiaryType,
    button.dataset.contactId,
  )))
  document.querySelector('#close-voucher')?.addEventListener('click', closeVoucherDialog)
  document.querySelectorAll('.reservation-voucher').forEach((button) => button?.addEventListener('click', () => openVoucherDialog(button.dataset.id)))
  document.querySelector('#new-service')?.addEventListener('click', () => openServiceDialog())
  document.querySelector('#close-service')?.addEventListener('click', closeServiceDialog)
  document.querySelector('#cancel-service')?.addEventListener('click', closeServiceDialog)
  document.querySelector('#service-form')?.addEventListener('submit', saveService)
  document.querySelectorAll('.edit-service').forEach((button) => button?.addEventListener('click', () => openServiceDialog(button.dataset.id)))
  document.querySelectorAll('.toggle-service').forEach((button) => button?.addEventListener('click', () => toggleService(button.dataset.id)))
  document.querySelectorAll('.reservation-status').forEach((select) => select?.addEventListener('change', () => updateReservationStatus(select.dataset.id, select.value)))
  document.querySelectorAll('.reservation-cancel').forEach((button) => button?.addEventListener('click', () => cancelReservation(button.dataset.id)))
  document.querySelectorAll('.stage-select').forEach((select) => select?.addEventListener('change', (event) => changeOpportunityStage(event.currentTarget.dataset.id, event.currentTarget.value)))
  document.querySelectorAll('.add-task').forEach((button) => button?.addEventListener('click', () => openTaskDialog(button.dataset.id)))
  document.querySelectorAll('.complete-task').forEach((button) => button?.addEventListener('click', () => completeTask(button.dataset.id)))
  document.querySelectorAll('.opportunity-card[draggable="true"]').forEach((card) => {
    card?.addEventListener('dragstart', (event) => { event.dataTransfer.setData('text/plain', card.dataset.id); event.dataTransfer.effectAllowed = 'move'; card.classList.add('dragging') })
    card?.addEventListener('dragend', () => card.classList.remove('dragging'))
  })
  document.querySelectorAll('.stage-column').forEach((column) => {
    column?.addEventListener('dragover', (event) => { event.preventDefault(); column.classList.add('drag-over') })
    column?.addEventListener('dragleave', (event) => { if (!column.contains(event.relatedTarget)) column.classList.remove('drag-over') })
    column?.addEventListener('drop', (event) => { event.preventDefault(); column.classList.remove('drag-over'); changeOpportunityStage(event.dataTransfer.getData('text/plain'), column.dataset.stage) })
  })
  document.querySelector('#refresh')?.addEventListener('click', refreshWorkspace)
  document.querySelectorAll('.nav-item[data-view]').forEach((link) => link?.addEventListener('click', (event) => { event.preventDefault(); applyWorkspaceView(link.dataset.view, { pushHistory: true }) }))
  document.querySelectorAll('.getting-started-open').forEach((button) => button?.addEventListener('click', () => applyWorkspaceView(button.dataset.view, { pushHistory: true })))
  document.querySelectorAll('.operations-alert-open').forEach((button) => button?.addEventListener('click', () => applyWorkspaceView(button.dataset.view, { pushHistory: true })))
  document.querySelectorAll('.new-opportunity-for-contact').forEach((button) => button?.addEventListener('click', () => openOpportunityDialog(button.dataset.id)))
}

function setupWorkspaceViews() {
  const sectionsByView = {
    overview: ['.metric-grid', '.dashboard-executive', '.pilot-panel', '.getting-started', '.operations-alerts', '.tasks-panel', '.results-panel', '.privacy-note'],
    opportunities: ['.pipeline-panel'],
    leads: ['.leads-panel'],
    contacts: ['.contacts-panel'],
    finance: ['.receivables-panel', '.payables-panel', '.finance-settings-panel', '.payment-provider-panel'],
    team: ['.team-panel'],
    partners: ['.partners-panel'],
    reservations: ['.reservations-panel'],
    assistant: ['.assistant-panel'],
    data: ['.data-panel'],
  }
  for (const [view, selectors] of Object.entries(sectionsByView)) {
    for (const selector of selectors) app.querySelectorAll(selector).forEach((section) => { section.dataset.moduleView = view })
  }
  setupDashboardChartInteractions()
  setupOpportunityFilters()
  applyWorkspaceView(workspaceViewFromHash(), { scrollToTop: false })
}

function setupDashboardChartInteractions() {
  const container = app.querySelector('#outcome-chart-container')
  container?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-outcome-mode]')
    if (!button) return
    state.dashboardOutcomeMode = button.dataset.outcomeMode
    container.innerHTML = dashboardOutcomeDonutContent()
  })
}

function setupOpportunityFilters() {
  const filters = app.querySelector('.opportunity-record-filters')
  if (!filters) return
  filters?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-opportunity-filter]')
    if (!button) return
    state.opportunityQuickFilter = button.dataset.opportunityFilter
    updateOpportunityFilters()
  })
  filters.querySelector('#opportunity-stage-filter')?.addEventListener('change', (event) => {
    state.opportunityStageFilter = event.currentTarget.value
    state.opportunityQuickFilter = 'stage'
    updateOpportunityFilters()
  })
  updateOpportunityFilters()
}

function updateOpportunityFilters() {
  const filters = app.querySelector('.opportunity-record-filters')
  if (!filters) return
  const stageSelect = filters.querySelector('#opportunity-stage-filter')
  const stageLabel = filters.querySelector('.filter-stage-select')
  stageLabel.hidden = state.opportunityQuickFilter !== 'stage'
  filters.querySelectorAll('[data-opportunity-filter]').forEach((button) => {
    const active = button.dataset.opportunityFilter === state.opportunityQuickFilter
    button.classList.toggle('active', active)
    button.setAttribute('aria-pressed', String(active))
  })
  let visibleCount = 0
  app.querySelectorAll('.stage-column').forEach((column) => {
    let columnCount = 0
    column.querySelectorAll('.opportunity-card').forEach((card) => {
      const matchesRisk = state.opportunityQuickFilter !== 'risk' || card.dataset.risk === 'true'
      const matchesStage = state.opportunityQuickFilter !== 'stage' || !stageSelect.value || column.dataset.stage === stageSelect.value
      card.hidden = !matchesRisk || !matchesStage
      if (!card.hidden) columnCount += 1
    })
    column.hidden = state.opportunityQuickFilter !== 'all' && columnCount === 0
    visibleCount += columnCount
  })
  const count = filters.querySelector('.filter-result-count')
  if (count) count.textContent = `${visibleCount} oportunidade(s)`
}

function setupLeadInteractions(canCreate) {
  document.querySelectorAll('[data-close-dialog]').forEach((button) => {
    button?.addEventListener('click', () => document.querySelector(`#${button.dataset.closeDialog}`)?.close())
  })
  document.querySelector('#new-lead')?.addEventListener('click', openLeadDialog)
  document.querySelector('#import-leads')?.addEventListener('click', openLeadImportDialog)
  document.querySelector('#lead-form')?.addEventListener('submit', saveLead)
  document.querySelector('#lead-segment')?.addEventListener('change', updateLeadCustomSegmentField)
  document.querySelector('#lead-import-form')?.addEventListener('submit', importLeads)
  document.querySelector('#lead-import-form').elements.rows?.addEventListener('input', updateLeadImportPreview)
  document.querySelector('#lead-convert-form')?.addEventListener('submit', convertLead)
  const whatsappForm = document.querySelector('#lead-whatsapp-form')
  whatsappForm?.addEventListener('submit', (event) => event.preventDefault())
  whatsappForm.elements.script?.addEventListener('change', updateLeadWhatsAppScript)
  whatsappForm.elements.message?.addEventListener('input', updateLeadWhatsAppLink)
  whatsappForm.elements.mark_sent?.addEventListener('click', markLeadWhatsAppSent)
  document.querySelector('#lead-whatsapp-open')?.addEventListener('click', (event) => {
    if (event.currentTarget.dataset.ready !== 'true') {
      event.preventDefault()
      return
    }
    if (canManageLeads()) {
      whatsappForm.elements.mark_sent.disabled = false
      const lead = state.leads.find((item) => item.id === whatsappForm.elements.lead_id.value)
      if (lead) void recordLeadWhatsAppApproach(lead)
    }
  })
  document.querySelectorAll('.copy-public-lead-link').forEach((button) => {
    button?.addEventListener('click', copyPublicLeadLink)
  })

  const search = document.querySelector('#lead-filter-search')
  if (search) search?.addEventListener('input', updateLeadFilters)
  const leadQuickFilters = app.querySelector('.lead-quick-filters')
  leadQuickFilters?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-lead-filter]')
    if (!button) return
    state.leadQuickFilter = button.dataset.leadFilter
    updateLeadFilters()
  })
  leadQuickFilters?.querySelector('#lead-quick-stage-filter')?.addEventListener('change', (event) => {
    state.leadStageFilter = event.currentTarget.value
    state.leadQuickFilter = 'stage'
    updateLeadFilters()
  })
  document.querySelectorAll('#lead-filter-segment, #lead-filter-source, #lead-filter-temperature, #lead-filter-status')
    .forEach((select) => select?.addEventListener('change', updateLeadFilters))

  const list = document.querySelector('#leads-list')
  if (list) {
    list?.addEventListener('click', (event) => {
      const button = event.target.closest?.('.lead-action')
      if (!button || button.disabled) return
      if (button.dataset.action === 'whatsapp') openLeadWhatsAppDialog(button.dataset.id)
      if (button.dataset.action === 'match') openLeadMatchDialog(button.dataset.id)
      if (button.dataset.action === 'convert' && canCreate) openLeadConvertDialog(button.dataset.id)
      if (button.dataset.action === 'forward' && canCreate) openLeadForwardDialog(button.dataset.id)
    })
    list?.addEventListener('change', (event) => {
      const select = event.target.closest?.('.lead-status-select, .lead-temperature-select')
      if (!select || select.disabled) return
      const field = select.classList.contains('lead-status-select') ? 'status' : 'temperature'
      updateLeadField(select.dataset.id, field, select.value)
    })
  }
  document.querySelector('#lead-match-results')?.addEventListener('click', (event) => {
    const button = event.target.closest?.('.partner-recommendation-forward')
    if (!button || button.disabled) return
    document.querySelector('#lead-match-dialog').close()
    openPartnerRequestDialog(button.dataset.partnerId, button.dataset.needSummary, button.dataset.leadId)
  })
}

function refreshPartnerMatchIndex() {
  const servicesByPartner = new Map()
  state.publicServices.forEach((service) => {
    if (!servicesByPartner.has(service.organization_id)) servicesByPartner.set(service.organization_id, [])
    servicesByPartner.get(service.organization_id).push(service)
  })
  state.partnerMatchIndex = state.partners.map((partner) => ({
    partner,
    candidates: [
      partner.organizations?.segment,
      ...(partner.categories || []),
      ...(servicesByPartner.get(partner.organization_id) || []).flatMap((service) => [service.name, service.description]),
    ].filter(Boolean).map(normalizeLeadToken),
  }))
}

function partnerSegmentMatch(candidates, segment, customSegment = '') {
  const expectedKey = normalizeLeadToken(segment)
  const expectedLabel = normalizeLeadToken(segmentLabel(segment, customSegment))
  const expectedCustom = normalizeLeadToken(customSegment)
  return candidates.some((candidate) => (
    candidate === expectedKey
    || candidate === expectedLabel
    || (expectedCustom && candidate === expectedCustom)
    || (expectedLabel.length >= 4 && candidate.includes(expectedLabel))
    || (candidate.length >= 4 && expectedLabel.includes(candidate))
    || (expectedCustom.length >= 4 && candidate.includes(expectedCustom))
  ))
}

const brazilStateNames = {
  ac: 'acre', al: 'alagoas', ap: 'amapa', am: 'amazonas', ba: 'bahia', ce: 'ceara',
  df: 'distrito federal', es: 'espirito santo', go: 'goias', ma: 'maranhao',
  mt: 'mato grosso', ms: 'mato grosso do sul', mg: 'minas gerais', pa: 'para',
  pb: 'paraiba', pr: 'parana', pe: 'pernambuco', pi: 'piaui', rj: 'rio de janeiro',
  rn: 'rio grande do norte', rs: 'rio grande do sul', ro: 'rondonia', rr: 'roraima',
  sc: 'santa catarina', sp: 'sao paulo', se: 'sergipe', to: 'tocantins',
}

function partnerServesLocality(partner, city, stateCode) {
  const targetCity = normalizeLeadToken(city)
  const targetState = normalizeLeadToken(stateCode)
  if (!targetCity || !targetState) return false
  if (normalizeLeadToken(partner.city) === targetCity && normalizeLeadToken(partner.state) === targetState) return true
  const cityTokens = String(city).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
  if (!cityTokens.length) return false

  return (partner.service_regions || []).flatMap((region) => String(region).split(/[;,|]/)).some((region) => {
    const tokens = region.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().split(/[^a-z0-9]+/).filter(Boolean)
    const cityMatches = tokens.some((_, index) => cityTokens.every((token, offset) => tokens[index + offset] === token))
    if (!cityMatches) return false
    const listedStateCode = tokens.find((token) => Object.prototype.hasOwnProperty.call(brazilStateNames, token))
    const listedStateName = tokens.find((token) => Object.values(brazilStateNames).includes(token))
    return (listedStateCode === targetState || listedStateName === brazilStateNames[targetState])
  })
}

function recommendedPartners(segment, customSegment, city, stateCode) {
  return state.partnerMatchIndex.map(({ partner, candidates }) => {
    const segmentMatch = partnerSegmentMatch(candidates, segment, customSegment)
    const localMatch = partnerServesLocality(partner, city, stateCode)
    const rank = segmentMatch && localMatch ? 0 : segmentMatch ? 1 : localMatch ? 2 : -1
    if (rank < 0) return null
    return {
      partner,
      rank,
      badge: ['Match Ideal Local', 'Especialista do Segmento', 'Rede Local'][rank],
    }
  }).filter(Boolean).sort((a, b) => a.rank - b.rank
    || String(a.partner.public_name || a.partner.organizations?.display_name || '')
      .localeCompare(String(b.partner.public_name || b.partner.organizations?.display_name || ''), 'pt-BR'))
}

function leadPartnerNeed(lead) {
  const need = String(lead.notes || '').trim() || `Atendimento relacionado a ${leadSegmentLabel(lead)}`
  return [
    `Necessidade: ${need}`,
    `Segmento: ${leadSegmentLabel(lead)}`,
    `Localização: ${lead.city}, ${lead.state}`,
  ].join('\n').slice(0, 1000)
}

function partnerRequestNeed(segment, customSegment, city, stateCode) {
  return `Solicito apoio de um parceiro para uma demanda de ${segmentLabel(segment, customSegment)} em ${city || 'Garanhuns'}/${stateCode || 'PE'}. Poderiam entrar em contato para conversar sobre como atender essa necessidade?`
}

function partnerRecommendationCards(matches, canRequest, lead = null, defaultNeed = '') {
  if (!matches.length) return '<div class="tasks-empty">Nenhum perfil publicado atende a esse segmento ou região. Confira as categorias e áreas atendidas nos perfis da rede.</div>'
  const canForwardLead = !lead || (!['forwarded', 'converted', 'discarded'].includes(lead.status) && canRequest)
  return `<div class="partner-recommendation-grid">${matches.slice(0, 6).map(({ partner, badge }) => {
    const organization = partner.organizations || {}
    const name = partner.public_name || organization.display_name || 'Parceiro'
    const services = state.publicServices.filter((service) => service.organization_id === partner.organization_id)
    const serviceNames = services.slice(0, 3).map((service) => service.name)
    const need = lead ? leadPartnerNeed(lead) : defaultNeed
    return `<article class="partner-recommendation-card"><div class="partner-recommendation-top"><span class="partner-match-badge match-${badge === 'Match Ideal Local' ? 'ideal' : badge === 'Especialista do Segmento' ? 'segment' : 'local'}">${badge}</span><span>${esc(segmentLabel(organization))}</span></div><h4>${esc(name)}</h4><p>${esc(partner.summary || 'Perfil publicado na rede de parceiros.')}</p>${partner.city && partner.state ? `<small>Sede: ${esc(partner.city)}/${esc(partner.state)}</small>` : ''}${serviceNames.length ? `<small>Serviços: ${esc(serviceNames.join(', '))}</small>` : ''}${partner.service_regions?.length ? `<small>Atende: ${esc(partner.service_regions.join(', '))}</small>` : ''}<button type="button" class="button outline partner-recommendation-forward" data-partner-id="${esc(partner.organization_id)}" data-lead-id="${esc(lead?.id || '')}" data-need-summary="${esc(need)}" ${canForwardLead ? '' : 'disabled'}>${lead ? 'Encaminhar com este parceiro' : 'Solicitar serviço'}</button></article>`
  }).join('')}</div>`
}

function partnerRecommendationPanel() {
  const organization = state.orgs.find((item) => item.id === state.orgId)
  const segment = organization?.segment || 'services'
  const customSegment = organization?.custom_segment || ''
  const city = state.ownPartnerProfile?.city || 'Garanhuns'
  const stateCode = state.ownPartnerProfile?.state || 'PE'
  const matches = recommendedPartners(segment, customSegment, city, stateCode)
  const need = partnerRequestNeed(segment, customSegment, city, stateCode)
  const locationNote = state.partnerLocationSchemaReady
    ? ''
    : '<p class="tiny muted partner-match-schema-note">A localização da sede será salva após aplicar a migration 20261218194000_partner_matching_pilot_dashboard.sql. Até lá, o matching local usa as regiões informadas no perfil.</p>'
  return `<section class="partner-matching-section">
    <div class="panel-heading"><div><h2>Parceiros Recomendados pela Rede</h2><p>Encontre especialistas por segmento e região atendida.</p></div></div>
    ${locationNote}
    <div class="partner-match-filters" id="partner-match-filters">
      <label>Segmento<select id="partner-match-segment">${segments.map(([key, label]) => `<option value="${esc(key)}" ${segment === key ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></label>
      <label id="partner-match-custom-field" ${segment === 'other' ? '' : 'hidden'}>Segmento personalizado<input id="partner-match-custom" maxlength="80" value="${esc(customSegment)}" placeholder="Informe o segmento"></label>
      <label>Cidade<input id="partner-match-city" maxlength="100" value="${esc(city)}"></label>
      <label>UF<input id="partner-match-state" minlength="2" maxlength="2" value="${esc(stateCode)}"></label>
    </div>
    <div id="partner-recommendation-results">${partnerRecommendationCards(matches, ['owner','admin','member'].includes(state.role), null, need)}</div>
  </section>`
}

function setupPartnerMatchingInteractions() {
  const filters = document.querySelector('#partner-match-filters')
  const results = document.querySelector('#partner-recommendation-results')
  if (!filters || !results) return

  const updateResults = () => {
    const segment = document.querySelector('#partner-match-segment').value
    const customField = document.querySelector('#partner-match-custom-field')
    const customSegment = segment === 'other' ? document.querySelector('#partner-match-custom').value.trim() : ''
    const city = document.querySelector('#partner-match-city').value.trim()
    const stateCode = document.querySelector('#partner-match-state').value.trim().toUpperCase()
    customField.hidden = segment !== 'other'
    const matches = recommendedPartners(segment, customSegment, city, stateCode)
    results.innerHTML = partnerRecommendationCards(
      matches,
      ['owner', 'admin', 'member'].includes(state.role),
      null,
      partnerRequestNeed(segment, customSegment, city, stateCode),
    )
  }

  filters?.addEventListener('input', updateResults)
  filters?.addEventListener('change', updateResults)
  results?.addEventListener('click', (event) => {
    const button = event.target.closest?.('.partner-recommendation-forward')
    if (!button || button.disabled) return
    openPartnerRequestDialog(button.dataset.partnerId, button.dataset.needSummary)
  })
}

function pilotGoalProgress(current, goal, formatter) {
  const value = Number(current) || 0
  const target = Number(goal) || 0
  if (target <= 0) return '<p class="pilot-goal-empty">Defina uma meta maior que zero para acompanhar o progresso.</p>'
  const progress = Math.min(value, target)
  const percentage = Math.min(Math.round(value / target * 100), 100)
  return `<div class="pilot-goal-progress"><div><span>${formatter(value)} de ${formatter(target)}</span><b>${percentage}%</b></div><progress value="${progress}" max="${target}" aria-label="Progresso da meta: ${percentage}%"></progress></div>`
}

function pilotDashboardContent() {
  const monthLabel = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' }).format(new Date())
  const canEdit = ['owner', 'admin'].includes(state.role)
  if (!state.pilotSchemaReady) {
    return `<section class="pilot-panel"><div class="panel-heading"><div><h2>Operação Piloto · Garanhuns/PE</h2><p>Indicadores comerciais, da rede, dos espaços e das finanças.</p></div></div><div class="pilot-setup"><b>Painel piloto aguardando ativação</b><p>Aplique a migration <code>20261218194000_partner_matching_pilot_dashboard.sql</code> no Supabase para carregar indicadores e habilitar metas mensais.</p></div></section>`
  }
  const metrics = state.pilotMetrics
  const goals = state.pilotGoals
  const goalFieldsDisabled = canEdit ? '' : 'disabled'
  return `<section class="pilot-panel"><div class="panel-heading"><div><h2>Operação Piloto · Garanhuns/PE</h2><p>Indicadores consolidados de ${esc(monthLabel)}.</p></div><span class="pilot-month-badge">${esc(monthLabel)}</span></div>
    <div class="pilot-groups">
      <section class="pilot-group"><h3>Funil Comercial</h3><div class="pilot-kpis"><article><span>Leads captados no mês</span><strong>${Number(metrics.leads_captured || 0)}</strong></article><article><span>Oportunidades abertas</span><strong>${Number(metrics.open_opportunities || 0)}</strong></article><article><span>Conversão dos leads do mês</span><strong>${metrics.leads_captured ? `${(Number(metrics.leads_converted || 0) / Number(metrics.leads_captured) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '0%'}</strong><small>${Number(metrics.leads_converted || 0)} de ${Number(metrics.leads_captured || 0)} leads convertidos</small></article></div></section>
      <section class="pilot-group"><h3>Ecossistema &amp; Cooperativa</h3><div class="pilot-kpis"><article><span>Pedidos enviados no mês</span><strong>${Number(metrics.partner_requests_sent || 0)}</strong></article><article><span>Pedidos recebidos no mês</span><strong>${Number(metrics.partner_requests_received || 0)}</strong></article><article><span>Pedidos concluídos no mês</span><strong>${Number(metrics.partner_requests_completed || 0)}</strong></article></div></section>
      <section class="pilot-group"><h3>Ocupação de Espaços Físicos</h3><div class="pilot-kpis"><article><span>Reservas confirmadas no mês</span><strong>${Number(metrics.confirmed_reservations || 0)}</strong><small>Salas, mesas privativas e estúdio</small></article></div></section>
      <section class="pilot-group"><h3>Saúde Financeira do Piloto</h3><div class="pilot-kpis"><article><span>Receita prevista</span><strong>${money(metrics.receivables_forecast)}</strong><small>Contas a receber com vencimento neste mês</small></article><article><span>Receita recebida</span><strong>${money(metrics.receivables_received)}</strong><small>Baixas registradas neste mês</small></article><article><span>Despesas registradas</span><strong>${money(metrics.payables_registered)}</strong><small>Contas cadastradas neste mês</small></article></div></section>
    </div>
    <section class="pilot-goals"><div class="pilot-goals-heading"><div><h3>Metas Mensais do Piloto</h3><p>O progresso é atualizado com os dados registrados no sistema.</p></div>${canEdit ? '<span>Edite as metas abaixo</span>' : '<span>Somente proprietários e administradores editam</span>'}</div><div id="pilot-goals-notice" class="notice" hidden></div>
      <div class="pilot-goal-bars"><article><b>Novos clientes ERP/BPO</b><small>Referência: oportunidades ganhas no mês</small>${pilotGoalProgress(metrics.new_clients_won, goals.new_client_goal, (value) => String(value))}</article><article><b>Parceiros ativos na rede</b><small>Perfis publicados de outras organizações</small>${pilotGoalProgress(metrics.active_partners, goals.active_partner_goal, (value) => String(value))}</article><article><b>Receita mensal</b><small>Contas a receber baixadas no mês</small>${pilotGoalProgress(metrics.receivables_received, goals.monthly_revenue_goal, money)}</article></div>
      <form id="pilot-goals-form" class="pilot-goals-form"><label>Meta de novos clientes ERP/BPO<input name="new_client_goal" type="number" min="0" max="100000" step="1" required value="${Number(goals.new_client_goal)}" ${goalFieldsDisabled}></label><label>Meta de parceiros ativos<input name="active_partner_goal" type="number" min="0" max="100000" step="1" required value="${Number(goals.active_partner_goal)}" ${goalFieldsDisabled}></label><label>Meta de receita mensal (R$)<input name="monthly_revenue_goal" type="number" min="0" max="999999999" step="0.01" required value="${Number(goals.monthly_revenue_goal)}" ${goalFieldsDisabled}></label><button class="button outline" type="submit" ${canEdit ? '' : 'disabled'}>Salvar metas</button></form>
      <p class="pilot-goals-note">Metas iniciais sugeridas: 5 clientes, 10 parceiros e R$ 10.000. Ajuste-as conforme o planejamento da operação.</p>
    </section>
  </section>`
}

function setupPilotDashboardInteractions() {
  document.querySelector('#pilot-goals-form')?.addEventListener('submit', savePilotGoals)
}

async function savePilotGoals(event) {
  event.preventDefault()
  if (!['owner', 'admin'].includes(state.role)) return message('Somente proprietários e administradores podem alterar as metas do piloto.')

  const form = new FormData(event.currentTarget)
  const newClientGoal = Number(form.get('new_client_goal'))
  const activePartnerGoal = Number(form.get('active_partner_goal'))
  const monthlyRevenueGoal = Number(form.get('monthly_revenue_goal'))
  if (!Number.isInteger(newClientGoal) || newClientGoal < 0 || newClientGoal > 100000
    || !Number.isInteger(activePartnerGoal) || activePartnerGoal < 0 || activePartnerGoal > 100000
    || !Number.isFinite(monthlyRevenueGoal) || monthlyRevenueGoal < 0 || monthlyRevenueGoal > 999999999) {
    return setPilotGoalsNotice('Confira as metas: quantidades inteiras entre 0 e 100.000 e receita entre R$ 0 e R$ 999.999.999.')
  }

  const button = event.currentTarget.querySelector('[type="submit"]')
  button.disabled = true
  try {
    const { error } = await supabase.from('organization_pilot_goals').upsert({
      organization_id: state.orgId,
      new_client_goal: newClientGoal,
      active_partner_goal: activePartnerGoal,
      monthly_revenue_goal: monthlyRevenueGoal,
      updated_by: state.session.user.id,
    }, { onConflict: 'organization_id' })
    if (error) return setPilotGoalsNotice(dbError(error))

    await loadPilotDashboard()
    if (!state.pilotSchemaReady) return setPilotGoalsNotice('A migration do Painel Piloto ainda não está ativa no Supabase.')
    renderWorkspace()
    message('Metas mensais do piloto atualizadas.', 'success')
  } catch (error) {
    setPilotGoalsNotice(dbError(error))
  } finally {
    if (button.isConnected) button.disabled = false
  }
}

function setPilotGoalsNotice(text) {
  const notice = document.querySelector('#pilot-goals-notice')
  if (!notice) return message(text)
  notice.textContent = text
  notice.dataset.type = 'error'
  notice.hidden = false
}

function partnerCard(partner, canRequest) {
  const organization = partner.organizations || {}
  const segmentName = segmentLabel(organization)
  return `<article class="partner-card"><div class="partner-card-top"><div class="partner-avatar">${esc((partner.public_name || organization.display_name || '?')[0].toUpperCase())}</div><span>${esc(segmentName)}</span></div><h3>${esc(partner.public_name || organization.display_name || 'Parceiro')}</h3><p>${esc(partner.summary || 'Serviços disponíveis para organizações do ecossistema.')}</p>${partner.city && partner.state ? `<small>Sede: ${esc(partner.city)}/${esc(partner.state)}</small>` : ''}${partner.categories?.length ? `<div class="partner-tags">${partner.categories.map((item) => `<span>${esc(item)}</span>`).join('')}</div>` : ''}${partner.service_regions?.length ? `<small>Atende: ${esc(partner.service_regions.join(', '))}</small>` : ''}${partner.public_contact ? `<small>Contato: ${esc(partner.public_contact)}</small>` : ''}<button class="button outline request-partner" data-id="${partner.organization_id}" ${canRequest ? '' : 'disabled'}>Solicitar serviço</button></article>`
}
function organizationPixSettingsContent(organization) {
  const canEdit = ['owner', 'admin'].includes(state.role)
  const disabled = !state.organizationPixSchemaReady || !canEdit
  return `<section class="finance-settings-panel" data-module-view="finance">
    <div class="panel-heading"><div><h2>Chave Pix do O Escritório</h2><p>Usada para gerar cobranças QR e Copia e Cola. Não há confirmação automática de pagamento.</p></div></div>
    ${state.organizationPixSchemaReady ? `<form id="organization-pix-form" class="organization-pix-form"><div class="form-row"><label>Tipo da chave<select name="pix_key_type" ${disabled ? 'disabled' : ''}><option value="cpf" ${organization?.pix_key_type === 'cpf' ? 'selected' : ''}>CPF</option><option value="cnpj" ${organization?.pix_key_type === 'cnpj' ? 'selected' : ''}>CNPJ</option><option value="email" ${organization?.pix_key_type === 'email' ? 'selected' : ''}>E-mail</option><option value="phone" ${organization?.pix_key_type === 'phone' ? 'selected' : ''}>Telefone</option><option value="random" ${organization?.pix_key_type === 'random' ? 'selected' : ''}>Aleatória</option></select></label><label>Chave Pix<input name="pix_key" maxlength="77" value="${esc(organization?.pix_key || '')}" placeholder="Informe a chave da organização" ${disabled ? 'disabled' : ''}></label></div><div class="form-row"><label>Nome do recebedor<input name="pix_beneficiary_name" maxlength="25" value="${esc(organization?.pix_beneficiary_name || '')}" placeholder="Nome sem acentos (até 25 caracteres)" ${disabled ? 'disabled' : ''}></label><span class="pix-settings-note">O nome será convertido para letras sem acentos no padrão BR Code.</span></div><div id="organization-pix-notice" class="notice" hidden></div><button type="submit" class="button outline" ${disabled ? 'disabled' : ''}>Salvar dados Pix</button>${!canEdit ? '<p class="tiny muted">Somente proprietários e administradores podem alterar a chave Pix.</p>' : ''}</form>` : '<div class="reservation-setup"><b>Cadastro Pix aguardando ativação</b><p>Aplique a migration financeira híbrida para configurar a chave Pix desta organização.</p></div>'}
  </section>`
}
function paymentProviderStatusContent() {
  return `<section class="payment-provider-panel" data-module-view="finance"><div class="panel-heading"><div><h2>Conectores de pagamento</h2><p>Provedores ainda não processam cobranças nem movimentam valores.</p></div></div><div class="payment-provider-list">${[['Asaas','asaas'],['Mercado Pago','mercadopago'],['Efí Bank','efi']].map(([label, provider]) => `<article><b>${label}</b><span>Pronto para ativação via API</span><small>Conector disponível somente após configuração e validação comercial.</small></article>`).join('')}</div></section>`
}
function receivableCard(item) {
  const contact = item.contacts?.company_name || item.contacts?.display_name || item.opportunities?.title || 'Sem contato vinculado'
  const today = new Date(); today.setHours(0,0,0,0)
  const due = new Date(`${item.due_date}T12:00:00`)
  const overdue = item.status === 'open' && due < today
  const status = item.status === 'paid' ? 'Recebida' : item.status === 'cancelled' ? 'Cancelada' : overdue ? 'Em atraso' : 'Em aberto'
  const method = ({ pix_native: 'Pix Nativo', cash: 'Dinheiro', card_manual: 'Cartão presencial', asaas: 'Asaas', mercadopago: 'Mercado Pago', efi: 'Efí Bank' })[item.payment_method] || 'Manual'
  const category = ({ plan_subscription: 'Plano', cafeteria_pos: 'Cafeteria', space_single_use: 'Uso avulso de espaço', bpo_service: 'Serviço BPO', partner_intermediation: 'Intermediação de parceiro', other: 'Avulso' })[item.origin_category] || ''
  const split = item.split_type && item.split_type !== 'none'
    ? ` · Split ${item.split_type === 'hub_receives' ? 'O Escritório recebe' : 'parceiro recebe'} (${Number(item.hub_commission_percent || 0).toLocaleString('pt-BR')}% O Escritório)`
    : ''
  return `<article class="receivable-row"><div class="receivable-copy"><b>${esc(item.description)}</b><span>${esc(contact)} · ${esc(category)} · ${esc(method)} · Vencimento ${new Intl.DateTimeFormat('pt-BR').format(due)}${esc(split)}</span></div><strong>${money(item.amount)}</strong><span class="result-badge ${item.status === 'paid' ? 'won' : overdue ? 'lost' : ''}">${status}</span>${item.pix_payload ? `<button type="button" class="button outline view-pix-charge" data-id="${item.id}">Ver QR Pix</button>` : ''}${item.status === 'open' ? `<button class="button quiet mark-receivable-paid" data-id="${item.id}" ${['owner','admin','member'].includes(state.role) ? '' : 'disabled'}>Registrar recebimento</button>` : ''}</article>`
}
function payableCard(item) {
  const today = new Date(); today.setHours(0,0,0,0)
  const due = new Date(`${item.due_date}T12:00:00`)
  const overdue = item.status === 'open' && due < today
  const status = item.status === 'paid' ? 'Paga' : item.status === 'cancelled' ? 'Cancelada' : overdue ? 'Em atraso' : 'Em aberto'
  return `<article class="receivable-row"><div class="receivable-copy"><b>${esc(item.description)}</b><span>${esc(item.supplier_name)} · Vencimento ${new Intl.DateTimeFormat('pt-BR').format(due)}</span></div><strong>${money(item.amount)}</strong><span class="result-badge ${item.status === 'paid' ? 'won' : overdue ? 'lost' : ''}">${status}</span>${item.status === 'open' ? `<button class="button quiet mark-payable-paid" data-id="${item.id}" ${['owner','admin','member'].includes(state.role) ? '' : 'disabled'}>Registrar pagamento</button>` : ''}</article>`
}
async function openReceivableDialog(opportunityId = '') {
  const form = document.querySelector('#receivable-form')
  form.reset()
  document.querySelector('#receivable-notice').hidden = true
  if (opportunityId) {
    const opportunity = state.opportunities.find((item) => item.id === opportunityId)
    if (!opportunity) return message('Não foi possível localizar a oportunidade selecionada.')
    const { data: existingReceivable, error } = await supabase.from('receivables')
      .select('id,status').eq('organization_id', state.orgId).eq('opportunity_id', opportunity.id)
      .neq('status', 'cancelled').limit(1).maybeSingle()
    if (error) return message(dbError(error))
    if (existingReceivable) return message(`Já existe uma cobrança (${statusLabel([['open','em aberto'],['paid','recebida']], existingReceivable.status)}) para esta oportunidade. Nenhuma duplicata foi criada.`)
    form.elements.description.value = opportunity.title
    form.elements.opportunity_id.value = opportunity.id
    form.elements.contact_id.value = opportunity.contact_id || ''
  }
  document.querySelector('#receivable-dialog').showModal()
}
function closeReceivableDialog() { document.querySelector('#receivable-dialog')?.close() }
async function saveReceivable(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const amount = Number(form.get('amount'))
  if (!Number.isFinite(amount) || amount <= 0) return setReceivableMessage('Informe um valor maior que zero.')
  const opportunityId = String(form.get('opportunity_id') || '')
  let contactId = String(form.get('contact_id') || '') || null
  if (opportunityId) {
    const { data: existingReceivable, error: existingError } = await supabase.from('receivables')
      .select('id,status').eq('organization_id', state.orgId).eq('opportunity_id', opportunityId)
      .neq('status', 'cancelled').limit(1).maybeSingle()
    if (existingError) return setReceivableMessage(dbError(existingError))
    if (existingReceivable) return setReceivableMessage('Já existe um lançamento ativo para esta oportunidade. Revise-o antes de preparar outra cobrança.')
    const opportunity = state.opportunities.find((item) => item.id === opportunityId)
    if (!opportunity) return setReceivableMessage('A oportunidade vinculada não foi encontrada.')
    contactId = opportunity.contact_id || null
  }
  const { error } = await supabase.from('receivables').insert({ organization_id: state.orgId, description: String(form.get('description') || '').trim(), amount, due_date: form.get('due_date'), contact_id: contactId, opportunity_id: opportunityId || null })
  if (error) return setReceivableMessage(error.code === '23505' ? 'Já existe um lançamento ativo para esta oportunidade. Nenhuma duplicata foi criada.' : dbError(error))
  closeReceivableDialog(); await refreshWorkspace()
}
function setReceivableMessage(text) { const box = document.querySelector('#receivable-notice'); box.textContent = text; box.dataset.type = 'error'; box.hidden = false }
function validatePixKey(key, type) {
  const value = String(key || '').trim()
  const digits = value.replace(/\D/g, '')
  if (!value || value.length > 77) return false
  if (type === 'cpf') return digits.length === 11
  if (type === 'cnpj') return digits.length === 14
  if (type === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  if (type === 'phone') return digits.length >= 10 && digits.length <= 15
  if (type === 'random') return /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i.test(value) || /^[0-9a-f]{32}$/i.test(value)
  return false
}
async function saveOrganizationPixSettings(event) {
  event.preventDefault()
  if (!['owner', 'admin'].includes(state.role)) return setOrganizationPixMessage('Somente proprietários e administradores podem alterar a chave Pix.')
  if (!state.organizationPixSchemaReady) return setOrganizationPixMessage('Aplique a migration financeira híbrida antes de cadastrar uma chave Pix.')
  const form = new FormData(event.currentTarget)
  const pixKey = String(form.get('pix_key') || '').trim()
  const pixKeyType = String(form.get('pix_key_type') || '')
  const beneficiaryName = normalizeMerchantText(form.get('pix_beneficiary_name'), 25)
  if (pixKey && (!validatePixKey(pixKey, pixKeyType) || !beneficiaryName)) {
    return setOrganizationPixMessage('Confira a chave Pix e informe o nome do recebedor (até 25 caracteres, sem acentos).')
  }
  const { error } = await supabase.from('organizations').update({
    pix_key: pixKey || null,
    pix_key_type: pixKey ? pixKeyType : null,
    pix_beneficiary_name: pixKey ? beneficiaryName : null,
  }).eq('id', state.orgId)
  if (error) return setOrganizationPixMessage(dbError(error))
  await refreshWorkspace()
  message('Dados Pix da organização salvos.', 'success')
}
function setOrganizationPixMessage(text) {
  const notice = document.querySelector('#organization-pix-notice')
  if (!notice) return message(text)
  notice.textContent = text
  notice.dataset.type = 'error'
  notice.hidden = false
}
function openQuickSaleDialog(contactId = '') {
  if (!['owner', 'admin', 'member'].includes(state.role)) return message('Sua conta não pode registrar recebimentos.')
  if (!state.financialHybridSchemaReady) return message('Aplique a migration financeira híbrida no Supabase antes de registrar vendas rápidas.')
  const form = document.querySelector('#quick-sale-form')
  form.reset()
  form.elements.contact_id.value = contactId || state.quickSaleContactId || ''
  state.quickSaleContactId = ''
  const now = new Date()
  form.elements.due_date.value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  document.querySelector('#quick-sale-notice').hidden = true
  updateQuickSalePaymentFields()
  updateQuickSaleSplitFields()
  document.querySelector('#quick-sale-dialog').showModal()
}
function closeQuickSaleDialog() { document.querySelector('#quick-sale-dialog')?.close() }
function updateQuickSalePaymentFields() {
  const form = document.querySelector('#quick-sale-form')
  form.elements.received_now.checked = form.elements.payment_method.value === 'cash'
}
function updateQuickSaleSplitFields() {
  const form = document.querySelector('#quick-sale-form')
  const fields = form.querySelector('.quick-sale-split-fields')
  const enabled = form.elements.split_type.value !== 'none'
  fields.hidden = !enabled
  form.elements.partner_organization_id.disabled = !enabled
  form.elements.partner_organization_id.required = enabled
  form.elements.hub_commission_percent.disabled = !enabled
}
function pixRecipient(splitType, partnerId) {
  if (splitType === 'partner_receives') {
    const partner = state.partners.find((item) => item.organization_id === partnerId)
    if (!partner) throw new Error('O parceiro selecionado não está disponível.')
    return {
      key: partner.pix_key,
      keyType: partner.pix_key_type,
      beneficiaryName: partner.pix_beneficiary_name,
      city: partner.city || 'Garanhuns',
    }
  }
  const organization = state.orgs.find((item) => item.id === state.orgId)
  return {
    key: organization?.pix_key,
    keyType: organization?.pix_key_type,
    beneficiaryName: organization?.pix_beneficiary_name,
    city: state.ownPartnerProfile?.city || organization?.city || 'Garanhuns',
  }
}
async function saveQuickSale(event) {
  event.preventDefault()
  if (!state.financialHybridSchemaReady) return setQuickSaleMessage('A migration financeira híbrida ainda não está ativa no Supabase.')
  const form = new FormData(event.currentTarget)
  const contactId = String(form.get('contact_id') || '')
  const contact = state.contacts.find((item) => item.id === contactId && !item.anonymized_at)
  if (!contact) return setQuickSaleMessage('Selecione um contato ativo cadastrado no CRM.')
  const amount = Number(form.get('amount'))
  if (!Number.isFinite(amount) || amount <= 0) return setQuickSaleMessage('Informe um valor maior que zero.')
  const paymentMethod = String(form.get('payment_method') || '')
  const splitType = String(form.get('split_type') || 'none')
  const partnerId = String(form.get('partner_organization_id') || '')
  const commission = Number(form.get('hub_commission_percent'))
  if (splitType !== 'none' && !state.partners.some((partner) => partner.organization_id === partnerId)) {
    return setQuickSaleMessage('Selecione um parceiro publicado para o split.')
  }
  if (splitType !== 'none' && (!Number.isFinite(commission) || commission < 0 || commission > 100)) {
    return setQuickSaleMessage('A comissão do O Escritório deve estar entre 0 e 100%.')
  }

  let pixRecipientDetails = null
  const receivedNow = form.get('received_now') === 'on'
  if (paymentMethod === 'pix_native' && !receivedNow) {
    try {
      pixRecipientDetails = pixRecipient(splitType, partnerId)
      generatePixPayload({ ...pixRecipientDetails, amount, txid: 'PREVIA' })
    } catch (error) {
      return setQuickSaleMessage(error.message || 'Não foi possível preparar o QR Code Pix.')
    }
  }

  const receivable = {
    organization_id: state.orgId,
    contact_id: contactId,
    description: String(form.get('description') || '').trim(),
    amount,
    due_date: String(form.get('due_date') || ''),
    payment_method: paymentMethod,
    origin_category: String(form.get('origin_category') || 'other'),
    split_type: splitType,
    partner_organization_id: splitType === 'none' ? null : partnerId,
    hub_commission_percent: splitType === 'none' ? 0 : commission,
    status: 'open',
    paid_at: null,
  }
  const { data, error } = await supabase.from('receivables').insert(receivable).select('id').single()
  if (error) return setQuickSaleMessage(dbError(error))

  if (receivedNow) {
    const paidAt = new Date().toISOString()
    const paid = await supabase.from('receivables').update({ status: 'paid', paid_at: paidAt })
      .eq('organization_id', state.orgId).eq('id', data.id)
    if (paid.error) {
      closeQuickSaleDialog()
      await refreshWorkspace()
      message(`A venda foi registrada, mas a baixa não foi concluída: ${dbError(paid.error)}`)
      return
    }
    receivable.status = 'paid'
    receivable.paid_at = paidAt
  }

  let pixPayload = ''
  let pixSaveError = ''
  if (paymentMethod === 'pix_native' && !receivedNow) {
    try {
      pixPayload = generatePixPayload({ ...pixRecipientDetails, amount, txid: data.id })
      const saved = await supabase.from('receivables').update({ pix_payload: pixPayload })
        .eq('organization_id', state.orgId).eq('id', data.id)
      if (saved.error) pixSaveError = dbError(saved.error)
    } catch (error) {
      pixSaveError = error.message || 'Não foi possível concluir a geração do Pix.'
    }
  }

  closeQuickSaleDialog()
  await refreshWorkspace()
  message(receivedNow ? 'Venda registrada e baixa manual realizada.' : 'Cobrança registrada.', 'success')
  if (pixPayload) {
    await showPixDialog({ ...receivable, id: data.id, pix_payload: pixPayload, contacts: contact }, pixSaveError)
  } else if (pixSaveError) {
    message(`Cobrança salva, mas o Pix não foi concluído: ${pixSaveError}`)
  }
}
function setQuickSaleMessage(text) {
  const notice = document.querySelector('#quick-sale-notice')
  notice.textContent = text
  notice.dataset.type = 'error'
  notice.hidden = false
}
async function showPixDialog(receivable, persistenceError = '') {
  const contact = receivable.contacts || state.contacts.find((item) => item.id === receivable.contact_id)
  const name = contact?.company_name || contact?.display_name || 'Contato'
  const notice = document.querySelector('#pix-charge-notice')
  notice.textContent = persistenceError ? `O Pix foi gerado nesta tela, mas não pôde ser salvo no histórico: ${persistenceError}` : ''
  notice.dataset.type = persistenceError ? 'error' : 'info'
  notice.hidden = !persistenceError
  document.querySelector('#pix-charge-details').innerHTML = `<div><span>Cliente</span><b>${esc(name)}</b></div><div><span>Valor</span><b>${money(receivable.amount)}</b></div><div><span>Descrição</span><b>${esc(receivable.description)}</b></div>`
  document.querySelector('#pix-payload').value = receivable.pix_payload
  document.querySelector('#send-pix-whatsapp').dataset.receivableId = receivable.id
  document.querySelector('#pix-dialog').showModal()
  try {
    await QRCode.toCanvas(document.querySelector('#pix-qr'), receivable.pix_payload, { width: 240, margin: 1, errorCorrectionLevel: 'M' })
  } catch (error) {
    closePixDialog()
    message(`Não foi possível desenhar o QR Code: ${error.message || 'erro na biblioteca QR Code.'}`)
  }
}
function closePixDialog() { document.querySelector('#pix-dialog')?.close() }
async function copyPixPayload() {
  const payload = document.querySelector('#pix-payload').value
  try {
    await navigator.clipboard.writeText(payload)
    const notice = document.querySelector('#pix-charge-notice')
    notice.textContent = 'Pix Copia e Cola copiado.'
    notice.dataset.type = 'success'
    notice.hidden = false
  } catch {
    const notice = document.querySelector('#pix-charge-notice')
    notice.textContent = 'Não foi possível copiar automaticamente. Selecione o código e copie manualmente.'
    notice.dataset.type = 'error'
    notice.hidden = false
  }
}
function sendPixChargeWhatsApp(event) {
  const receivable = state.receivables.find((item) => item.id === event.currentTarget.dataset.receivableId)
  const contact = state.contacts.find((item) => item.id === receivable?.contact_id) || receivable?.contacts
  const phone = normalizeWhatsAppNumber(contact?.phone)
  if (!receivable || !phone) {
    const notice = document.querySelector('#pix-charge-notice')
    notice.textContent = 'O contato selecionado não tem um telefone válido cadastrado para abrir o WhatsApp.'
    notice.dataset.type = 'error'
    notice.hidden = false
    return
  }
  const text = `Olá, ${contact.display_name || 'tudo bem'}! Segue a cobrança de ${money(receivable.amount)} referente a ${receivable.description}.\n\nPix Copia e Cola:\n${document.querySelector('#pix-payload').value}\n\nApós o pagamento, aguarde nossa confirmação.`
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer')
}
async function markReceivablePaid(id) {
  const { error } = await supabase.from('receivables').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('organization_id', state.orgId).eq('id', id)
  if (error) return message(dbError(error))
  await refreshWorkspace()
}
function openPayableDialog() { document.querySelector('#payable-form').reset(); document.querySelector('#payable-notice').hidden = true; document.querySelector('#payable-dialog').showModal() }
function closePayableDialog() { document.querySelector('#payable-dialog')?.close() }
async function savePayable(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const amount = Number(form.get('amount'))
  if (!Number.isFinite(amount) || amount <= 0) return setPayableMessage('Informe um valor maior que zero.')
  const { error } = await supabase.from('payables').insert({ organization_id: state.orgId, supplier_name: String(form.get('supplier_name') || '').trim(), description: String(form.get('description') || '').trim(), amount, due_date: form.get('due_date') })
  if (error) return setPayableMessage(dbError(error))
  closePayableDialog(); await refreshWorkspace()
}
function setPayableMessage(text) { const box = document.querySelector('#payable-notice'); box.textContent = text; box.dataset.type = 'error'; box.hidden = false }
async function markPayablePaid(id) {
  const { error } = await supabase.from('payables').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('organization_id', state.orgId).eq('id', id)
  if (error) return message(dbError(error))
  await refreshWorkspace()
}
function serviceCatalogContent(services) {
  if (!services.length) return '<div class="tasks-empty">Ainda não há serviços cadastrados. Inclua as ofertas da sua organização para organizar o catálogo interno.</div>'
  return services.map((service) => `<article class="service-row ${service.active ? '' : 'inactive'}"><div class="service-row-copy"><b>${esc(service.name)}</b><span>${service.active ? 'Ativo' : 'Pausado'}${service.price_from !== null ? ` · a partir de ${money(service.price_from)}` : ''}</span>${service.description ? `<p>${esc(service.description)}</p>` : ''}</div><button class="button quiet edit-service" data-id="${service.id}" ${['owner','admin'].includes(state.role) ? '' : 'disabled'}>Editar</button><button class="button quiet toggle-service" data-id="${service.id}" data-active="${service.active}" ${['owner','admin'].includes(state.role) ? '' : 'disabled'}>${service.active ? 'Pausar' : 'Ativar'}</button></article>`).join('')
}
function publicServiceCard(service) {
  const partner = service.partner || {}
  const requestText = `Tenho interesse no serviço: ${service.name}. Poderiam entrar em contato para conversar?`
  return `<article class="public-service-card"><small>${esc(partner.public_name || 'Parceiro')}</small><h3>${esc(service.name)}</h3><p>${esc(service.description || 'Consulte detalhes diretamente com a organização.')}</p>${service.price_from !== null ? `<b>A partir de ${money(service.price_from)}</b>` : '<b>Preço sob consulta</b>'}<button class="button outline request-catalog-service" data-org="${service.organization_id}" data-need="${esc(requestText)}" ${['owner','admin','member'].includes(state.role) ? '' : 'disabled'}>Pedir informações</button></article>`
}
function openServiceDialog(id = '') {
  const form = document.querySelector('#service-form'); form.reset(); state.editingServiceId = id
  const service = state.services.find((item) => item.id === id)
  document.querySelector('#service-dialog-title').textContent = service ? 'Editar serviço' : 'Adicionar serviço'
  document.querySelector('#service-notice').hidden = true
  if (service) { form.elements.name.value = service.name; form.elements.description.value = service.description || ''; form.elements.price_from.value = service.price_from ?? '' }
  document.querySelector('#service-dialog').showModal()
}
function closeServiceDialog() { document.querySelector('#service-dialog')?.close() }
async function saveService(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const priceRaw = String(form.get('price_from') || '').trim()
  const payload = { name: String(form.get('name') || '').trim(), description: String(form.get('description') || '').trim() || null, price_from: priceRaw ? Number(priceRaw) : null }
  if (priceRaw && (!Number.isFinite(payload.price_from) || payload.price_from < 0)) return setServiceMessage('Informe um preço igual ou maior que zero.')
  const result = state.editingServiceId
    ? await supabase.from('service_catalog').update(payload).eq('organization_id', state.orgId).eq('id', state.editingServiceId)
    : await supabase.from('service_catalog').insert({ ...payload, organization_id: state.orgId })
  if (result.error) return setServiceMessage(dbError(result.error))
  closeServiceDialog(); state.editingServiceId = ''; await refreshWorkspace()
}
function setServiceMessage(text) { const box = document.querySelector('#service-notice'); box.textContent = text; box.dataset.type = 'error'; box.hidden = false }
async function toggleService(id) {
  const service = state.services.find((item) => item.id === id)
  if (!service) return
  const { error } = await supabase.from('service_catalog').update({ active: !service.active }).eq('organization_id', state.orgId).eq('id', id)
  if (error) return message(dbError(error))
  await refreshWorkspace()
}
function resourceCard(resource) {
  const types = { meeting_room: 'Sala de reunião', private_desk: 'Mesa privativa', podcast_studio: 'Estúdio de podcast' }
  const internal = resource.organization_id === state.orgId
  const canBook = ['owner','admin','member'].includes(state.role)
  const internalUnavailable = internal && (!state.contactPrivacySchemaReady || !state.spaceContactBeneficiarySchemaReady || !state.spaceCreditContacts.length)
  const bookingLabel = internal ? 'Reservar para contato' : 'Solicitar reserva'
  const disabled = !canBook || internalUnavailable
  const title = internalUnavailable
    ? !state.spaceContactBeneficiarySchemaReady
      ? 'Aplique a migration de beneficiários de pacotes para ativar reservas internas.'
      : 'A lista de contatos ativos exige a migration de LGPD e pelo menos um contato não anonimizado.'
    : ''
  return `<article class="resource-card"><div class="resource-type">${types[resource.space_type] || 'Espaço'} · ${Number(resource.capacity)} pessoa(s)</div><h4>${esc(resource.name)}</h4><p>${esc(resource.description || 'Espaço para uso profissional.')}</p><small>${esc(resource.organization_label)} · ${esc(String(resource.opening_time).slice(0,5))}–${esc(String(resource.closing_time).slice(0,5))}</small><b>${Number(resource.hourly_rate) ? `${money(resource.hourly_rate)} / hora` : 'Consultar condições do plano'}</b><button class="button outline book-resource" data-id="${resource.id}" title="${esc(title)}" ${disabled ? 'disabled' : ''}>${bookingLabel}</button></article>`
}
function spaceCreditPackagesContent() {
  if (!state.spaceCreditPackages.length) return '<div class="tasks-empty">Nenhum pacote concedido ou disponível para esta organização.</div>'
  const partnerNames = new Map(state.partners.map((partner) => [
    partner.organization_id,
    partner.public_name || partner.organizations?.display_name || 'Empresa parceira',
  ]))
  const grouped = new Map()
  state.spaceCreditPackages.forEach((creditPackage) => {
    const beneficiaryKey = creditPackage.contact_id
      ? `contact:${creditPackage.contact_id}`
      : `organization:${creditPackage.client_organization_id}`
    if (!grouped.has(beneficiaryKey)) grouped.set(beneficiaryKey, [])
    grouped.get(beneficiaryKey).push(creditPackage)
  })
  return `<div class="credit-package-groups">${[...grouped.entries()].map(([beneficiaryKey, packages]) => {
    const beneficiary = packages[0]
    const contact = beneficiary.contact_id
      ? state.spaceCreditContacts.find((item) => item.id === beneficiary.contact_id)
      : null
    const clientName = contact
      ? contact.company_name ? `${contact.company_name} · ${contact.display_name}` : contact.display_name
      : partnerNames.get(beneficiary.client_organization_id) || beneficiary.client_organization_label || 'Empresa cliente'
    const beneficiaryType = beneficiary.contact_id ? 'Contato do CRM' : 'Empresa parceira'
    return `<section class="credit-package-group" data-beneficiary="${esc(beneficiaryKey)}"><div class="credit-package-company"><div><h3>${esc(clientName)}</h3><small>${beneficiaryType}</small></div><span>${packages.length} pacote(s)</span></div>${packages.map((creditPackage) => {
      const total = Number(creditPackage.total_hours) || 0
      const used = Number(creditPackage.used_hours) || 0
      const remaining = Math.max(0, total - used)
      const progress = total ? Math.min(100, Math.round(used / total * 100)) : 0
      const today = new Date()
      const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
      const status = creditPackage.valid_until < todayKey ? 'expired' : creditPackage.status
      const statusLabel = { active: 'Ativo', exhausted: 'Esgotado', expired: 'Expirado' }[status] || status
      const resourceLabel = { all: 'Todos os espaços', meeting_room: 'Sala de reunião', private_desk: 'Mesa privativa', podcast_studio: 'Estúdio de podcast' }[creditPackage.resource_type]
      const expiryDate = new Intl.DateTimeFormat('pt-BR').format(new Date(`${creditPackage.valid_until}T12:00:00`))
      return `<article class="credit-package-card"><div class="credit-package-heading"><div><b>${esc(creditPackage.package_name)}</b><span>${creditPackage.package_period === 'monthly' ? 'Mensal' : 'Avulso'} · ${esc(resourceLabel || 'Espaços')}</span></div><span class="result-badge ${status === 'active' ? 'won' : ''}">${statusLabel}</span></div><div class="credit-package-balance"><strong>${remaining.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h</strong><span>disponíveis de ${total.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h</span></div><progress value="${progress}" max="100" aria-label="Consumo do pacote: ${progress}%"></progress><div class="credit-package-footer"><span>${used.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h consumidas</span><span>Válido até ${expiryDate}</span></div>${['owner', 'admin'].includes(state.role) ? `<button type="button" class="button quiet renew-credit-package" data-client-id="${creditPackage.client_organization_id || ''}" data-contact-id="${creditPackage.contact_id || ''}" data-beneficiary-type="${creditPackage.contact_id ? 'contact' : 'organization'}" data-package-id="${creditPackage.id}" data-package-name="${esc(creditPackage.package_name)}">Conceder / renovar</button>` : ''}</article>`
    }).join('')}</section>`
  }).join('')}</div>`
}
function reservationCard(reservation) {
  const resource = reservation.bookable_resources || {}
  const host = resource.organization_id === state.orgId
  const canManage = host && ['owner','admin'].includes(state.role)
  const canCancel = ['owner','admin','member'].includes(state.role)
    && ['requested','confirmed'].includes(reservation.status)
    && (!host || reservation.requesting_organization_id === state.orgId)
  const states = { requested: 'Pendente', confirmed: 'Confirmada', declined: 'Recusada', cancelled: 'Cancelada', completed: 'Concluída' }
  const statusControl = canManage && ['requested','confirmed'].includes(reservation.status)
    ? `<select class="reservation-status" data-id="${reservation.id}" aria-label="Atualizar status"><option value="${reservation.status}">${states[reservation.status]}</option><option value="confirmed">Confirmar</option><option value="declined">Recusar</option><option value="completed">Concluir</option></select>`
    : `<span class="result-badge ${reservation.status === 'confirmed' ? 'won' : ''}">${states[reservation.status] || reservation.status}</span>`
  const controls = `${statusControl}${canCancel ? `<button class="button quiet reservation-cancel" data-id="${reservation.id}">Cancelar pedido</button>` : ''}`
  const checkInStatus = reservation.checked_in_at ? `Check-in realizado ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(reservation.checked_in_at))}` : 'Check-in pendente'
  const bookingCode = reservation.id.slice(0, 8).toUpperCase()
  const creditNote = reservation.credit_package_id ? ` · Banco de horas: ${Number(reservation.billed_hours || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h` : ''
  const contact = reservation.beneficiary_contact_id
    ? state.spaceCreditContacts.find((item) => item.id === reservation.beneficiary_contact_id)
    : null
  const contactLabel = contact ? ` · Para ${contact.company_name ? `${contact.company_name} · ` : ''}${contact.display_name}` : ''
  return `<article class="reservation-row"><div class="reservation-copy"><b>${esc(resource.name || 'Espaço')} · ${host ? 'pedido recebido' : esc(resource.organization_label || 'pedido enviado')}</b><span>${date(reservation.starts_at)} ${new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit'}).format(new Date(reservation.starts_at))}–${new Intl.DateTimeFormat('pt-BR',{hour:'2-digit',minute:'2-digit'}).format(new Date(reservation.ends_at))} · Código ${bookingCode}${creditNote}${esc(contactLabel)}</span><p>${esc(reservation.purpose)}</p>${reservation.status === 'confirmed' ? `<small class="reservation-checkin-status">${esc(checkInStatus)}</small>` : ''}</div>${controls}${reservation.status === 'confirmed' ? `<button type="button" class="button outline reservation-voucher" data-id="${reservation.id}">Gerar Voucher / Check-in QR Code</button>` : ''}</article>`
}
function partnerRequestsContent(requests) {
  if (!requests.length) return '<div class="tasks-empty">Nenhum pedido enviado ou recebido até agora.</div>'
  const statusLabels = { submitted: 'Enviado', accepted: 'Aceito', declined: 'Recusado', cancelled: 'Cancelado', completed: 'Concluído' }
  return requests.map((item) => {
    const otherId = item.direction === 'sent' ? item.partner_organization_id : item.requesting_organization_id
    const other = state.partners.find((profile) => profile.organization_id === otherId)
    const name = other?.public_name || other?.organizations?.display_name || 'organização parceira'
    const actions = item.direction === 'received' && item.status === 'submitted' && ['owner','admin','member'].includes(state.role)
      ? `<div class="partner-request-actions"><button class="button outline partner-request-response" data-id="${item.id}" data-response="accepted">Aceitar</button><button class="button quiet partner-request-response" data-id="${item.id}" data-response="declined">Recusar</button></div>`
      : `<span class="result-badge ${item.status === 'accepted' || item.status === 'completed' ? 'won' : ''}">${statusLabels[item.status] || item.status}</span>`
    return `<article class="request-row"><div class="request-copy"><b>${item.direction === 'sent' ? 'Enviado para' : 'Recebido de'} ${esc(name)}</b><p>${esc(item.need_summary)}</p><small>${date(item.created_at)}</small></div>${actions}</article>`
  }).join('')
}
function openPartnerProfileDialog() {
  const profile = state.ownPartnerProfile
  const form = document.querySelector('#partner-profile-form')
  form.reset()
  form.elements.public_name.value = profile?.public_name || state.orgs.find((item) => item.id === state.orgId)?.display_name || ''
  form.elements.summary.value = profile?.summary || ''
  form.elements.categories.value = profile?.categories?.join(', ') || ''
  form.elements.service_regions.value = profile?.service_regions?.join(', ') || ''
  form.elements.city.value = profile?.city || (profile && state.partnerLocationSchemaReady ? '' : 'Garanhuns')
  form.elements.state.value = profile?.state || (profile && state.partnerLocationSchemaReady ? '' : 'PE')
  form.elements.public_contact.value = profile?.public_contact || ''
  form.elements.pix_key.value = profile?.pix_key || ''
  form.elements.pix_key_type.value = profile?.pix_key_type || 'cpf'
  form.elements.pix_beneficiary_name.value = profile?.pix_beneficiary_name || ''
  form.elements.status.value = profile?.status || 'draft'
  document.querySelector('#partner-profile-notice').hidden = true
  document.querySelector('#partner-profile-dialog').showModal()
}
function closePartnerProfileDialog() { document.querySelector('#partner-profile-dialog')?.close() }
async function savePartnerProfile(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const splitList = (value) => String(value || '').split(',').map((item) => item.trim()).filter(Boolean).slice(0, 20)
  const city = String(form.get('city') || '').trim()
  const stateCode = String(form.get('state') || '').trim().toUpperCase()
  const payload = { public_name: String(form.get('public_name') || '').trim(), summary: String(form.get('summary') || '').trim() || null, categories: splitList(form.get('categories')), service_regions: splitList(form.get('service_regions')), public_contact: String(form.get('public_contact') || '').trim() || null, status: form.get('status') }
  const pixKey = String(form.get('pix_key') || '').trim()
  const pixKeyType = String(form.get('pix_key_type') || '')
  const pixBeneficiaryName = normalizeMerchantText(form.get('pix_beneficiary_name'), 25)
  if (state.partnerPixSchemaReady) {
    if (Boolean(pixKey) !== Boolean(pixKeyType && pixKey)) return setPartnerProfileMessage('Informe a chave Pix e o tipo correspondente, ou deixe ambos vazios.')
    if (pixKey && (!validatePixKey(pixKey, pixKeyType) || !pixBeneficiaryName)) return setPartnerProfileMessage('Confira a chave Pix, o tipo e o nome do recebedor (até 25 caracteres, sem acentos).')
    Object.assign(payload, {
      pix_key: pixKey || null,
      pix_key_type: pixKey ? pixKeyType : null,
      pix_beneficiary_name: pixKey ? pixBeneficiaryName : null,
    })
  }
  const canSaveLocation = state.partnerLocationSchemaReady
  if (canSaveLocation && (city.length < 2 || city.length > 100)) return setPartnerProfileMessage('Informe a cidade da organização (2 a 100 caracteres).')
  if (canSaveLocation && !/^[A-Z]{2}$/.test(stateCode)) return setPartnerProfileMessage('Informe uma UF válida com duas letras.')
  if (canSaveLocation) Object.assign(payload, { city, state: stateCode })
  const result = state.ownPartnerProfile
    ? await supabase.from('partner_profiles').update(payload).eq('organization_id', state.orgId)
    : await supabase.from('partner_profiles').insert({ ...payload, organization_id: state.orgId })
  if (result.error) return setPartnerProfileMessage(dbError(result.error))
  closePartnerProfileDialog(); await refreshWorkspace()
  if (!canSaveLocation) message('Perfil salvo. Para gravar a sede e usá-la no matching local, aplique a migration do Painel Piloto.', 'error')
}
function setPartnerProfileMessage(text) { const box = document.querySelector('#partner-profile-notice'); box.textContent = text; box.dataset.type = 'error'; box.hidden = false }
function openPartnerRequestDialog(organizationId, needSummary = '', leadId = '') {
  const form = document.querySelector('#partner-request-form')
  form.reset()
  form.elements.lead_id.value = leadId
  form.elements.partner_organization_id.innerHTML = `<option value="">Selecione um parceiro</option>${state.partners.map((partner) => `<option value="${partner.organization_id}">${esc(partner.public_name || partner.organizations?.display_name || 'Parceiro')}</option>`).join('')}`
  form.elements.partner_organization_id.value = organizationId
  form.elements.need_summary.value = needSummary
  const partner = state.partners.find((item) => item.organization_id === organizationId)
  document.querySelector('#partner-request-title').textContent = leadId ? 'Encaminhar lead para parceiro' : `Solicitar serviço${partner ? ` · ${partner.public_name || partner.organizations?.display_name || 'parceiro'}` : ''}`
  document.querySelector('#partner-request-notice').hidden = true
  document.querySelector('#partner-request-dialog').showModal()
}
function closePartnerRequestDialog() { document.querySelector('#partner-request-dialog')?.close() }
async function savePartnerRequest(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  if (form.get('approved_share') !== 'on') return setPartnerRequestMessage('Marque a autorização para compartilhar o texto com o parceiro.')
  const leadId = String(form.get('lead_id') || '')
  const needSummary = String(form.get('need_summary') || '').trim()
  const partnerOrganizationId = String(form.get('partner_organization_id') || '')
  if (!partnerOrganizationId) return setPartnerRequestMessage('Selecione um parceiro.')
  const result = leadId
    ? await supabase.rpc('forward_lead_to_partner', {
      p_lead_id: leadId,
      p_partner_organization_id: partnerOrganizationId,
      p_need_summary: needSummary,
      p_approved_share: true,
    })
    : await supabase.from('partner_requests').insert({
      requesting_organization_id: state.orgId,
      partner_organization_id: partnerOrganizationId,
      need_summary: needSummary,
      approved_share: true,
      approved_by: state.session.user.id,
      status: 'submitted',
    })
  if (result.error) return setPartnerRequestMessage(dbError(result.error))
  closePartnerRequestDialog(); await refreshWorkspace()
  if (leadId) message('Lead encaminhado para o parceiro selecionado.', 'success')
}
function setPartnerRequestMessage(text) { const box = document.querySelector('#partner-request-notice'); box.textContent = text; box.dataset.type = 'error'; box.hidden = false }
async function respondToPartnerRequest(id, response) {
  const { error } = await supabase.rpc('respond_partner_request', { p_request_id: id, p_response: response })
  if (error) return message(dbError(error))
  await refreshWorkspace()
}
function openResourceDialog() { document.querySelector('#resource-form').reset(); document.querySelector('#resource-notice').hidden = true; document.querySelector('#resource-dialog').showModal() }
function closeResourceDialog() { document.querySelector('#resource-dialog')?.close() }
async function saveResource(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const opening = String(form.get('opening_time')), closing = String(form.get('closing_time'))
  if (opening >= closing) return setResourceMessage('O horário final precisa ser posterior ao horário inicial.')
  const { error } = await supabase.from('bookable_resources').insert({ organization_id: state.orgId, organization_label: state.orgs.find((item) => item.id === state.orgId)?.display_name || 'O Escritório', name: String(form.get('name')).trim(), space_type: form.get('space_type'), description: String(form.get('description') || '').trim() || null, capacity: Number(form.get('capacity')), hourly_rate: Number(form.get('hourly_rate')), opening_time: opening, closing_time: closing })
  if (error) return setResourceMessage(dbError(error))
  closeResourceDialog(); await refreshWorkspace()
}
function setResourceMessage(text) { const box = document.querySelector('#resource-notice'); box.textContent = text; box.dataset.type = 'error'; box.hidden = false }
function openReservationDialog(resourceId) {
  const resource = state.bookableResources.find((item) => item.id === resourceId)
  if (!resource) return
  const form = document.querySelector('#reservation-form'); form.reset(); form.elements.resource_id.value = resourceId
  const internal = resource.organization_id === state.orgId
  if (internal && !state.spaceContactBeneficiarySchemaReady) {
    return setReservationMessage('Aplique a migration de beneficiários de pacotes antes de registrar reservas internas.')
  }
  const contactField = document.querySelector('#reservation-beneficiary-contact-field')
  const contactSelect = form.elements.beneficiary_contact_id
  contactField.hidden = !internal
  contactSelect.required = internal
  contactSelect.disabled = !internal
  contactSelect.innerHTML = `<option value="">Selecione um contato ativo</option>${state.spaceCreditContacts.map((contact) => {
    const label = contact.company_name ? `${contact.company_name} · ${contact.display_name}` : contact.display_name
    return `<option value="${contact.id}">${esc(label)}</option>`
  }).join('')}`
  const creditOption = [...form.elements.billing_method.options].find((option) => option.value === 'credits')
  if (creditOption) creditOption.disabled = !state.creditPackageSchemaReady
  document.querySelector('#reservation-title').textContent = `Reservar ${resource.name}`
  document.querySelector('#reservation-notice').hidden = true
  updateReservationBillingPreview()
  document.querySelector('#reservation-dialog').showModal()
}
function closeReservationDialog() { document.querySelector('#reservation-dialog')?.close() }
function updateReservationBillingPreview() {
  const form = document.querySelector('#reservation-form')
  if (!form) return
  const resource = state.bookableResources.find((item) => item.id === form.elements.resource_id.value)
  const usesCredits = form.elements.billing_method.value === 'credits'
  const packageField = document.querySelector('#reservation-package-field')
  const packageSelect = form.elements.credit_package_id
  const preview = document.querySelector('#reservation-billing-preview')
  packageField.hidden = !usesCredits
  packageSelect.disabled = !usesCredits

  const startsAt = new Date(form.elements.starts_at.value)
  const endsAt = new Date(form.elements.ends_at.value)
  const beneficiaryContactId = form.elements.beneficiary_contact_id.value
  const hours = !Number.isNaN(startsAt.valueOf()) && !Number.isNaN(endsAt.valueOf()) && endsAt > startsAt
    ? Math.round((endsAt - startsAt) / 3600000 * 100) / 100
    : 0
  if (!usesCredits) {
    packageSelect.innerHTML = '<option value="">Não será usado pacote</option>'
    preview.innerHTML = hours ? `<span>Reserva avulsa · ${hours.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h · cobrança separada</span>` : '<span>Informe início e fim para calcular a duração da reserva.</span>'
    return
  }

  const today = new Date()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const eligible = state.spaceCreditPackages.filter((creditPackage) => (
    resource
    && creditPackage.organization_id === resource.organization_id
    && (resource.organization_id === state.orgId
      ? creditPackage.client_organization_id === null
        && creditPackage.contact_id === beneficiaryContactId
      : creditPackage.client_organization_id === state.orgId && creditPackage.contact_id === null)
    && creditPackage.status === 'active'
    && creditPackage.valid_until >= todayKey
    && (creditPackage.resource_type === 'all' || creditPackage.resource_type === resource.space_type)
  ))
  const previousSelection = packageSelect.value
  packageSelect.innerHTML = `<option value="">Selecione um pacote</option>${eligible.map((creditPackage) => {
    const remaining = Math.max(0, Number(creditPackage.total_hours) - Number(creditPackage.used_hours))
    const enough = hours > 0 && remaining >= hours
    return `<option value="${creditPackage.id}" ${enough ? '' : 'disabled'}>${esc(creditPackage.package_name)} · ${remaining.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h disponíveis${enough ? '' : ' · saldo insuficiente'}</option>`
  }).join('')}`
  if (eligible.some((creditPackage) => creditPackage.id === previousSelection)) packageSelect.value = previousSelection

  const selected = eligible.find((creditPackage) => creditPackage.id === packageSelect.value)
  if (!hours) {
    preview.innerHTML = '<span>Informe início e fim para calcular quantas horas serão abatidas.</span>'
  } else if (!eligible.length) {
    preview.innerHTML = `<span class="billing-insufficient">${hours.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h serão descontadas. Não há pacote ativo compatível para este espaço.</span>`
  } else if (!selected) {
    preview.innerHTML = `<span>${hours.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h serão descontadas quando a reserva for confirmada. Selecione um pacote com saldo suficiente.</span>`
  } else {
    const remaining = Number(selected.total_hours) - Number(selected.used_hours)
    const enough = remaining >= hours
    preview.innerHTML = `<span class="${enough ? 'billing-sufficient' : 'billing-insufficient'}">${hours.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h serão descontadas · saldo ${remaining.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}h ${enough ? 'suficiente' : 'insuficiente'}.</span>`
  }
}
async function saveReservation(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const startsAt = new Date(form.get('starts_at')), endsAt = new Date(form.get('ends_at'))
  const resource = state.bookableResources.find((item) => item.id === form.get('resource_id'))
  if (!resource || Number.isNaN(startsAt.valueOf()) || Number.isNaN(endsAt.valueOf()) || startsAt <= new Date() || endsAt <= startsAt) return setReservationMessage('Informe um período válido no futuro.')
  if ((endsAt - startsAt) / 3600000 > 8) return setReservationMessage('Cada reserva pode ter no máximo 8 horas.')
  const startClock = `${String(startsAt.getHours()).padStart(2,'0')}:${String(startsAt.getMinutes()).padStart(2,'0')}`
  const endClock = `${String(endsAt.getHours()).padStart(2,'0')}:${String(endsAt.getMinutes()).padStart(2,'0')}`
  if (startsAt.toDateString() !== endsAt.toDateString() || startClock < String(resource.opening_time).slice(0,5) || endClock > String(resource.closing_time).slice(0,5)) return setReservationMessage(`Escolha um horário dentro do funcionamento: ${String(resource.opening_time).slice(0,5)} às ${String(resource.closing_time).slice(0,5)} no mesmo dia.`)
  const internal = resource.organization_id === state.orgId
  const beneficiaryContactId = internal ? String(form.get('beneficiary_contact_id') || '') : ''
  if (internal && (!state.contactPrivacySchemaReady || !state.spaceCreditContacts.some((contact) => contact.id === beneficiaryContactId))) {
    return setReservationMessage('Selecione um contato ativo e não anonimizado para registrar uma reserva interna.')
  }
  const billingHours = Math.round((endsAt - startsAt) / 3600000 * 100) / 100
  const billingMethod = String(form.get('billing_method') || 'one_off')
  const creditPackageId = billingMethod === 'credits' ? String(form.get('credit_package_id') || '') : ''
  if (billingMethod === 'credits') {
    if (!state.creditPackageSchemaReady) return setReservationMessage('Aplique a migration de Pacotes e Banco de Horas antes de usar créditos.')
    const creditPackage = state.spaceCreditPackages.find((item) => item.id === creditPackageId)
    const remaining = creditPackage ? Number(creditPackage.total_hours) - Number(creditPackage.used_hours) : 0
    if (!creditPackage || creditPackage.organization_id !== resource.organization_id
      || (internal
        ? creditPackage.client_organization_id !== null || creditPackage.contact_id !== beneficiaryContactId
        : creditPackage.client_organization_id !== state.orgId || creditPackage.contact_id !== null)
      || (creditPackage.resource_type !== 'all' && creditPackage.resource_type !== resource.space_type)
      || creditPackage.status !== 'active'
      || creditPackage.valid_until < new Date().toISOString().slice(0, 10)
      || remaining < billingHours) {
      return setReservationMessage('O pacote selecionado não está ativo, não permite este espaço ou não tem saldo suficiente.')
    }
  }
  const { data: hasConflict, error: conflictError } = await supabase.rpc('check_space_reservation_conflict', {
    p_requesting_organization_id: state.orgId,
    p_resource_id: resource.id,
    p_starts_at: startsAt.toISOString(),
    p_ends_at: endsAt.toISOString(),
    p_beneficiary_contact_id: beneficiaryContactId || null,
  })
  if (conflictError) return setReservationMessage(dbError(conflictError))
  if (hasConflict) return setReservationMessage('Esse horário já está ocupado. Escolha outro horário para continuar.')
  const { error } = await supabase.from('space_reservations').insert({ resource_id: resource.id, requesting_organization_id: state.orgId, beneficiary_contact_id: beneficiaryContactId || null, starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(), purpose: String(form.get('purpose') || '').trim(), credit_package_id: creditPackageId || null })
  if (error) return setReservationMessage(error.code === '23P01' ? 'Esse horário acabou de ser reservado. Escolha outro horário.' : dbError(error))
  closeReservationDialog(); await refreshWorkspace()
}
function setReservationMessage(text) { const box = document.querySelector('#reservation-notice'); box.textContent = text; box.dataset.type = 'error'; box.hidden = false }
async function updateReservationStatus(id, status) {
  const { error } = await supabase.from('space_reservations').update({ status }).eq('id', id)
  if (error) { message(dbError(error)); return refreshWorkspace() }
  await refreshWorkspace()
}
async function cancelReservation(id) {
  const { error } = await supabase.from('space_reservations').update({ status: 'cancelled' }).eq('id', id)
  if (error) return message(dbError(error))
  await refreshWorkspace()
}
function creditPackageCustomerOptions() {
  const customers = new Map()
  state.spaceCreditClients.forEach((client) => customers.set(client.client_organization_id, client.client_organization_label))
  state.partners.forEach((partner) => customers.set(partner.organization_id, partner.public_name || partner.organizations?.display_name || 'Empresa parceira'))
  state.spaceCreditPackages.forEach((creditPackage) => {
    if (creditPackage.client_organization_id && !customers.has(creditPackage.client_organization_id)) {
      customers.set(creditPackage.client_organization_id, creditPackage.client_organization_label || 'Empresa cliente')
    }
  })
  return [...customers.entries()].sort((left, right) => left[1].localeCompare(right[1], 'pt-BR'))
}
function openCreditPackageDialog(clientId = '', packageName = '', packageId = '', beneficiaryType = 'contact', contactId = '') {
  const form = document.querySelector('#credit-package-form')
  form.reset()
  const customers = creditPackageCustomerOptions()
  const previousPackage = state.spaceCreditPackages.find((item) => item.id === packageId)
  form.elements.client_organization_id.innerHTML = `<option value="">Selecione uma empresa</option>${customers.map(([id, name]) => `<option value="${id}">${esc(name)}</option>`).join('')}`
  form.elements.contact_id.innerHTML = `<option value="">Selecione um contato ativo</option>${state.spaceCreditContacts.map((contact) => {
    const label = contact.company_name ? `${contact.company_name} · ${contact.display_name}` : contact.display_name
    return `<option value="${contact.id}">${esc(label)}</option>`
  }).join('')}`
  form.elements.beneficiary_type.value = beneficiaryType || 'contact'
  form.elements.client_organization_id.value = clientId
  form.elements.contact_id.value = contactId
  form.elements.package_name.value = packageName
  if (previousPackage) {
    form.elements.beneficiary_type.value = previousPackage.contact_id ? 'contact' : 'organization'
    form.elements.contact_id.value = previousPackage.contact_id || ''
    form.elements.client_organization_id.value = previousPackage.client_organization_id || ''
    form.elements.package_period.value = previousPackage.package_period
    form.elements.resource_type.value = previousPackage.resource_type
    form.elements.total_hours.value = Number(previousPackage.total_hours)
  }
  const validUntil = new Date()
  validUntil.setDate(validUntil.getDate() + 30)
  form.elements.valid_until.value = `${validUntil.getFullYear()}-${String(validUntil.getMonth() + 1).padStart(2, '0')}-${String(validUntil.getDate()).padStart(2, '0')}`
  document.querySelector('#credit-package-title').textContent = packageName ? 'Conceder / renovar pacote' : 'Conceder pacote'
  document.querySelector('#credit-package-notice').hidden = true
  updateCreditPackageBeneficiaryFields()
  document.querySelector('#credit-package-dialog').showModal()
}
function updateCreditPackageBeneficiaryFields() {
  const form = document.querySelector('#credit-package-form')
  if (!form) return
  const contactSelected = form.elements.beneficiary_type.value === 'contact'
  const contactField = document.querySelector('#credit-package-contact-field')
  const organizationField = document.querySelector('#credit-package-organization-field')
  const contactSelect = form.elements.contact_id
  const organizationSelect = form.elements.client_organization_id
  const help = document.querySelector('#credit-package-beneficiary-help')

  contactField.hidden = !contactSelected
  organizationField.hidden = contactSelected
  contactSelect.required = contactSelected
  organizationSelect.required = !contactSelected
  contactSelect.disabled = !contactSelected || !state.contactPrivacySchemaReady || !state.spaceCreditContacts.length
  organizationSelect.disabled = contactSelected
  help.textContent = contactSelected
    ? state.contactPrivacySchemaReady
      ? state.spaceCreditContacts.length ? 'Somente contatos ativos e não anonimizados desta organização são exibidos.' : 'Cadastre um contato ativo no CRM antes de conceder um pacote para contato.'
      : 'A lista segura de contatos exige a migration de LGPD. Aplique-a antes de conceder pacotes para contatos.'
    : creditPackageCustomerOptions().length
      ? 'Empresas com perfil publicado ou relacionamento por reserva aparecem nesta lista.'
      : 'Publique o perfil da empresa parceira ou aguarde uma reserva para que ela apareça nesta lista.'
}
function closeCreditPackageDialog() { document.querySelector('#credit-package-dialog')?.close() }
async function saveCreditPackage(event) {
  event.preventDefault()
  if (!['owner', 'admin'].includes(state.role)) return setCreditPackageMessage('Somente proprietários e administradores podem conceder pacotes.')
  const form = new FormData(event.currentTarget)
  const totalHours = Number(form.get('total_hours'))
  if (!Number.isFinite(totalHours) || totalHours <= 0 || totalHours > 100000) return setCreditPackageMessage('Informe um total de horas maior que zero e até 100.000.')
  const beneficiaryType = String(form.get('beneficiary_type') || '')
  const contactId = beneficiaryType === 'contact' ? String(form.get('contact_id') || '') : ''
  const clientOrganizationId = beneficiaryType === 'organization' ? String(form.get('client_organization_id') || '') : ''
  if (beneficiaryType === 'contact' && (!state.contactPrivacySchemaReady || !state.spaceCreditContacts.some((contact) => contact.id === contactId))) {
    return setCreditPackageMessage('Selecione um contato ativo e não anonimizado desta organização.')
  }
  if (beneficiaryType === 'organization' && !clientOrganizationId) return setCreditPackageMessage('Selecione uma empresa parceira da rede.')
  const { error } = await supabase.rpc('grant_space_credit_package', {
    p_organization_id: state.orgId,
    p_client_organization_id: clientOrganizationId || null,
    p_contact_id: contactId || null,
    p_package_name: String(form.get('package_name') || '').trim(),
    p_package_period: String(form.get('package_period') || 'one_off'),
    p_resource_type: String(form.get('resource_type') || 'all'),
    p_total_hours: totalHours,
    p_valid_until: String(form.get('valid_until') || ''),
  })
  if (error) return setCreditPackageMessage(dbError(error))
  closeCreditPackageDialog()
  await refreshWorkspace()
  message('Pacote de horas concedido. A renovação gera um novo pacote e mantém o histórico.', 'success')
}
function setCreditPackageMessage(text) {
  const box = document.querySelector('#credit-package-notice')
  box.textContent = text
  box.dataset.type = 'error'
  box.hidden = false
}
async function openVoucherDialog(reservationId) {
  const reservation = state.reservations.find((item) => item.id === reservationId)
  if (!reservation?.check_in_code) return message('O voucher ainda não está disponível. Aplique a migration de Pacotes e Check-in no Supabase.')
  const resource = reservation.bookable_resources || {}
  const start = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(reservation.starts_at))
  const end = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' }).format(new Date(reservation.ends_at))
  const bookingCode = reservation.id.slice(0, 8).toUpperCase()
  document.querySelector('#voucher-details').innerHTML = `<div><span>Código da reserva</span><b>${bookingCode}</b></div><div><span>Espaço</span><b>${esc(resource.name || 'Espaço')}</b></div><div><span>Horário</span><b>${start}–${end}</b></div><div><span>Status do check-in</span><b>${reservation.checked_in_at ? 'Realizado' : 'Aguardando validação'}</b></div><div class="voucher-token"><span>Código de validação</span><code>${esc(reservation.check_in_code)}</code></div>`
  const checkInUrl = new URL(location.href)
  checkInUrl.searchParams.delete('checkin')
  checkInUrl.searchParams.set('checkin', reservation.check_in_code)
  checkInUrl.hash = '#reservations'
  document.querySelector('#voucher-dialog').showModal()
  try {
    await QRCode.toCanvas(document.querySelector('#voucher-qr'), checkInUrl.toString(), {
      width: 220,
      margin: 1,
      color: { dark: '#173f32', light: '#ffffff' },
    })
  } catch (error) {
    document.querySelector('#voucher-details')?.insertAdjacentHTML('beforeend', `<p class="notice" data-type="error">Não foi possível gerar o QR Code: ${esc(error.message || 'erro desconhecido')}</p>`)
  }
}
function closeVoucherDialog() { document.querySelector('#voucher-dialog')?.close() }
async function processCheckInFromUrl() {
  const code = new URLSearchParams(location.search).get('checkin')
  if (!code) return
  const { data, error } = await supabase.rpc('check_in_space_reservation', { p_check_in_code: code })
  if (error) return message(dbError(error))
  const url = new URL(location.href)
  url.searchParams.delete('checkin')
  history.replaceState(null, '', `${url.pathname}${url.search}#reservations`)
  await refreshWorkspace()
  message(data?.already_checked_in ? 'Este voucher já havia sido validado. O check-in permanece registrado no ERP.' : 'Check-in validado. A reserva foi atualizada no ERP.', 'success')
}

function opportunityCard(item) {
  const contact = item.contacts?.company_name || item.contacts?.display_name || 'Contato'
  const editable = ['owner', 'admin', 'member'].includes(state.role)
  const activeStages = stagesForOrg()
  const stageOptions = activeStages.map(([key, label]) => `<option value="${key}" ${key === item.stage ? 'selected' : ''}>${label}</option>`).join('')
  const stageIndex = activeStages.findIndex(([key]) => key === item.stage)
  const progress = activeStages.length > 1 && stageIndex >= 0 ? Math.round((stageIndex + 1) / activeStages.length * 100) : stageIndex === 0 ? 100 : 0
  return `<article class="opportunity-card" draggable="${editable}" data-id="${item.id}" data-risk="${dueByToday(item.next_action_at)}"><div class="card-top"><span class="source-dot"></span><span>${esc(item.source || 'Origem não informada')}</span><span class="opportunity-stage-badge">${esc(activeStages.find(([key]) => key === item.stage)?.[1] || 'Etapa')}</span></div><h3>${esc(item.title)}</h3><p>${esc(contact)}</p>${opportunityDetailsSummary(item.details)}<div class="card-bottom"><b>${money(item.expected_value)}</b><span>${date(item.next_action_at)}</span></div><div class="opportunity-progress"><div><span>Progresso da etapa</span><b>${progress}%</b></div><progress value="${progress}" max="100" aria-label="Progresso da etapa: ${progress}%"></progress></div><label class="stage-mover">Etapa<select class="stage-select" data-id="${item.id}" aria-label="Mover ${esc(item.title)} para outra etapa" ${editable ? '' : 'disabled'}>${stageOptions}</select></label><button class="task-add-button add-task" data-id="${item.id}" ${editable ? '' : 'disabled'}>＋ Adicionar acompanhamento</button><button class="outcome-link record-outcome" data-id="${item.id}" ${editable ? '' : 'disabled'}>Registrar como ganha ou perdida</button><button type="button" class="button outline ai-generate" data-record-type="opportunity" data-id="${item.id}">Gerar com IA</button></article>`
}
function opportunityDetailsSummary(details = {}) {
  const labels = new Map(Object.values(opportunityFieldsBySegment).flat().map(([name, label]) => [name, label]))
  const entries = Object.entries(details || {}).filter(([, value]) => String(value || '').trim()).slice(0, 3)
  if (!entries.length) return ''
  return `<div class="opportunity-details">${entries.map(([name, value]) => `<span><b>${esc(labels.get(name) || name)}:</b> ${esc(value)}</span>`).join('')}</div>`
}
function closedOpportunityRow(item) {
  const won = item.status === 'won'
  const contact = item.contacts?.company_name || item.contacts?.display_name || 'Contato'
  const existingReceivable = state.receivables.find((receivable) => receivable.opportunity_id === item.id && receivable.status !== 'cancelled')
  return `<article class="task-card result-row"><div class="task-copy"><b>${esc(item.title)}</b><span>${esc(contact)} · ${money(item.expected_value)}</span>${!won && item.loss_reason ? `<p>Motivo: ${esc(item.loss_reason)}</p>` : ''}</div><span class="result-badge ${won ? 'won' : 'lost'}">${won ? 'Ganha' : 'Perdida'}</span>${won && state.receivablesSchemaReady && ['owner','admin','member'].includes(state.role) ? `<button class="button outline create-receivable-from-opportunity" data-id="${item.id}">${existingReceivable ? 'Cobrança já preparada' : 'Preparar cobrança'}</button>` : ''}</article>`
}
function contactsContent(contacts, canEdit) {
  if (!contacts.length) return '<div class="tasks-empty">Nenhum contato cadastrado neste espaço.</div>'
  const canAnonymize = ['owner', 'admin'].includes(state.role)
  return contacts.map((contact) => {
    const consent = contact.contact_consent_at ? `Autorização LGPD confirmada em ${date(contact.contact_consent_at)}` : 'Autorização LGPD não registrada'
    const anonymized = contact.anonymized_at ? `Dados anonimizados em ${date(contact.anonymized_at)}` : ''
    return `<article class="contact-row" data-search="${esc([contact.display_name, contact.company_name, contact.email].filter(Boolean).join(' ').toLowerCase())}"><div class="contact-avatar">${esc((contact.display_name || '?')[0].toUpperCase())}</div><div class="contact-main"><b>${esc(contact.display_name)}</b><span>${esc(contact.company_name || (contact.contact_kind === 'company' ? 'Empresa' : 'Pessoa'))}</span><div class="contact-lgpd"><span>${esc(consent)}</span>${anonymized ? `<span>${esc(anonymized)}</span>` : ''}</div></div><div class="contact-channel">${contact.email ? `<a href="mailto:${esc(contact.email)}">${esc(contact.email)}</a>` : ''}${contact.phone ? `<a href="tel:${esc(contact.phone)}">${esc(contact.phone)}</a>` : ''}</div><span class="contact-origin">${esc(contact.source || 'Origem não informada')}</span><button class="button quiet new-opportunity-for-contact" data-id="${contact.id}" ${canEdit && !contact.anonymized_at ? '' : 'disabled'}>Nova oportunidade</button><button class="button quiet edit-contact" data-id="${contact.id}" ${canEdit && !contact.anonymized_at ? '' : 'disabled'}>Editar</button>${canAnonymize && !contact.anonymized_at ? `<button class="button quiet anonymize-contact" data-id="${contact.id}" ${state.contactPrivacySchemaReady ? '' : 'disabled'} title="${state.contactPrivacySchemaReady ? 'Remover dados pessoais e preservar o histórico' : 'Aplique a migration de estabilização e LGPD primeiro'}">Anonimizar Dados (LGPD)</button>` : ''}</article>`
  }).join('')
}
function taskCard(task) {
  const deadline = task.due_at ? date(task.due_at) : 'Sem prazo'
  const today = new Date()
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const overdue = task.due_at && String(task.due_at).slice(0, 10) < todayKey
  const assignee = task.assigned_to ? memberDisplayName(task.assigned_to) : 'Sem responsável'
  return `<article class="task-card ${overdue ? 'task-overdue' : ''}"><div class="task-copy"><b>${esc(task.title)}</b><span>${esc(task.opportunities?.title || 'Oportunidade')} · ${esc(assignee)}</span>${task.description ? `<p>${esc(task.description)}</p>` : ''}</div><span class="task-deadline ${overdue ? 'overdue-label' : ''}">${overdue ? 'Vencido · ' : ''}${deadline}</span><button class="button quiet complete-task" data-id="${task.id}" ${['owner', 'admin', 'member'].includes(state.role) ? '' : 'disabled'}>Concluir</button></article>`
}
function memberDisplayName(userId) {
  if (userId === state.session?.user?.id) return 'Você'
  const index = state.members.findIndex((member) => member.user_id === userId)
  return index < 0 ? 'Integrante' : state.members[index].user_profiles?.display_name || `Integrante ${index + 1}`
}
function memberRoleLabel(role) {
  return ({ owner: 'Proprietário', admin: 'Administrador', member: 'Integrante', viewer: 'Leitura' })[role] || 'Integrante'
}
function closeDialog() { document.querySelector('#opportunity-dialog')?.close() }
function openOpportunityDialog(contactId = '') {
  const form = document.querySelector('#opportunity-form')
  form.reset()
  form.elements.namedItem('contact_id').value = contactId
  document.querySelector('#dialog-notice').hidden = true
  updateNewOpportunityContactFields()
  renderOpportunitySegmentFields()
  document.querySelector('#opportunity-dialog').showModal()
}
function renderOpportunitySegmentFields() {
  const segment = state.orgs.find((item) => item.id === state.orgId)?.segment || 'services'
  const fields = opportunityFieldsBySegment[segment] || opportunityFieldsBySegment.other
  document.querySelector('#opportunity-segment-fields').innerHTML = `<div class="segment-detail-fields"><h3>Dados úteis para ${esc(segmentLabel(state.orgs.find((item) => item.id === state.orgId)))} </h3><div class="segment-detail-grid">${fields.map(([name, label, type = 'text', options = []]) => `<label>${esc(label)}${type === 'select' ? `<select name="detail_${name}" data-opportunity-detail="${name}"><option value="">Selecione</option>${options.map((option) => `<option value="${esc(option)}">${esc(option)}</option>`).join('')}</select>` : `<input name="detail_${name}" data-opportunity-detail="${name}" type="${type}" maxlength="160" placeholder="Opcional">`}</label>`).join('')}</div></div>`
}
function updateNewOpportunityContactFields() {
  const existingContact = Boolean(document.querySelector('#opportunity-contact').value)
  const fields = document.querySelector('#opportunity-new-contact-fields')
  fields.hidden = existingContact
  fields.querySelector('[name="contact_name"]').required = !existingContact
}
function openTaskDialog(opportunityId) {
  const opportunity = state.opportunities.find((item) => item.id === opportunityId)
  if (!opportunity) return
  const form = document.querySelector('#task-form')
  form.reset()
  form.elements.opportunity_id.value = opportunityId
  document.querySelector('#task-opportunity-label').textContent = opportunity.title
  document.querySelector('#task-notice').hidden = true
  document.querySelector('#task-dialog').showModal()
}
function closeTaskDialog() { document.querySelector('#task-dialog')?.close() }
function openOutcomeDialog(opportunityId) {
  const opportunity = state.opportunities.find((item) => item.id === opportunityId)
  if (!opportunity) return
  const form = document.querySelector('#outcome-form')
  form.reset()
  form.elements.namedItem('opportunity_id').value = opportunityId
  document.querySelector('#outcome-opportunity-label').textContent = opportunity.title
  document.querySelector('#outcome-notice').hidden = true
  updateLossReasonVisibility()
  document.querySelector('#outcome-dialog').showModal()
}
function closeOutcomeDialog() { document.querySelector('#outcome-dialog')?.close() }
function updateLossReasonVisibility() {
  const lost = document.querySelector('#outcome-status').value === 'lost'
  document.querySelector('#loss-reason-field').hidden = !lost
}
async function saveOutcome(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const opportunityId = form.get('opportunity_id')
  const status = form.get('status')
  const { error } = await supabase.from('opportunities').update({
    status,
    loss_reason: status === 'lost' ? (form.get('loss_reason') || null) : null,
  }).eq('organization_id', state.orgId).eq('id', opportunityId)
  if (error) {
    const box = document.querySelector('#outcome-notice')
    box.textContent = dbError(error); box.dataset.type = 'error'; box.hidden = false
    return
  }
  closeOutcomeDialog()
  await refreshWorkspace()
}
async function changeOpportunityStage(opportunityId, nextStage) {
  const opportunity = state.opportunities.find((item) => item.id === opportunityId)
  if (!opportunity || opportunity.stage === nextStage) return
  const previousStage = opportunity.stage
  opportunity.stage = nextStage
  renderWorkspace()
  const { error } = await supabase.from('opportunities').update({ stage: nextStage }).eq('organization_id', state.orgId).eq('id', opportunityId)
  if (error) {
    opportunity.stage = previousStage
    renderWorkspace()
    message(dbError(error))
    return
  }
  await refreshWorkspace()
}
async function saveTask(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const dueDate = form.get('due_at')
  const { error } = await supabase.from('tasks').insert({
    organization_id: state.orgId,
    opportunity_id: form.get('opportunity_id'),
    title: form.get('title'),
    description: form.get('description') || null,
    due_at: dueDate ? new Date(`${dueDate}T12:00:00`).toISOString() : null,
    assigned_to: form.get('assigned_to') || null,
  })
  if (error) return setTaskMessage(dbError(error))
  closeTaskDialog()
  await refreshWorkspace()
}
async function completeTask(taskId) {
  const { error } = await supabase.from('tasks').update({ status: 'done' }).eq('organization_id', state.orgId).eq('id', taskId)
  if (error) return message(dbError(error))
  await refreshWorkspace()
}
function setTaskMessage(text) {
  const box = document.querySelector('#task-notice')
  box.textContent = text; box.dataset.type = 'error'; box.hidden = false
}
function openContactDialog(contactId = '') {
  const form = document.querySelector('#contact-form')
  form.reset()
  state.editingContactId = contactId
  const contact = state.contacts.find((item) => item.id === contactId)
  document.querySelector('#contact-dialog-title').textContent = contact ? 'Editar contato' : 'Novo contato'
  document.querySelector('#contact-notice').hidden = true
  if (contact) {
    form.elements.namedItem('display_name').value = contact.display_name || ''
    form.elements.namedItem('company_name').value = contact.company_name || ''
    form.elements.namedItem('email').value = contact.email || ''
    form.elements.namedItem('phone').value = contact.phone || ''
    form.elements.namedItem('source').value = contact.source || ''
    form.elements.namedItem('notes').value = contact.notes || ''
    form.elements.namedItem('consent').checked = Boolean(contact.contact_consent_at)
  }
  document.querySelector('#contact-dialog').showModal()
}
function openContactAnonymizationDialog(contactId) {
  if (!['owner', 'admin'].includes(state.role)) return message('Somente proprietários e administradores podem anonimizar contatos.')
  if (!state.contactPrivacySchemaReady) return message('Aplique a migration de estabilização e LGPD antes de anonimizar contatos.')
  const contact = state.contacts.find((item) => item.id === contactId)
  if (!contact || contact.anonymized_at) return
  const form = document.querySelector('#contact-anonymize-form')
  form.reset()
  form.elements.contact_id.value = contact.id
  document.querySelector('#contact-anonymize-notice').hidden = true
  document.querySelector('#contact-anonymize-dialog').showModal()
}
async function anonymizeContact(event) {
  event.preventDefault()
  if (!['owner', 'admin'].includes(state.role)) return setLeadNotice('contact-anonymize-notice', 'Somente proprietários e administradores podem anonimizar contatos.')
  const button = event.currentTarget.querySelector('[type="submit"]')
  button.disabled = true
  try {
    const { error } = await supabase.rpc('anonymize_contact', { p_contact_id: event.currentTarget.elements.contact_id.value })
    if (error) return setLeadNotice('contact-anonymize-notice', dbError(error))
    document.querySelector('#contact-anonymize-dialog').close()
    await refreshWorkspace()
    message('Dados pessoais anonimizados. O histórico financeiro foi preservado.', 'success')
  } catch (error) {
    setLeadNotice('contact-anonymize-notice', dbError(error))
  } finally {
    button.disabled = false
  }
}
function closeContactDialog() { document.querySelector('#contact-dialog')?.close() }
async function saveContact(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const email = String(form.get('email') || '').trim()
  const phone = String(form.get('phone') || '').trim()
  const consent = form.get('consent') === 'on'
  if ((email || phone) && !consent) return setContactMessage('Marque a autorização antes de salvar e-mail ou telefone.')
  const payload = {
    organization_id: state.orgId,
    display_name: String(form.get('display_name') || '').trim(),
    company_name: String(form.get('company_name') || '').trim() || null,
    contact_kind: String(form.get('company_name') || '').trim() ? 'company' : 'person',
    email: email || null,
    phone: phone || null,
    source: String(form.get('source') || '').trim() || null,
    notes: String(form.get('notes') || '').trim() || null,
    contact_consent_at: consent ? new Date().toISOString() : null,
  }
  const { organization_id: _organizationId, ...editableFields } = payload
  const creatingForQuickSale = state.pendingQuickSaleContact && !state.editingContactId
  const result = state.editingContactId
    ? await supabase.from('contacts').update(editableFields).eq('organization_id', state.orgId).eq('id', state.editingContactId)
    : await supabase.from('contacts').insert(payload).select('id').single()
  if (result.error) return setContactMessage(dbError(result.error))
  if (creatingForQuickSale) {
    state.quickSaleContactId = result.data.id
    state.pendingQuickSaleContact = false
  }
  closeContactDialog()
  await refreshWorkspace()
  if (creatingForQuickSale) openQuickSaleDialog(state.quickSaleContactId)
}
function setContactMessage(text) {
  const box = document.querySelector('#contact-notice')
  box.textContent = text; box.dataset.type = 'error'; box.hidden = false
}
function filterContacts(event) {
  const query = event.currentTarget.value.trim().toLowerCase()
  document.querySelectorAll('.contact-row').forEach((row) => { row.hidden = !row.dataset.search.includes(query) })
}
function filteredLeads() {
  const search = state.leadFilters.search.toLocaleLowerCase('pt-BR')
  return state.leads.filter((lead) => {
    const searchable = [lead.name, lead.company_name, lead.phone, lead.email, lead.city, lead.state].filter(Boolean).join(' ').toLocaleLowerCase('pt-BR')
    return (!search || searchable.includes(search))
      && (!state.leadFilters.segment || lead.segment === state.leadFilters.segment)
      && (!state.leadFilters.source || lead.source === state.leadFilters.source)
      && (!state.leadFilters.temperature || lead.temperature === state.leadFilters.temperature)
      && (!state.leadFilters.status || lead.status === state.leadFilters.status)
      && (state.leadQuickFilter !== 'stage' || !state.leadStageFilter || lead.status === state.leadStageFilter)
      && (state.leadQuickFilter !== 'hot' || lead.temperature === 'hot' || lead.status === 'qualified')
  })
}
function leadCard(lead, canCreate) {
  const terminal = ['forwarded', 'converted'].includes(lead.status)
  const statusLabel = leadStatuses.find(([key]) => key === lead.status)?.[1] || lead.status
  const progressStages = ['new', 'contacted', 'qualified', 'converted']
  const progress = lead.status === 'forwarded' ? 100 : lead.status === 'discarded' ? 0 : Math.round(Math.max(0, progressStages.indexOf(lead.status)) / (progressStages.length - 1) * 100)
  const sourceLabel = leadSources.find(([key]) => key === lead.source)?.[1] || lead.source
  const statusOptions = leadStatuses.filter(([key]) => !['forwarded', 'converted'].includes(key))
    .map(([key, label]) => `<option value="${key}" ${lead.status === key ? 'selected' : ''}>${label}</option>`).join('')
  const temperatureOptions = leadTemperatures
    .map(([key, label]) => `<option value="${key}" ${lead.temperature === key ? 'selected' : ''}>${label}</option>`).join('')
  return `<article class="lead-card" data-lead-temperature="${esc(lead.temperature)}" data-lead-status="${esc(lead.status)}">
    <div class="lead-card-main"><div class="lead-card-heading"><div><h3>${esc(lead.name)}</h3><span>${esc(lead.company_name || leadSegmentLabel(lead))}</span></div><span class="lead-temperature ${esc(lead.temperature)}">${leadTemperatures.find(([key]) => key === lead.temperature)?.[1] || 'Morno'}</span></div><span class="lead-status-chip status-${esc(lead.status)}">${esc(statusLabel)}</span><div class="lead-card-progress"><div><span>Jornada do lead</span><b>${progress}%</b></div><progress value="${progress}" max="100" aria-label="Progresso da jornada do lead: ${progress}%"></progress></div>
    <p class="lead-contact">${[lead.phone, lead.email].filter(Boolean).map(esc).join(' · ') || 'Sem telefone ou e-mail registrado'}</p>
    <p class="lead-location">${esc(lead.city)}, ${esc(lead.state)} · ${esc(leadSegmentLabel(lead))} · ${esc(sourceLabel)}</p>
    ${lead.notes ? `<p class="lead-notes">${esc(lead.notes)}</p>` : ''}
    <small>Responsável: ${esc(lead.assigned_to ? memberDisplayName(lead.assigned_to) : 'Sem responsável')} · Captado em ${date(lead.created_at)}</small></div>
    <div class="lead-card-controls">${terminal ? `<span class="result-badge ${lead.status === 'converted' ? 'won' : ''}">${esc(statusLabel)}</span>` : `<label>Status<select class="lead-status-select" data-id="${esc(lead.id)}" ${canCreate ? '' : 'disabled'}>${statusOptions}</select></label>`}
    <label>Temperatura<select class="lead-temperature-select" data-id="${esc(lead.id)}" ${canCreate ? '' : 'disabled'}>${temperatureOptions}</select></label></div>
    <div class="lead-card-actions"><button type="button" class="button outline lead-action" data-action="whatsapp" data-id="${esc(lead.id)}" ${lead.phone ? '' : 'disabled'}>WhatsApp / roteiros</button><button type="button" class="button outline lead-action" data-action="match" data-id="${esc(lead.id)}">Parceiros recomendados</button><button type="button" class="button outline lead-action" data-action="forward" data-id="${esc(lead.id)}" ${!canCreate || terminal || lead.status === 'discarded' || !state.partners.length ? 'disabled' : ''}>Encaminhar para parceiro</button><button type="button" class="button primary lead-action" data-action="convert" data-id="${esc(lead.id)}" ${!canCreate || terminal || lead.status === 'discarded' ? 'disabled' : ''}>Converter em Oportunidade</button><button type="button" class="button outline ai-generate" data-record-type="lead" data-id="${esc(lead.id)}">Gerar com IA</button></div>
  </article>`
}
function publicLeadCaptureLink(source) {
  if (!state.publicLeadSlugSchemaReady) return ''
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('captacao', state.publicLeadSlug)
  url.searchParams.set('origem', source)
  return url.href
}
function publicLeadLinkPanel() {
  if (!state.publicLeadSlugSchemaReady) {
    return `<section class="public-lead-links"><div><p class="eyebrow">LINK PÚBLICO</p><h3>Captação de leads</h3><p>Aplique a migration <code>20261218193000_public_lead_capture_bpo_tools.sql</code> para criar seu link individual e ativar o formulário público.</p></div></section>`
  }
  const instagramLink = publicLeadCaptureLink('instagram_traffic')
  const coworkingLink = publicLeadCaptureLink('coworking_visit')
  return `<section class="public-lead-links"><div class="public-lead-links-copy"><p class="eyebrow">LINK PÚBLICO</p><h3>Captação de Leads</h3><p>Compartilhe o formulário sem exigir login. A origem fica registrada automaticamente pelo link escolhido.</p><input id="public-lead-link-preview" type="url" readonly value="${esc(instagramLink)}" aria-label="Prévia do link público de captação"><div id="public-lead-link-notice" class="notice" hidden></div></div><div class="public-lead-link-actions"><button type="button" class="button outline copy-public-lead-link" data-source="instagram_traffic">Copiar link Instagram / WhatsApp</button><button type="button" class="button outline copy-public-lead-link" data-source="coworking_visit">Copiar link QR Code Cafeteria</button><a class="button quiet" href="${esc(instagramLink)}" target="_blank" rel="noopener noreferrer">Testar formulário</a><small>Use o segundo link para gerar ou atualizar o QR Code impresso na cafeteria.</small></div></section>`
}
async function copyPublicLeadLink(event) {
  const source = event.currentTarget.dataset.source
  const link = publicLeadCaptureLink(source)
  const preview = document.querySelector('#public-lead-link-preview')
  if (!link || !preview) return setLeadNotice('public-lead-link-notice', 'Aplique a migration do formulário público para gerar o link.')
  preview.value = link
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(link)
    } else {
      preview.focus()
      preview.select()
      if (!document.execCommand('copy')) throw new Error('A cópia automática não está disponível.')
    }
    setLeadNotice('public-lead-link-notice', 'Link copiado. A origem escolhida será registrada nos novos leads.', 'success')
  } catch {
    preview.focus()
    preview.select()
    setLeadNotice('public-lead-link-notice', 'Não foi possível copiar automaticamente. O link está selecionado para você copiar.', 'error')
  }
}
function dailyBpoChecklistContent() {
  const items = [
    ['lead_created', 'Novos leads cadastrados', dailyBpoGoals.lead_created],
    ['whatsapp_sent', 'Abordagens enviadas', dailyBpoGoals.whatsapp_sent],
    ['followup_completed', 'Follow-ups concluídos', dailyBpoGoals.followup_completed],
  ]
  const checklist = state.dailyLeadActivitySchemaReady
    ? items.map(([key, label, goal]) => {
      const count = state.dailyLeadActivity[key] || 0
      return `<article class="lead-daily-item"><div><b>${label}</b><span>${count} de ${goal} hoje</span></div><progress value="${Math.min(count, goal)}" max="${goal}" aria-label="${label}: ${count} de ${goal}"></progress><strong class="${count >= goal ? 'complete' : ''}">${count >= goal ? 'Concluída' : 'Em andamento'}</strong></article>`
    }).join('')
    : '<p class="data-access-note">Aplique a migration de captação pública para ativar a contagem diária de leads, abordagens e follow-ups.</p>'
  return `<section class="lead-daily-checklist"><div class="lead-daily-heading"><div><p class="eyebrow">ROTINA COMERCIAL</p><h3>Checklist Operacional Diário BPO</h3></div><span>${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date())}</span></div><div class="lead-daily-items">${checklist}</div><p class="lead-daily-note">Metas sugeridas: 10 leads, 15 abordagens e 5 follow-ups por dia. O envio no WhatsApp é confirmado manualmente após a conversa ser aberta.</p></section>`
}
function leadsPanelContent(canCreate) {
  const total = state.leads.length
  const hotOrQualified = state.leads.filter((lead) => lead.temperature === 'hot' || lead.status === 'qualified').length
  const converted = state.leads.filter((lead) => lead.status === 'converted').length
  const conversionRate = total ? `${(converted / total * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%` : '0%'
  const forwarded = state.leads.filter((lead) => lead.status === 'forwarded').length
  const list = state.leadsSchemaReady
    ? (filteredLeads().map((lead) => leadCard(lead, canCreate)).join('') || '<div class="tasks-empty">Nenhum lead corresponde aos filtros.</div>')
    : '<div class="reservation-setup"><b>Prospecção de leads aguardando ativação</b><p>Aplique a migration <code>20261218170300_lead_capture_prospecting.sql</code> no Supabase para habilitar o módulo.</p></div>'
  const count = (value) => state.leadsSchemaReady ? value : '—'
  return `<section class="leads-panel" id="leads">
    <div class="panel-heading"><div><h2>Prospecção de Leads</h2><p>Capte, organize e encaminhe oportunidades comerciais.</p></div><div class="lead-toolbar-actions"><button class="button outline" id="import-leads" ${!canCreate || !state.leadsSchemaReady ? 'disabled' : ''}>Importar lista / CSV</button><button class="button primary" id="new-lead" ${!canCreate || !state.leadsSchemaReady ? 'disabled' : ''}>＋ Novo lead</button></div></div>
    ${publicLeadLinkPanel()}${dailyBpoChecklistContent()}
    <div class="lead-metrics"><article><span>Total de Leads Captados</span><strong>${count(total)}</strong></article><article><span>Leads Quentes / Qualificados</span><strong>${count(hotOrQualified)}</strong></article><article><span>Taxa de Conversão em Oportunidade</span><strong>${count(conversionRate)}</strong></article><article><span>Encaminhados para Parceiros</span><strong>${count(forwarded)}</strong></article></div>
    ${state.leadsSchemaReady ? `<div class="lead-filters"><input id="lead-filter-search" type="search" value="${esc(state.leadFilters.search)}" placeholder="Buscar nome, empresa, telefone ou e-mail" aria-label="Buscar leads"><select id="lead-filter-segment"><option value="">Todos os segmentos</option>${segments.map(([key,label]) => `<option value="${key}" ${state.leadFilters.segment === key ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select><select id="lead-filter-source"><option value="">Todas as origens</option>${leadSources.map(([key,label]) => `<option value="${key}" ${state.leadFilters.source === key ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select><select id="lead-filter-temperature"><option value="">Todas as temperaturas</option>${leadTemperatures.map(([key,label]) => `<option value="${key}" ${state.leadFilters.temperature === key ? 'selected' : ''}>${label}</option>`).join('')}</select><select id="lead-filter-status"><option value="">Todos os status</option>${leadStatuses.map(([key,label]) => `<option value="${key}" ${state.leadFilters.status === key ? 'selected' : ''}>${label}</option>`).join('')}</select><span id="lead-filter-count">${filteredLeads().length} lead(s)</span></div><div class="leads-list" id="leads-list">${list}</div>` : `<div class="leads-list">${list}</div>`}
    <p class="lead-privacy-note">Registre somente dados comerciais necessários. A autorização de registro no CRM é solicitada e registrada no momento da conversão; o resumo enviado ao parceiro exige autorização separada.</p>
  </section>`
}
function aiAgentRoleLabel(roleType) {
  return ({
    receptionist: 'Recepcionista',
    commercial: 'Consultor Comercial',
    post_sale: 'Pós-venda / Retorno',
    custom: 'Personalizado',
  })[roleType] || 'Personalizado'
}
function aiAgentFactoryContent() {
  const canManage = state.aiAgentSchemaReady && ['owner', 'admin'].includes(state.role)
  const setupNote = !state.aiAgentSchemaReady
    ? 'Aplique a migration 20261224110000_ai_agent_factory_public_receptionist.sql para carregar e configurar agentes.'
    : !canManage
      ? 'Somente proprietários e administradores podem alterar agentes e definir o atendente público.'
      : 'As instruções do agente marcado como público ficam visíveis para o atendimento do link. Não inclua dados pessoais ou informações confidenciais.'
  const cards = state.aiAgentSchemaReady && state.organizationAgents.length
    ? state.organizationAgents.map((agent) => `<article class="ai-factory-card ${agent.active ? '' : 'inactive'}"><div class="ai-factory-card-heading"><div><span>${esc(aiAgentRoleLabel(agent.role_type))}${agent.active ? '' : ' · Inativo'}</span><h4>${esc(agent.name)}</h4></div>${agent.is_public_default ? '<b class="ai-factory-public-badge">ATENDENTE PÚBLICO OFICIAL</b>' : ''}</div><p><b>Tom:</b> ${esc(agent.tone || 'acolhedor e profissional')}</p><p class="ai-factory-knowledge">${esc(agent.knowledge_base || 'Sem instruções personalizadas.')}</p><div class="ai-factory-actions"><button type="button" class="button outline ai-agent-edit" data-id="${esc(agent.id)}" ${canManage ? '' : 'disabled'}>Editar agente</button><button type="button" class="button ${agent.is_public_default ? 'quiet' : 'outline'} ai-agent-default" data-id="${esc(agent.id)}" ${!canManage || !agent.active || agent.is_public_default ? 'disabled' : ''}>${agent.is_public_default ? 'Atendente público oficial' : 'Definir como atendente público'}</button></div></article>`).join('')
    : state.aiAgentSchemaReady
      ? '<div class="tasks-empty">Nenhum agente foi encontrado para esta organização.</div>'
      : '<div class="reservation-setup"><b>Fábrica de Agentes aguardando ativação</b><p>Aplique a migration informada acima para criar os três agentes nativos e habilitar o atendente público.</p></div>'
  const editingAgent = state.organizationAgents.find((agent) => agent.id === state.aiAgentEditingId)
  const editor = state.aiAgentEditorOpen && canManage
    ? `<form id="ai-agent-form" class="ai-agent-form"><div class="ai-agent-form-heading"><h4>${editingAgent ? 'Editar agente' : 'Criar agente personalizado'}</h4><button type="button" class="button quiet" id="ai-agent-cancel">Cancelar</button></div>${editingAgent ? `<input type="hidden" name="agent_id" value="${esc(editingAgent.id)}"><p class="ai-agent-role-label">Perfil: ${esc(aiAgentRoleLabel(editingAgent.role_type))}</p>` : '<input type="hidden" name="role_type" value="custom"><p class="ai-agent-role-label">Perfil: Personalizado</p>'}<label>Nome do agente<input name="name" required minlength="2" maxlength="100" value="${esc(editingAgent?.name || '')}" placeholder="Ex.: Clara · Recepção"></label><label>Tom de voz<input name="tone" required minlength="2" maxlength="120" value="${esc(editingAgent?.tone || 'acolhedor e profissional')}" placeholder="Ex.: acolhedor, direto e profissional"></label><label>Instruções e conhecimento específico<textarea name="knowledge_base" rows="5" maxlength="4000" placeholder="Descreva serviços confirmados, como acolher, perguntas de triagem e limites do agente.">${esc(editingAgent?.knowledge_base || '')}</textarea></label><label class="ai-agent-active-field"><input name="active" type="checkbox" ${editingAgent ? (editingAgent.active ? 'checked' : '') : 'checked'} ${editingAgent?.is_public_default ? 'disabled' : ''}>Agente ativo${editingAgent?.is_public_default ? ' · defina outro atendente antes de desativar este' : ''}</label><div class="ai-agent-form-actions"><button type="submit" class="button primary">${editingAgent ? 'Salvar alterações' : 'Criar agente'}</button></div></form>`
    : ''
  return `<section class="ai-agent-factory"><div class="ai-agent-factory-heading"><div><p class="eyebrow">FÁBRICA DE AGENTES</p><h3>Fábrica de Agentes da Empresa</h3><p>Personalize os perfis nativos e escolha qual agente atende visitantes no link público.</p></div><button type="button" class="button outline" id="ai-agent-create" ${canManage ? '' : 'disabled'}>＋ Criar Novo Agente Personalizado</button></div>${state.aiAgentNotice ? `<div class="notice" data-type="${state.aiAgentNoticeType || 'error'}">${esc(state.aiAgentNotice)}</div>` : ''}<p class="ai-agent-factory-note">${esc(setupNote)}</p><div class="ai-agent-factory-grid">${cards}</div>${editor}</section>`
}
function aiAssistantPanelContent() {
  const recordOptions = [
    ...state.opportunities.map((item) => ({
      value: `opportunity:${item.id}`,
      label: `Oportunidade · ${item.title}`,
    })),
    ...state.leads.map((item) => ({
      value: `lead:${item.id}`,
      label: `Lead · ${item.company_name || item.name}`,
    })),
    ...state.contacts.filter((item) => !item.anonymized_at).map((item) => ({
      value: `contact:${item.id}`,
      label: `Contato · ${item.company_name ? `${item.company_name} · ` : ''}${item.display_name}`,
    })),
  ]
  const selectedValue = aiAssistant.selectedRecord
    ? `${aiAssistant.selectedRecord.type}:${aiAssistant.selectedRecord.id}`
    : ''
  const options = recordOptions.map((item) => `<option value="${esc(item.value)}" ${item.value === selectedValue ? 'selected' : ''}>${esc(item.label)}</option>`).join('')
  const history = aiAssistant.history.length
    ? `<details class="assistant-history"><summary>Histórico nesta sessão · ${aiAssistant.history.length}</summary><ol>${aiAssistant.history.map((item, index) => ({ item, index })).reverse().map(({ item, index }) => `<li><button type="button" class="assistant-history-item" data-index="${index}"><b>${esc(item.actionLabel)}</b><span>${esc(item.segmentName)} · ${esc(item.time)}</span><small>Restaurar resposta</small></button></li>`).join('')}</ol></details>`
    : ''
  const canEditNotebook = state.aiNotebookSchemaReady && ['owner', 'admin'].includes(state.role)
  const notebookMessage = !state.aiNotebookSchemaReady
    ? 'Aplique a migration 20261221223000_institutional_portal_ai_notebook.sql para salvar o caderno.'
    : canEditNotebook ? 'Estas informações serão usadas como referência; confirme valores e condições antes de responder.' : 'Somente proprietários e administradores podem editar este caderno.'
  const agentOptions = aiAgents.map(([key, label, description]) => `<button type="button" class="assistant-agent ${aiAssistant.agent === key ? 'selected' : ''}" data-ai-agent="${key}" aria-pressed="${aiAssistant.agent === key}"><b>${esc(label)}</b><span>${esc(description)}</span></button>`).join('')
  const notebookInputs = aiNotebookFields.map(([key, label, placeholder]) => `<label>${esc(label)}<textarea name="${key}" rows="2" maxlength="500" placeholder="${esc(placeholder)}">${esc(state.aiNotebook[key] || '')}</textarea></label>`).join('')
  return `<section class="assistant-panel" id="assistant">
    <div class="panel-heading"><div><p class="eyebrow">CONSULTOR IA · POR SEGMENTO</p><h2>Consultor IA O Escritório</h2><p>Materiais comerciais e operacionais alinhados a ${esc(segmentLabel(state.orgs.find((item) => item.id === state.orgId)))}.</p></div><span class="assistant-mark" aria-hidden="true">✦</span></div>
    <div class="assistant-content">
      <section class="assistant-agents"><div><p class="eyebrow">AGENTES PRONTOS DE FÁBRICA</p><h3>Escolha o perfil para esta conversa</h3><p>Os três perfis são orientados pelo segmento da organização selecionada.</p></div><div class="assistant-agent-grid">${agentOptions}</div></section>
      ${aiAgentFactoryContent()}
      <section class="assistant-notebook"><div class="assistant-notebook-heading"><div><p class="eyebrow">PERSONALIZAÇÃO DA EMPRESA</p><h3>Caderno da Minha Empresa</h3><p>Preencha o básico uma vez para dar contexto às respostas do Consultor IA.</p></div></div><form id="assistant-notebook-form"><div class="assistant-notebook-grid">${notebookInputs}</div><div class="assistant-notebook-footer"><small>${esc(notebookMessage)} Não inclua dados pessoais, telefones particulares ou documentos.</small><button type="submit" class="button outline" ${canEditNotebook ? '' : 'disabled'}>Salvar caderno</button></div></form></section>
      <div class="assistant-context">
        <label>Usar registro do CRM (opcional)<select id="assistant-record-select"><option value="">Sem registro selecionado</option>${options}</select></label>
        <p id="assistant-selected-record" class="assistant-selected-record">${aiAssistant.selectedRecord ? `Selecionado: ${esc(aiAssistant.selectedRecord.label)}` : 'Os nomes e identificadores do registro selecionado permanecem neste navegador.'}</p>
        <label>Contexto comercial sem dados pessoais ou sigilosos<textarea id="assistant-context" rows="4" maxlength="1200" placeholder="Ex.: precisa organizar o fluxo de atendimento e reduzir atrasos nos retornos.">${esc(aiAssistant.context || '')}</textarea></label>
        <p class="assistant-privacy-note">Ao autorizar a IA generativa, serão enviados à Google o segmento, o contexto digitado, metadados comerciais mínimos e o Caderno da Minha Empresa (serviços/preços, horários/endereço, pagamentos/convênios e regras). Na ação de parceiros, também nomes e serviços já públicos no catálogo. Nomes/IDs de contatos e leads, telefones, e-mails, notas e valores do CRM não são enviados. Não inclua dados pessoais ou informações confidenciais no caderno.</p>
        <label class="assistant-consent"><input id="assistant-privacy-confirm" type="checkbox">Confirmo que o contexto não contém dados pessoais ou confidenciais e autorizo o envio à Google quando a IA generativa estiver configurada.</label>
      </div>
      <div class="assistant-actions"><h3>Ações rápidas</h3><div class="assistant-action-grid">${aiActions.map(([key, label]) => `<button type="button" class="button outline assistant-action" data-ai-action="${key}" ${aiAssistant.busy ? 'disabled' : ''}>${esc(label)}</button>`).join('')}</div></div>
      <form id="assistant-question-form" class="assistant-question-form"><label>Faça uma pergunta livre<textarea id="assistant-question" rows="3" maxlength="1200" placeholder="Ex.: Como estruturar um primeiro diagnóstico para este tipo de cliente?"></textarea></label><button class="button primary" type="submit" ${aiAssistant.busy ? 'disabled' : ''}>Perguntar ao Consultor IA</button></form>
      <div id="assistant-notice" class="notice" ${aiAssistant.notice ? '' : 'hidden'}>${esc(aiAssistant.notice || '')}</div>
      <label class="assistant-result-label" for="assistant-result">Resposta do consultor</label><textarea id="assistant-result" rows="14" readonly placeholder="Escolha uma ação rápida ou faça uma pergunta.">${esc(aiAssistant.result)}</textarea>
      <div class="assistant-result-meta" id="assistant-result-meta">${aiAssistant.mode === 'template' ? 'Resposta de contingência · IA generativa será ativada quando GEMINI_API_KEY estiver configurada na Vercel.' : aiAssistant.mode === 'gemini' ? 'Resposta gerada pelo Consultor IA.' : ''}</div>
      <div class="assistant-result-actions"><button type="button" class="button outline" id="assistant-copy" ${aiAssistant.result ? '' : 'disabled'}>Copiar texto</button><button type="button" class="button outline" id="assistant-whatsapp" ${aiAssistant.result && assistantContact()?.phone ? '' : 'disabled'}>Enviar no WhatsApp</button><button type="button" class="button quiet" id="assistant-save-notes" ${aiAssistant.result && aiAssistant.selectedRecord && ['owner','admin','member'].includes(state.role) ? '' : 'disabled'}>Salvar nas observações</button></div>
      ${history}
    </div>
  </section>`
}
function getAiRecord(type, id) {
  if (type === 'lead') {
    const item = state.leads.find((lead) => lead.id === id)
    return item ? { type, id, label: `${item.company_name || item.name} · ${leadSegmentLabel(item)}`, status: item.status, temperature: item.temperature, source: item.source, segment: item.segment } : null
  }
  if (type === 'opportunity') {
    const item = state.opportunities.find((opportunity) => opportunity.id === id)
    return item ? { type, id, label: `${item.title} · ${item.stage}`, stage: item.stage, status: item.status, source: item.source } : null
  }
  if (type === 'contact') {
    const item = state.contacts.find((contact) => contact.id === id && !contact.anonymized_at)
    return item ? { type, id, label: `${item.company_name ? `${item.company_name} · ` : ''}${item.display_name}` } : null
  }
  return null
}
function assistantContact() {
  const record = aiAssistant.selectedRecord
  if (!record) return null
  if (record.type === 'lead') return state.leads.find((item) => item.id === record.id) || null
  const contactId = record.type === 'contact'
    ? record.id
    : state.opportunities.find((item) => item.id === record.id)?.contact_id
  return contactId ? state.contacts.find((item) => item.id === contactId && !item.anonymized_at) || null : null
}
function setupAiAssistantInteractions() {
  const panel = document.querySelector('.assistant-panel')
  if (!panel) return
  panel.querySelector('#ai-agent-create')?.addEventListener('click', () => openAiAgentEditor())
  panel.querySelector('#ai-agent-cancel')?.addEventListener('click', () => closeAiAgentEditor())
  panel.querySelector('#ai-agent-form')?.addEventListener('submit', saveAiAgent)
  panel.querySelectorAll('.ai-agent-edit').forEach((button) => {
    button?.addEventListener('click', () => openAiAgentEditor(button.dataset.id))
  })
  panel.querySelectorAll('.ai-agent-default').forEach((button) => {
    button?.addEventListener('click', () => setPublicAiAgent(button.dataset.id, button))
  })
  panel.querySelector('#assistant-record-select')?.addEventListener('change', (event) => {
    const [type, id] = event.currentTarget.value.split(':')
    aiAssistant.selectedRecord = id ? getAiRecord(type, id) : null
    aiAssistant.notice = ''
    updateAiAssistantPanel()
  })
  panel.querySelectorAll('.assistant-action').forEach((button) => {
    button?.addEventListener('click', () => generateAi(button.dataset.aiAction))
  })
  panel.querySelectorAll('.assistant-agent').forEach((button) => {
    button?.addEventListener('click', () => {
      aiAssistant.agent = button.dataset.aiAgent
      updateAiAssistantPanel()
    })
  })
  panel.querySelector('#assistant-question-form')?.addEventListener('submit', (event) => {
    event.preventDefault()
    generateAi('custom')
  })
  panel.querySelector('#assistant-privacy-confirm')?.addEventListener('change', (event) => {
    if (!event.currentTarget.checked || !aiAssistant.pendingAction) return
    const action = aiAssistant.pendingAction
    aiAssistant.pendingAction = ''
    void generateAi(action)
  })
  panel.querySelector('#assistant-context')?.addEventListener('input', (event) => { aiAssistant.context = event.currentTarget.value })
  panel.querySelector('#assistant-copy')?.addEventListener('click', copyAiAssistantResult)
  panel.querySelector('#assistant-whatsapp')?.addEventListener('click', sendAiAssistantWhatsApp)
  panel.querySelector('#assistant-save-notes')?.addEventListener('click', saveAiAssistantNotes)
  panel.querySelector('#assistant-notebook-form')?.addEventListener('submit', saveAiCompanyNotebook)
  panel.querySelectorAll('.assistant-history-item').forEach((button) => {
    button?.addEventListener('click', () => restoreAiAssistantHistory(Number(button.dataset.index)))
  })
  document.querySelectorAll('.ai-generate').forEach((button) => {
    button?.addEventListener('click', () => openAiAssistant(button.dataset.recordType, button.dataset.id))
  })
  updateAiAssistantPanel()
}
function openAiAgentEditor(agentId = '') {
  if (!state.aiAgentSchemaReady || !['owner', 'admin'].includes(state.role)) return
  state.aiAgentEditingId = agentId
  state.aiAgentEditorOpen = true
  state.aiAgentNotice = ''
  state.aiAgentNoticeType = 'error'
  renderWorkspace()
}
function closeAiAgentEditor() {
  state.aiAgentEditingId = ''
  state.aiAgentEditorOpen = false
  renderWorkspace()
}
async function saveAiAgent(event) {
  event.preventDefault()
  if (!state.aiAgentSchemaReady || !['owner', 'admin'].includes(state.role)) {
    state.aiAgentNotice = 'Somente proprietários e administradores podem salvar agentes.'
    state.aiAgentNoticeType = 'error'
    renderWorkspace()
    return
  }
  const form = new FormData(event.currentTarget)
  const agentId = String(form.get('agent_id') || '')
  const existing = state.organizationAgents.find((agent) => agent.id === agentId)
  const name = String(form.get('name') || '').trim()
  const tone = String(form.get('tone') || '').trim()
  const knowledgeBase = String(form.get('knowledge_base') || '').trim()
  if (name.length < 2 || name.length > 100 || tone.length < 2 || tone.length > 120 || knowledgeBase.length > 4000) {
    state.aiAgentNotice = 'Confira o nome, o tom e o limite de caracteres das instruções.'
    state.aiAgentNoticeType = 'error'
    renderWorkspace()
    return
  }
  if (publicAiSensitivePattern.test(knowledgeBase)) {
    state.aiAgentNotice = 'Remova telefones, e-mails e documentos das instruções do agente.'
    state.aiAgentNoticeType = 'error'
    renderWorkspace()
    return
  }
  const active = existing?.is_public_default ? true : form.get('active') === 'on'
  const payload = {
    name,
    tone,
    knowledge_base: knowledgeBase,
    active,
  }
  const submitButton = event.currentTarget.querySelector('[type="submit"]')
  submitButton.disabled = true
  try {
    const result = existing
      ? await supabase.from('ai_agents').update(payload).eq('organization_id', state.orgId).eq('id', existing.id)
      : await supabase.from('ai_agents').insert({
        ...payload,
        organization_id: state.orgId,
        role_type: 'custom',
      })
    if (result.error) {
      state.aiAgentNotice = dbError(result.error)
      state.aiAgentNoticeType = 'error'
      renderWorkspace()
      return
    }
    await loadOrganizationAgents()
    state.aiAgentEditingId = ''
    state.aiAgentEditorOpen = false
    state.aiAgentNotice = 'Agente salvo.'
    state.aiAgentNoticeType = 'success'
    renderWorkspace()
  } catch (error) {
    state.aiAgentNotice = dbError(error)
    state.aiAgentNoticeType = 'error'
    renderWorkspace()
  } finally {
    submitButton.disabled = false
  }
}
async function setPublicAiAgent(agentId, button) {
  if (!state.aiAgentSchemaReady || !['owner', 'admin'].includes(state.role)) return
  button.disabled = true
  try {
    const { error } = await supabase.rpc('set_public_ai_agent', { p_agent_id: agentId })
    if (error) {
      state.aiAgentNotice = error.code === 'PGRST202'
        ? 'Aplique a migration da Fábrica de Agentes para definir o atendente público.'
        : dbError(error)
      state.aiAgentNoticeType = 'error'
      renderWorkspace()
      return
    }
    await loadOrganizationAgents()
    state.aiAgentNotice = 'Atendente público oficial atualizado.'
    state.aiAgentNoticeType = 'success'
    renderWorkspace()
  } catch (error) {
    state.aiAgentNotice = dbError(error)
    state.aiAgentNoticeType = 'error'
    renderWorkspace()
  } finally {
    button.disabled = false
  }
}
function updateAiAssistantPanel() {
  const panel = document.querySelector('.assistant-panel')
  if (!panel) return
  const selected = aiAssistant.selectedRecord
  panel.querySelector('#assistant-selected-record').textContent = selected
    ? `Selecionado: ${selected.label}. Apenas etapa/status e temperatura (quando aplicável) serão usados como metadados.`
    : 'Os nomes e identificadores do registro selecionado permanecem neste navegador.'
  panel.querySelector('#assistant-result').value = aiAssistant.result
  const notice = panel.querySelector('#assistant-notice')
  notice.textContent = aiAssistant.notice || ''
  notice.dataset.type = aiAssistant.noticeType || 'error'
  notice.hidden = !aiAssistant.notice
  panel.querySelector('#assistant-result-meta').textContent = aiAssistant.mode === 'template'
    ? 'Resposta de contingência · IA generativa será ativada quando GEMINI_API_KEY estiver configurada na Vercel.'
    : aiAssistant.mode === 'gemini' ? 'Resposta gerada pelo Consultor IA.' : ''
  const contact = assistantContact()
  panel.querySelector('#assistant-copy').disabled = aiAssistant.busy || !aiAssistant.result
  panel.querySelector('#assistant-whatsapp').disabled = aiAssistant.busy || !aiAssistant.result || !normalizeWhatsAppNumber(contact?.phone)
  panel.querySelector('#assistant-save-notes').disabled = aiAssistant.busy || !aiAssistant.result || !selected || !['owner','admin','member'].includes(state.role)
  panel.querySelector('#assistant-privacy-confirm').disabled = aiAssistant.busy
  panel.querySelector('#assistant-record-select').disabled = aiAssistant.busy
  panel.querySelector('#assistant-context').disabled = aiAssistant.busy
  panel.querySelector('#assistant-question').disabled = aiAssistant.busy
  panel.querySelectorAll('.assistant-agent').forEach((button) => {
    const selected = button.dataset.aiAgent === aiAssistant.agent
    button.disabled = aiAssistant.busy
    button.classList.toggle('selected', selected)
    button.setAttribute('aria-pressed', String(selected))
  })
  panel.querySelectorAll('.assistant-action, #assistant-question-form button').forEach((button) => { button.disabled = aiAssistant.busy })
  document.querySelectorAll('.ai-generate').forEach((button) => { button.disabled = aiAssistant.busy })
}
function openAiAssistant(type, id) {
  if (aiAssistant.busy) return
  aiAssistant.selectedRecord = getAiRecord(type, id)
  aiAssistant.result = ''
  aiAssistant.mode = ''
  aiAssistant.notice = ''
  const select = document.querySelector('#assistant-record-select')
  if (select && aiAssistant.selectedRecord) select.value = `${type}:${id}`
  updateAiAssistantPanel()
  applyWorkspaceView('assistant', { pushHistory: true })
  void generateAi('proposal')
}
function resetAiAssistant() {
  aiRequestCounter += 1
  aiAssistant = { selectedRecord: null, agent: 'commercial', result: '', mode: '', history: [], busy: false, context: '', notice: '' }
}
function restoreAiAssistantHistory(index) {
  const item = aiAssistant.history[index]
  if (!item) return
  const selected = item.record ? getAiRecord(item.record.type, item.record.id) : null
  if (item.record && !selected) {
    aiAssistant.notice = 'O registro associado a esta resposta não está mais disponível nesta organização.'
    aiAssistant.noticeType = 'error'
    updateAiAssistantPanel()
    return
  }
  aiAssistant.selectedRecord = selected
  const select = document.querySelector('#assistant-record-select')
  if (select) select.value = selected ? `${selected.type}:${selected.id}` : ''
  aiAssistant.result = item.text
  aiAssistant.mode = item.mode
  aiAssistant.notice = 'Resposta restaurada do histórico temporário desta sessão.'
  aiAssistant.noticeType = 'info'
  updateAiAssistantPanel()
}
function refreshAiSelectedRecord() {
  if (!aiAssistant.selectedRecord) return
  const updated = getAiRecord(aiAssistant.selectedRecord.type, aiAssistant.selectedRecord.id)
  if (!updated || updated.label !== aiAssistant.selectedRecord.label) {
    resetAiAssistant()
    return
  }
  aiAssistant.selectedRecord = updated
}
async function generateAi(action) {
  if (aiAssistant.busy) return
  const question = document.querySelector('#assistant-question').value.trim()
  if (action === 'custom' && question.length < 5) {
    aiAssistant.notice = 'Escreva uma pergunta com pelo menos 5 caracteres.'
    aiAssistant.noticeType = 'error'
    updateAiAssistantPanel()
    return
  }
  const orgId = state.orgId
  const requestId = ++aiRequestCounter
  const record = aiAssistant.selectedRecord
  const segment = state.orgs.find((item) => item.id === orgId)
  aiAssistant.busy = true
  aiAssistant.notice = ''
  aiAssistant.noticeType = ''
  updateAiAssistantPanel()
  const payload = {
    organizationId: orgId,
    action,
    agent: aiAssistant.agent,
    question,
    context: aiAssistant.context,
    consent: document.querySelector('#assistant-privacy-confirm').checked,
    record: record ? {
      type: record.type,
      stage: record.stage,
      status: record.status,
      temperature: record.temperature,
      source: record.source,
      segment: record.segment,
    } : {},
  }
  try {
    let response
    try {
      response = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${state.session.access_token}`,
        },
        body: JSON.stringify(payload),
      })
    } catch {
      response = null
    }
    if (requestId !== aiRequestCounter || orgId !== state.orgId) return
    let result
    const localDevServer = ['localhost', '127.0.0.1'].includes(location.hostname)
    const missingServerlessRoute = response?.status === 404
    const localRouteUnavailable = localDevServer && response?.ok && !response.headers.get('content-type')?.includes('application/json')
    if (!response || missingServerlessRoute || localRouteUnavailable) {
      result = {
        mode: 'template',
        text: createLocalAiFallback({
          action,
          agent: aiAssistant.agent,
          segmentName: segmentLabel(segment),
          context: action === 'custom' ? question : aiAssistant.context,
          record: payload.record,
          companyNotebook: state.aiNotebook,
        }),
        message: localDevServer
          ? 'Modo de contingência local: a rota serverless não está disponível no Vite. Publique na Vercel e configure GEMINI_API_KEY para ativar a IA generativa.'
          : 'Modo de contingência: a rota serverless ainda não está publicada. Configure-a na Vercel e adicione GEMINI_API_KEY para ativar a IA generativa.',
      }
    } else if (!response.headers.get('content-type')?.includes('application/json')) {
      aiAssistant.notice = `A função do Consultor IA respondeu em formato inesperado (HTTP ${response.status}). Revise a implantação da Vercel.`
      return
    } else {
      const data = await response.json()
      if (!response.ok) {
        if (response.status === 428) aiAssistant.pendingAction = action
        aiAssistant.notice = data.error || 'Não foi possível gerar a resposta.'
        aiAssistant.noticeType = 'error'
        return
      }
      result = data
    }
    aiAssistant.pendingAction = ''
    const formattedText = personalizeAiResponse(result.text, record)
    aiAssistant.result = formattedText
    aiAssistant.mode = result.mode
    aiAssistant.notice = result.message || ''
    aiAssistant.noticeType = result.mode === 'template' ? 'info' : ''
    aiAssistant.history.push({
      actionLabel: aiActions.find(([key]) => key === action)?.[1] || 'Pergunta livre',
      segmentName: segmentLabel(segment),
      time: new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date()),
      text: formattedText,
      mode: result.mode,
      record: record ? { type: record.type, id: record.id } : null,
    })
    aiAssistant.history = aiAssistant.history.slice(-10)
  } catch (error) {
    aiAssistant.notice = `Erro ao preparar a resposta: ${error.message || 'tente novamente.'}`
    aiAssistant.noticeType = 'error'
  } finally {
    if (requestId === aiRequestCounter && orgId === state.orgId) {
      aiAssistant.busy = false
      updateAiAssistantPanel()
    }
  }
}
async function copyAiAssistantResult() {
  if (!aiAssistant.result) return
  try {
    await navigator.clipboard.writeText(aiAssistant.result)
    aiAssistant.notice = 'Texto copiado.'
    aiAssistant.noticeType = 'success'
  } catch {
    aiAssistant.notice = 'Não foi possível copiar automaticamente. Selecione o texto da resposta e copie manualmente.'
    aiAssistant.noticeType = 'error'
  }
  updateAiAssistantPanel()
}
async function saveAiCompanyNotebook(event) {
  event.preventDefault()
  if (!state.aiNotebookSchemaReady) {
    aiAssistant.notice = 'A migration do Caderno da Minha Empresa ainda não foi aplicada no Supabase.'
    aiAssistant.noticeType = 'error'
    updateAiAssistantPanel()
    return
  }
  if (!['owner', 'admin'].includes(state.role)) {
    aiAssistant.notice = 'Somente proprietários e administradores podem salvar o caderno da empresa.'
    aiAssistant.noticeType = 'error'
    updateAiAssistantPanel()
    return
  }
  const form = new FormData(event.currentTarget)
  const notebook = normalizeAiNotebook(Object.fromEntries(aiNotebookFields.map(([key]) => [key, String(form.get(key) || '').trim()])))
  const button = event.currentTarget.querySelector('[type="submit"]')
  button.disabled = true
  const { error } = await supabase.from('organizations')
    .update({ ai_company_notebook: notebook })
    .eq('id', state.orgId)
  button.disabled = false
  if (error) {
    aiAssistant.notice = dbError(error)
    aiAssistant.noticeType = 'error'
    updateAiAssistantPanel()
    return
  }
  state.aiNotebook = notebook
  await refreshWorkspace()
  message('Caderno da Minha Empresa salvo.', 'success')
}
function sendAiAssistantWhatsApp() {
  const contact = assistantContact()
  const phone = normalizeWhatsAppNumber(contact?.phone)
  if (!phone || !aiAssistant.result) {
    aiAssistant.notice = 'Selecione um lead, contato ou oportunidade vinculada a um telefone válido.'
    updateAiAssistantPanel()
    return
  }
  const url = `https://wa.me/${phone}?text=${encodeURIComponent(aiAssistant.result)}`
  window.open(url, '_blank', 'noopener,noreferrer')
}
async function saveAiAssistantNotes() {
  if (!aiAssistant.result || !aiAssistant.selectedRecord || !['owner','admin','member'].includes(state.role)) {
    aiAssistant.notice = 'Selecione um registro CRM e tenha permissão de edição para salvar as observações.'
    updateAiAssistantPanel()
    return
  }
  const record = aiAssistant.selectedRecord
  const entry = `Consultor IA · ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date())}\n${aiAssistant.result}`
  let result
  if (record.type === 'lead') {
    const lead = state.leads.find((item) => item.id === record.id)
    if (!lead) return message('O lead selecionado não está mais disponível nesta organização.')
    result = await supabase.from('leads').update({
      notes: [lead.notes, entry].filter(Boolean).join('\n\n'),
    }).eq('organization_id', state.orgId).eq('id', lead.id).select('id').maybeSingle()
  } else if (record.type === 'contact') {
    const contact = state.contacts.find((item) => item.id === record.id && !item.anonymized_at)
    if (!contact) return message('O contato selecionado não está mais disponível ou foi anonimizado.')
    result = await supabase.from('contacts').update({
      notes: [contact.notes, entry].filter(Boolean).join('\n\n'),
    }).eq('organization_id', state.orgId).eq('id', contact.id).select('id').maybeSingle()
  } else {
    const opportunity = state.opportunities.find((item) => item.id === record.id)
    if (!opportunity) return message('A oportunidade selecionada não está mais disponível nesta organização.')
    const details = { ...(opportunity.details || {}) }
    details.ai_observations = [details.ai_observations, entry].filter(Boolean).join('\n\n')
    if (new TextEncoder().encode(JSON.stringify(details)).length > 16000) {
      aiAssistant.notice = 'As observações desta oportunidade estão próximas do limite. Revise ou reduza os dados registrados antes de salvar.'
      updateAiAssistantPanel()
      return
    }
    result = await supabase.from('opportunities').update({ details })
      .eq('organization_id', state.orgId).eq('id', opportunity.id).select('id').maybeSingle()
  }
  if (result.error) {
    aiAssistant.notice = `Não foi possível salvar nas observações: ${dbError(result.error)}`
    updateAiAssistantPanel()
    return
  }
  if (!result.data) {
    aiAssistant.notice = 'Nenhuma observação foi salva. Confirme se o registro ainda pertence à organização ativa.'
    updateAiAssistantPanel()
    return
  }
  aiAssistant.notice = 'Resposta salva nas observações do registro selecionado.'
  aiAssistant.noticeType = 'success'
  await refreshWorkspace()
  updateAiAssistantPanel()
}
function dataManagementPanel() {
  const canManage = ['owner', 'admin'].includes(state.role)
  const exportDisabled = !canManage || !state.leadsSchemaReady
  return `<section class="data-panel" id="data">
    <div class="panel-heading"><div><h2>Dados, LGPD e Backup</h2><p>Exporte uma cópia manual dos dados da organização ativa.</p></div></div>
    <div class="data-panel-content">
      <p>Os arquivos são montados e baixados neste navegador. Para as planilhas, o navegador pode pedir autorização para baixar os três arquivos. Esta rotina não é um backup automático nem substitui uma cópia externa segura; não inclui arquivos do Supabase Storage.</p>
      <div class="data-export-actions"><button type="button" class="button primary" id="export-backup-json" ${exportDisabled ? 'disabled' : ''}>Exportar Backup Completo (JSON)</button><button type="button" class="button outline" id="export-backup-csv" ${exportDisabled ? 'disabled' : ''}>Exportar Planilhas (CSV)</button></div>
      ${!canManage ? '<p class="data-access-note">A exportação e a anonimização estão disponíveis somente para proprietários e administradores.</p>' : ''}
      ${!state.leadsSchemaReady ? '<p class="data-access-note">Aplique a migration de captação de leads para habilitar o backup completo e incluir os leads nas planilhas.</p>' : ''}
      ${!state.contactPrivacySchemaReady ? '<p class="data-access-note">A função de anonimização será ativada após aplicar a migration de estabilização e LGPD.</p>' : ''}
      <p class="data-privacy-note">A anonimização remove dados pessoais do contato e dos registros comerciais vinculados, mantendo os identificadores e valores necessários ao histórico financeiro e estatístico. A ação é registrada no log e não pode ser desfeita.</p>
    </div>
  </section>`
}
function dataPrivacyDialogsContent() {
  return `<dialog id="contact-anonymize-dialog"><form id="contact-anonymize-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">LGPD · ANONIMIZAÇÃO</p><h2>Anonimizar dados deste contato?</h2></div><button type="button" class="icon-button" data-close-dialog="contact-anonymize-dialog" aria-label="Fechar">×</button></div><div id="contact-anonymize-notice" class="notice" hidden></div><input name="contact_id" type="hidden"><p>O nome, a empresa, o e-mail, o telefone e as observações — além de dados pessoais em leads, tarefas e oportunidades vinculados — serão removidos ou substituídos. Valores, datas e vínculos financeiros serão preservados. Esta ação não pode ser desfeita.</p><div class="dialog-actions"><button type="button" class="button quiet" data-close-dialog="contact-anonymize-dialog">Cancelar</button><button class="button primary" type="submit">Confirmar anonimização</button></div></form></dialog>`
}
function setupDataInteractions() {
  document.querySelectorAll('[data-close-dialog="contact-anonymize-dialog"]').forEach((button) => {
    button?.addEventListener('click', () => document.querySelector('#contact-anonymize-dialog')?.close())
  })
  document.querySelector('#export-backup-json')?.addEventListener('click', exportOrganizationBackup)
  document.querySelector('#export-backup-csv')?.addEventListener('click', exportOrganizationCsv)
  document.querySelector('#contact-anonymize-form')?.addEventListener('submit', anonymizeContact)
  document.querySelector('#contacts-list')?.addEventListener('click', (event) => {
    const button = event.target.closest?.('.anonymize-contact')
    if (button && !button.disabled) openContactAnonymizationDialog(button.dataset.id)
  })
}
async function fetchAllRows(queryFactory) {
  const rows = []
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await queryFactory().range(offset, offset + 999)
    if (error) throw error
    rows.push(...(data || []))
    if ((data || []).length < 1000) return rows
  }
}
async function fetchOrganizationBackupData(organizationId, full = false) {
  const rowsFor = (table, orderColumn = 'created_at') => fetchAllRows(() => supabase.from(table)
    .select('*').eq('organization_id', organizationId).order(orderColumn, { ascending: true }).order('id', { ascending: true }))
  const coreQueries = [
    rowsFor('contacts'),
    rowsFor('leads'),
    rowsFor('opportunities'),
    rowsFor('receivables'),
    rowsFor('payables'),
  ]
  if (full) coreQueries.push(rowsFor('tasks'))
  const [contacts, leads, opportunities, receivables, payables, ...taskRows] = await Promise.all(coreQueries)
  const tasks = taskRows[0] || []
  if (!full) return { contacts, leads, opportunities, receivables, payables }

  const resources = await rowsFor('bookable_resources')
  const resourceIds = resources.map((resource) => resource.id)
  const [requestedReservations, hostedReservations] = await Promise.all([
    fetchAllRows(() => supabase.from('space_reservations').select('*')
      .eq('requesting_organization_id', organizationId).order('starts_at', { ascending: true }).order('id', { ascending: true })),
    resourceIds.length
      ? fetchAllRows(() => supabase.from('space_reservations').select('*')
        .in('resource_id', resourceIds).order('starts_at', { ascending: true }).order('id', { ascending: true }))
      : Promise.resolve([]),
  ])
  const reservationsById = new Map([...requestedReservations, ...hostedReservations].map((reservation) => [reservation.id, reservation]))
  const organization = state.orgs.find((item) => item.id === organizationId)
  return {
    format_version: 1,
    exported_at: new Date().toISOString(),
    organization: organization ? {
      id: organization.id,
      display_name: organization.display_name,
      segment: organization.segment,
      custom_segment: organization.custom_segment || null,
    } : { id: organizationId },
    data: {
      contacts, leads, opportunities, tasks, receivables, payables, bookable_resources: resources,
      space_reservations: [...reservationsById.values()],
    },
  }
}
function downloadFile(filename, content, mimeType) {
  const url = URL.createObjectURL(new Blob([content], { type: mimeType }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function exportFilenamePart(value) {
  return String(value || 'organizacao').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'organizacao'
}
function csvCell(value) {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}
function makeCsv(headers, rows) {
  return `\uFEFF${[headers, ...rows].map((row) => row.map(csvCell).join(';')).join('\r\n')}\r\n`
}
function statusLabel(options, value) {
  return options.find(([key]) => key === value)?.[1] || value || ''
}
async function exportOrganizationBackup(event) {
  if (!['owner', 'admin'].includes(state.role)) return message('Somente proprietários e administradores podem exportar os dados.')
  if (!state.leadsSchemaReady) return message('Aplique a migration de leads antes de exportar o backup completo.')
  const button = event.currentTarget
  const organizationId = state.orgId
  const orgName = state.orgs.find((item) => item.id === organizationId)?.display_name
  button.disabled = true
  try {
    const backup = await fetchOrganizationBackupData(organizationId, true)
    downloadFile(`backup-completo-${exportFilenamePart(orgName)}.json`, JSON.stringify(backup, null, 2), 'application/json;charset=utf-8')
    message('Backup JSON da organização baixado.', 'success')
  } catch (error) {
    message(dbError(error))
  } finally {
    button.disabled = false
  }
}
async function exportOrganizationCsv(event) {
  if (!['owner', 'admin'].includes(state.role)) return message('Somente proprietários e administradores podem exportar os dados.')
  if (!state.leadsSchemaReady) return message('Aplique a migration de leads antes de exportar as planilhas completas.')
  const button = event.currentTarget
  const organizationId = state.orgId
  const orgName = state.orgs.find((item) => item.id === organizationId)?.display_name
  button.disabled = true
  try {
    const { contacts, leads, opportunities, receivables, payables } = await fetchOrganizationBackupData(organizationId)
    const contactsCsv = makeCsv(
      ['ID', 'Nome', 'Empresa', 'Tipo', 'E-mail', 'Telefone', 'Origem', 'Consentimento LGPD', 'Data do consentimento', 'Data da anonimização', 'Criado em'],
      contacts.map((contact) => [
        contact.id, contact.display_name, contact.company_name, contact.contact_kind, contact.email, contact.phone,
        contact.source, contact.contact_consent_at ? 'Confirmado' : 'Não registrado', contact.contact_consent_at,
        contact.anonymized_at, contact.created_at,
      ]),
    )
    const leadsCsv = makeCsv(
      ['ID', 'Nome', 'Empresa', 'Telefone', 'E-mail', 'Cidade', 'UF', 'Segmento', 'Origem', 'Temperatura', 'Status', 'Observações', 'Criado em'],
      leads.map((lead) => [
        lead.id, lead.name, lead.company_name, lead.phone, lead.email, lead.city, lead.state,
        leadSegmentLabel(lead), statusLabel(leadSources, lead.source), statusLabel(leadTemperatures, lead.temperature),
        statusLabel(leadStatuses, lead.status), lead.notes, lead.created_at,
      ]),
    )
    const contactsById = new Map(contacts.map((contact) => [contact.id, contact]))
    const opportunitiesById = new Map(opportunities.map((opportunity) => [opportunity.id, opportunity]))
    const financeRows = [
      ...receivables.map((item) => {
        const contact = contactsById.get(item.contact_id)
        const opportunity = opportunitiesById.get(item.opportunity_id)
        return ['A receber', item.id, item.description, contact?.display_name || '', opportunity?.title || '', item.amount, item.due_date, statusLabel([['open','Em aberto'],['paid','Recebida'],['cancelled','Cancelada']], item.status), item.paid_at, item.created_at]
      }),
      ...payables.map((item) => [
        'A pagar', item.id, item.description, item.supplier_name, '', item.amount, item.due_date,
        statusLabel([['open','Em aberto'],['paid','Paga'],['cancelled','Cancelada']], item.status), item.paid_at, item.created_at,
      ]),
    ]
    const financeCsv = makeCsv(
      ['Tipo', 'ID', 'Descrição', 'Contato ou fornecedor', 'Oportunidade', 'Valor', 'Vencimento', 'Status', 'Data da baixa', 'Criado em'],
      financeRows,
    )
    const filenamePart = exportFilenamePart(orgName)
    downloadFile(`contatos-${filenamePart}.csv`, contactsCsv, 'text/csv;charset=utf-8')
    downloadFile(`leads-${filenamePart}.csv`, leadsCsv, 'text/csv;charset=utf-8')
    downloadFile(`financeiro-${filenamePart}.csv`, financeCsv, 'text/csv;charset=utf-8')
    message('Planilhas de contatos, leads e financeiro baixadas.', 'success')
  } catch (error) {
    message(dbError(error))
  } finally {
    button.disabled = false
  }
}
function leadDialogsContent() {
  const memberOptions = state.members.map((member) => `<option value="${member.user_id}">${esc(memberDisplayName(member.user_id))} · ${esc(memberRoleLabel(member.role))}</option>`).join('')
  return `<dialog id="lead-dialog"><form id="lead-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">CAPTAÇÃO · NOVO LEAD</p><h2>Registrar lead</h2></div><button type="button" class="icon-button" data-close-dialog="lead-dialog" aria-label="Fechar">×</button></div><div id="lead-notice" class="notice" hidden></div><div class="form-row"><label>Nome da pessoa ou empresa<input name="name" maxlength="160" placeholder="Nome do contato ou empresa"></label><label>Empresa (opcional)<input name="company_name" maxlength="160" placeholder="Empresa ou nome comercial"></label></div><div class="form-row"><label>Telefone / WhatsApp<input name="phone" type="tel" maxlength="40" placeholder="(87) 99999-9999"></label><label>E-mail<input name="email" type="email" maxlength="254" placeholder="contato@empresa.com"></label></div><div class="form-row"><label>Cidade<input name="city" required maxlength="100" value="Garanhuns"></label><label>UF<input name="state" required minlength="2" maxlength="2" value="PE"></label></div><div class="form-row"><label>Segmento<select name="segment" id="lead-segment">${segments.map(([key,label]) => `<option value="${key}">${esc(label)}</option>`).join('')}</select></label><label>Origem<select name="source">${leadSources.map(([key,label]) => `<option value="${key}">${esc(label)}</option>`).join('')}</select></label></div><label id="lead-custom-segment-field" hidden>Nome do segmento personalizado<input name="custom_segment" maxlength="80" placeholder="Descreva o segmento"></label><div class="form-row"><label>Temperatura<select name="temperature">${leadTemperatures.map(([key,label]) => `<option value="${key}" ${key === 'warm' ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label>Status de abordagem<select name="status">${leadStatuses.filter(([key]) => !['forwarded','converted'].includes(key)).map(([key,label]) => `<option value="${key}">${label}</option>`).join('')}</select></label></div><label>Responsável<select name="assigned_to"><option value="">Sem responsável</option>${memberOptions}</select></label><label>Observações<textarea name="notes" rows="3" maxlength="2000" placeholder="Informações comerciais necessárias, sem dados sensíveis"></textarea></label><p class="tiny muted">O registro de lead não marca consentimento automaticamente. Confirme a autorização antes de converter os dados em contato do CRM.</p><div class="dialog-actions"><button type="button" class="button quiet" data-close-dialog="lead-dialog">Cancelar</button><button class="button primary" type="submit">Salvar lead</button></div></form></dialog>
  <dialog id="lead-import-dialog"><form id="lead-import-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">CAPTAÇÃO · IMPORTAÇÃO EM LOTE</p><h2>Importar leads</h2></div><button type="button" class="icon-button" data-close-dialog="lead-import-dialog" aria-label="Fechar">×</button></div><div id="lead-import-notice" class="notice" hidden></div><label>Cole uma lista ou CSV<textarea name="rows" required rows="9" placeholder="Uma pessoa ou empresa por linha; ou CSV com cabeçalho: nome,empresa,telefone,email,cidade,uf,segmento,segmento_personalizado,origem,temperatura,observacoes"></textarea></label><p id="lead-import-preview" class="tiny muted">Lista simples: um nome por linha. Importação limitada a 200 leads por vez.</p><div class="dialog-actions"><button type="button" class="button quiet" data-close-dialog="lead-import-dialog">Cancelar</button><button class="button primary" type="submit">Importar leads</button></div></form></dialog>
  <dialog id="lead-convert-dialog"><form id="lead-convert-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">CRM · CONVERSÃO DE LEAD</p><h2>Converter em oportunidade</h2></div><button type="button" class="icon-button" data-close-dialog="lead-convert-dialog" aria-label="Fechar">×</button></div><div id="lead-convert-notice" class="notice" hidden></div><input name="lead_id" type="hidden"><label>Título da oportunidade<input name="opportunity_title" required minlength="2" maxlength="180"></label><label class="consent-field"><input name="contact_consent_confirmed" type="checkbox" required>Confirmo que a pessoa autorizou o registro dos dados como contato e o acompanhamento comercial no CRM.</label><p class="tiny muted">A confirmação grava a data do consentimento no contato. Sem autorização confirmada, os dados não serão convertidos.</p><div class="dialog-actions"><button type="button" class="button quiet" data-close-dialog="lead-convert-dialog">Cancelar</button><button class="button primary" type="submit">Criar contato e oportunidade</button></div></form></dialog>
  <dialog id="lead-whatsapp-dialog"><form id="lead-whatsapp-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">ABORDAGEM · WHATSAPP</p><h2>Roteiro de atendimento</h2></div><button type="button" class="icon-button" data-close-dialog="lead-whatsapp-dialog" aria-label="Fechar">×</button></div><div id="lead-whatsapp-notice" class="notice" hidden></div><input name="lead_id" type="hidden"><input name="phone" type="hidden"><label>Escolha um roteiro<select name="script" id="lead-whatsapp-script">${leadMessageScripts.map(([key, label]) => `<option value="${key}">${esc(label)}</option>`).join('')}</select></label><label>Mensagem editável<textarea name="message" rows="6" maxlength="1000" required></textarea></label><p class="tiny muted">O link abre o WhatsApp, mas não envia a mensagem. Depois de enviar, volte aqui e confirme para atualizar o checklist diário.</p><div class="dialog-actions whatsapp-dialog-actions"><button type="button" class="button quiet" data-close-dialog="lead-whatsapp-dialog">Fechar</button><a id="lead-whatsapp-open" class="button primary" href="#" target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a><button type="button" class="button outline" name="mark_sent" disabled>Marcar como enviada</button></div></form></dialog>`
}
function leadMatchingDialogContent() {
  return `<dialog id="lead-match-dialog"><div class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">REDE · MATCHING INTELIGENTE</p><h2 id="lead-match-title">Parceiros recomendados</h2><p id="lead-match-intro" class="muted"></p></div><button type="button" class="icon-button" data-close-dialog="lead-match-dialog" aria-label="Fechar">×</button></div><div id="lead-match-results"></div><div class="dialog-actions"><button type="button" class="button quiet" data-close-dialog="lead-match-dialog">Fechar</button></div></div></dialog>`
}

function canManageLeads() {
  return ['owner', 'admin', 'member'].includes(state.role)
}
function setLeadNotice(id, text, type = 'error') {
  const box = document.querySelector(`#${id}`)
  if (!box) return
  box.textContent = text
  box.dataset.type = type
  box.hidden = !text
}
function openLeadDialog() {
  if (!canManageLeads()) return message('Sua conta não tem permissão para cadastrar leads.')
  const form = document.querySelector('#lead-form')
  form.reset()
  form.elements.city.value = 'Garanhuns'
  form.elements.state.value = 'PE'
  form.elements.assigned_to.value = state.session.user.id
  document.querySelector('#lead-notice').hidden = true
  updateLeadCustomSegmentField()
  document.querySelector('#lead-dialog').showModal()
}
function updateLeadCustomSegmentField() {
  const field = document.querySelector('#lead-custom-segment-field')
  const input = field.querySelector('[name="custom_segment"]')
  const isCustom = document.querySelector('#lead-segment').value === 'other'
  field.hidden = !isCustom
  input.required = isCustom
}
async function saveLead(event) {
  event.preventDefault()
  if (!canManageLeads()) return setLeadNotice('lead-notice', 'Sua conta não tem permissão para cadastrar leads.')
  const form = new FormData(event.currentTarget)
  const segment = String(form.get('segment') || 'services')
  const customSegment = String(form.get('custom_segment') || '').trim()
  const companyName = String(form.get('company_name') || '').trim()
  const name = String(form.get('name') || '').trim() || companyName
  const stateCode = String(form.get('state') || '').trim().toUpperCase()
  if (!name) return setLeadNotice('lead-notice', 'Informe o nome da pessoa ou da empresa.')
  if (name.length > 160 || companyName.length > 160) return setLeadNotice('lead-notice', 'Nome e empresa devem ter até 160 caracteres.')
  if (!segments.some(([key]) => key === segment)) return setLeadNotice('lead-notice', 'Selecione um segmento válido.')
  if (segment === 'other' && (customSegment.length < 2 || customSegment.length > 80)) return setLeadNotice('lead-notice', 'Informe o nome do segmento personalizado (2 a 80 caracteres).')
  if (!/^[A-Z]{2}$/.test(stateCode)) return setLeadNotice('lead-notice', 'Informe uma UF válida com duas letras.')
  const payload = {
    organization_id: state.orgId,
    name,
    company_name: companyName || null,
    phone: String(form.get('phone') || '').trim() || null,
    email: String(form.get('email') || '').trim().toLowerCase() || null,
    city: String(form.get('city') || '').trim(),
    state: stateCode,
    segment,
    custom_segment: segment === 'other' ? customSegment : null,
    source: String(form.get('source') || ''),
    temperature: String(form.get('temperature') || 'warm'),
    status: String(form.get('status') || 'new'),
    assigned_to: String(form.get('assigned_to') || '') || null,
    notes: String(form.get('notes') || '').trim() || null,
    created_by: state.session.user.id,
  }
  const button = event.currentTarget.querySelector('[type="submit"]')
  button.disabled = true
  const { error } = await supabase.from('leads').insert(payload)
  button.disabled = false
  if (error) return setLeadNotice('lead-notice', dbError(error))
  document.querySelector('#lead-dialog').close()
  await refreshWorkspace()
  message('Lead registrado.', 'success')
}
function openLeadImportDialog() {
  if (!canManageLeads()) return message('Sua conta não tem permissão para importar leads.')
  const form = document.querySelector('#lead-import-form')
  form.reset()
  document.querySelector('#lead-import-notice').hidden = true
  document.querySelector('#lead-import-preview').textContent = 'Lista simples: um nome por linha. Importação limitada a 200 leads por vez.'
  document.querySelector('#lead-import-dialog').showModal()
}
function normalizeLeadToken(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
}
function parseLeadCsvLine(line, delimiter) {
  const cells = []
  let value = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]
    if (character === '"' && quoted && line[index + 1] === '"') { value += '"'; index += 1 }
    else if (character === '"') quoted = !quoted
    else if (character === delimiter && !quoted) { cells.push(value.trim()); value = '' }
    else value += character
  }
  cells.push(value.trim())
  return cells
}
function parseLeadImport(text) {
  const lines = String(text || '').split(/\r\n|\n|\r/).filter((line) => line.trim())
  if (!lines.length) return { rows: [], errors: ['Cole pelo menos um lead.'] }
  const delimiters = [',', ';', '\t', '|']
  const delimiterCounts = delimiters.map((delimiter) => {
    let quoted = false
    let count = 0
    for (let index = 0; index < lines[0].length; index += 1) {
      if (lines[0][index] === '"' && lines[0][index + 1] === '"') index += 1
      else if (lines[0][index] === '"') quoted = !quoted
      else if (lines[0][index] === delimiter && !quoted) count += 1
    }
    return count
  })
  const delimiter = delimiters[delimiterCounts.indexOf(Math.max(...delimiterCounts))]
  const parsed = lines.map((line) => parseLeadCsvLine(line, delimiter))
  const aliases = {
    name: ['nome', 'name', 'lead', 'contato'],
    company_name: ['empresa', 'company', 'empresaouorganizacao'],
    phone: ['telefone', 'whatsapp', 'fone', 'phone'],
    email: ['email', 'correioeletronico'],
    city: ['cidade', 'city'],
    state: ['uf', 'estado', 'state'],
    segment: ['segmento', 'segment'],
    custom_segment: ['segmentopersonalizado', 'customsegment'],
    source: ['origem', 'source'],
    temperature: ['temperatura', 'temperature', 'prioridade'],
    notes: ['observacoes', 'notas', 'notes'],
  }
  const firstHeader = parsed[0].map(normalizeLeadToken)
  const hasHeader = firstHeader.some((cell) => Object.values(aliases).some((names) => names.includes(cell)))
  const headerIndexes = {}
  if (hasHeader) {
    for (const [field, names] of Object.entries(aliases)) headerIndexes[field] = firstHeader.findIndex((cell) => names.includes(cell))
  }
  const positions = ['name', 'company_name', 'phone', 'email', 'city', 'state', 'segment', 'custom_segment', 'source', 'temperature', 'notes']
  const inputRows = parsed.slice(hasHeader ? 1 : 0)
  const rows = []
  const errors = []
  if (inputRows.length > 200) errors.push('O limite é de 200 leads por importação.')
  inputRows.slice(0, 200).forEach((cells, index) => {
    const rowNumber = index + (hasHeader ? 2 : 1)
    const value = (field) => {
      const columnIndex = hasHeader ? headerIndexes[field] : positions.indexOf(field)
      return columnIndex < 0 ? '' : String(cells[columnIndex] || '').trim()
    }
    const name = value('name') || value('company_name')
    if (!name) { errors.push(`Linha ${rowNumber}: informe nome ou empresa.`); return }
    const rawSegment = value('segment')
    const segmentToken = normalizeLeadToken(rawSegment)
    const segment = rawSegment ? segments.find(([key, label]) => normalizeLeadToken(key) === segmentToken || normalizeLeadToken(label) === segmentToken)?.[0] : 'services'
    if (!segment) { errors.push(`Linha ${rowNumber}: segmento "${rawSegment}" não reconhecido.`); return }
    const rawSource = value('source')
    const sourceToken = normalizeLeadToken(rawSource)
    const source = rawSource ? leadSources.find(([key, label]) => normalizeLeadToken(key) === sourceToken || normalizeLeadToken(label) === sourceToken)?.[0] : 'bpo_outreach'
    if (!source) { errors.push(`Linha ${rowNumber}: origem "${rawSource}" não reconhecida.`); return }
    const rawTemperature = value('temperature')
    const temperatureToken = normalizeLeadToken(rawTemperature)
    const temperature = rawTemperature ? leadTemperatures.find(([key, label]) => normalizeLeadToken(key) === temperatureToken || normalizeLeadToken(label) === temperatureToken)?.[0] : 'warm'
    if (!temperature) { errors.push(`Linha ${rowNumber}: temperatura "${rawTemperature}" não reconhecida.`); return }
    const email = value('email').toLowerCase()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { errors.push(`Linha ${rowNumber}: e-mail inválido.`); return }
    const customSegment = value('custom_segment')
    if (segment === 'other' && (customSegment.length < 2 || customSegment.length > 80)) { errors.push(`Linha ${rowNumber}: informe o segmento personalizado (2 a 80 caracteres).`); return }
    const stateCode = (value('state') || 'PE').toUpperCase()
    if (!/^[A-Z]{2}$/.test(stateCode)) { errors.push(`Linha ${rowNumber}: UF inválida.`); return }
    const companyName = value('company_name')
    const phone = value('phone')
    const city = value('city') || 'Garanhuns'
    const notes = value('notes')
    if (name.length > 160 || companyName.length > 160 || phone.length > 40 || email.length > 254 || city.length > 100 || notes.length > 2000) {
      errors.push(`Linha ${rowNumber}: um ou mais campos excedem o limite permitido.`)
      return
    }
    rows.push({
      name, company_name: companyName || null, phone: phone || null, email: email || null,
      city, state: stateCode, segment, custom_segment: segment === 'other' ? customSegment : null,
      source, temperature, status: 'new', assigned_to: state.session.user.id, notes: notes || null,
    })
  })
  if (!inputRows.length) errors.push('O CSV precisa ter pelo menos uma linha de dados.')
  return { rows, errors }
}
function updateLeadImportPreview() {
  const { rows, errors } = parseLeadImport(document.querySelector('#lead-import-form').elements.rows.value)
  const preview = document.querySelector('#lead-import-preview')
  preview.textContent = errors.length
    ? `${rows.length} lead(s) válido(s); ${errors.length} problema(s): ${errors.slice(0, 2).join(' ')}`
    : `${rows.length} lead(s) prontos para importar.`
}
async function importLeads(event) {
  event.preventDefault()
  if (!canManageLeads()) return setLeadNotice('lead-import-notice', 'Sua conta não tem permissão para importar leads.')
  const { rows, errors } = parseLeadImport(new FormData(event.currentTarget).get('rows'))
  if (errors.length) return setLeadNotice('lead-import-notice', errors.slice(0, 4).join(' '))
  if (!rows.length) return setLeadNotice('lead-import-notice', 'Não há linhas válidas para importar.')
  const payload = rows.map((row) => ({ ...row, organization_id: state.orgId, created_by: state.session.user.id }))
  const button = event.currentTarget.querySelector('[type="submit"]')
  button.disabled = true
  const { error } = await supabase.from('leads').insert(payload)
  button.disabled = false
  if (error) return setLeadNotice('lead-import-notice', dbError(error))
  document.querySelector('#lead-import-dialog').close()
  await refreshWorkspace()
  message(`${rows.length} lead(s) importado(s).`, 'success')
}
function updateLeadFilters() {
  state.leadFilters = {
    search: document.querySelector('#lead-filter-search')?.value.trim() || '',
    segment: document.querySelector('#lead-filter-segment')?.value || '',
    source: document.querySelector('#lead-filter-source')?.value || '',
    temperature: document.querySelector('#lead-filter-temperature')?.value || '',
    status: document.querySelector('#lead-filter-status')?.value || '',
  }
  const list = document.querySelector('#leads-list')
  if (list) list.innerHTML = filteredLeads().map((lead) => leadCard(lead, canManageLeads())).join('') || '<div class="tasks-empty">Nenhum lead corresponde aos filtros.</div>'
  const count = document.querySelector('#lead-filter-count')
  if (count) count.textContent = `${filteredLeads().length} lead(s)`
  const quickFilters = app.querySelector('.lead-quick-filters')
  if (quickFilters) {
    quickFilters.querySelector('.filter-stage-select').hidden = state.leadQuickFilter !== 'stage'
    quickFilters.querySelectorAll('[data-lead-filter]').forEach((button) => {
      const active = button.dataset.leadFilter === state.leadQuickFilter
      button.classList.toggle('active', active)
      button.setAttribute('aria-pressed', String(active))
    })
  }
}
async function updateLeadField(leadId, field, value) {
  if (!canManageLeads()) return message('Sua conta não tem permissão para atualizar leads.')
  const allowed = field === 'status'
    ? leadStatuses.filter(([key]) => !['forwarded','converted'].includes(key)).some(([key]) => key === value)
    : field === 'temperature' && leadTemperatures.some(([key]) => key === value)
  if (!allowed) return message('O status ou a temperatura selecionada não é válida.')
  const result = field === 'status'
    ? await supabase.rpc('update_lead_status', { p_lead_id: leadId, p_status: value })
    : await supabase.from('leads').update({ temperature: value }).eq('organization_id', state.orgId).eq('id', leadId)
  const { error } = result
  if (error) return message(dbError(error))
  await refreshWorkspace()
}
function normalizeWhatsAppNumber(value) {
  const raw = String(value || '').trim()
  let digits = raw.replace(/\D/g, '')
  if (raw.startsWith('+')) return digits.length >= 8 && digits.length <= 15 ? digits : ''
  if (digits.startsWith('55')) return digits.length >= 12 && digits.length <= 13 ? digits : ''
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`
  return digits.length === 12 || digits.length === 13 ? digits : ''
}
function leadWhatsAppMessage(script, lead) {
  const greeting = lead.name ? `Olá, ${lead.name}!` : 'Olá!'
  const company = lead.company_name || 'seu negócio'
  const segment = leadSegmentLabel(lead)
  const messages = {
    first_contact: `${greeting} Tudo bem? Sou da equipe do O Escritório, em Garanhuns. Vi que ${company} atua no segmento de ${segment} e gostaria de entender como podemos ajudar sua empresa. Podemos conversar?`,
    coffee_invite: `Oi${lead.name ? `, ${lead.name}` : ''}! Tudo bem? Aqui é da equipe do O Escritório. Gostaria de convidar você para um café e para conhecer nosso coworking em Garanhuns. Será um prazer apresentar o espaço e conversar sobre as necessidades de ${company}.`,
    proposal_followup: `${greeting} Tudo bem? Estou entrando em contato para acompanhar a proposta que conversamos para ${company}, do segmento de ${segment}. Ficou alguma dúvida ou gostaria de ajustar algum ponto?`,
    after_sales: `Oi${lead.name ? `, ${lead.name}` : ''}! Como foi sua experiência com O Escritório? Esperamos ter ajudado ${company}. Se conhecer alguém do segmento de ${segment} que possa precisar de apoio, ficaremos felizes com sua indicação ou em conectar você a um parceiro da nossa rede.`,
  }
  return messages[script] || messages.first_contact
}
function updateLeadWhatsAppScript() {
  const form = document.querySelector('#lead-whatsapp-form')
  const lead = state.leads.find((item) => item.id === form.elements.lead_id.value)
  if (!lead) return
  form.elements.message.value = leadWhatsAppMessage(form.elements.script.value, lead)
  updateLeadWhatsAppLink()
}
function openLeadWhatsAppDialog(leadId) {
  const lead = state.leads.find((item) => item.id === leadId)
  if (!lead) return
  const phone = normalizeWhatsAppNumber(lead.phone)
  if (!phone) return message('Informe um telefone brasileiro com DDD ou um número internacional com código do país.')
  const form = document.querySelector('#lead-whatsapp-form')
  form.reset()
  form.elements.lead_id.value = lead.id
  form.elements.phone.value = phone
  form.elements.script.value = 'first_contact'
  form.elements.message.value = leadWhatsAppMessage('first_contact', lead)
  form.elements.mark_sent.disabled = true
  document.querySelector('#lead-whatsapp-notice').hidden = true
  updateLeadWhatsAppLink()
  document.querySelector('#lead-whatsapp-dialog').showModal()
}
async function recordLeadWhatsAppApproach(lead) {
  try {
    const { error } = await supabase.rpc('record_lead_whatsapp_approach', { p_lead_id: lead.id })
    if (error) return message(dbError(error))
    if (lead.status === 'new') {
      lead.status = 'contacted'
      const statusSelect = [...document.querySelectorAll('.lead-status-select')].find((item) => item.dataset.id === lead.id)
      if (statusSelect) statusSelect.value = 'contacted'
    }
  } catch (error) {
    message(dbError(error))
  }
}
async function markLeadWhatsAppSent(event) {
  const button = event.currentTarget
  const leadId = document.querySelector('#lead-whatsapp-form').elements.lead_id.value
  button.disabled = true
  try {
    const { error } = await supabase.rpc('record_lead_whatsapp_sent', { p_lead_id: leadId })
    if (error) {
      setLeadNotice('lead-whatsapp-notice', dbError(error))
      return
    }
    document.querySelector('#lead-whatsapp-dialog').close()
    await refreshWorkspace()
    message('Abordagem registrada no checklist diário.', 'success')
  } catch (error) {
    setLeadNotice('lead-whatsapp-notice', dbError(error))
  } finally {
    button.disabled = false
  }
}
function updateLeadWhatsAppLink() {
  const form = document.querySelector('#lead-whatsapp-form')
  const link = document.querySelector('#lead-whatsapp-open')
  const phone = normalizeWhatsAppNumber(form.elements.phone.value)
  const text = String(form.elements.message.value || '').trim()
  link.href = phone && text ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : '#'
  link.dataset.ready = String(Boolean(phone && text))
  link.setAttribute('aria-disabled', String(!(phone && text)))
  if (!phone) setLeadNotice('lead-whatsapp-notice', 'O telefone precisa incluir DDD (ou código internacional).')
  else document.querySelector('#lead-whatsapp-notice').hidden = true
}
function openLeadConvertDialog(leadId) {
  if (!canManageLeads()) return message('Sua conta não tem permissão para converter leads.')
  const lead = state.leads.find((item) => item.id === leadId)
  if (!lead || ['forwarded','converted','discarded'].includes(lead.status)) return
  const form = document.querySelector('#lead-convert-form')
  form.reset()
  form.elements.lead_id.value = lead.id
  form.elements.opportunity_title.value = `Prospecção · ${lead.company_name || lead.name}`.slice(0, 180)
  document.querySelector('#lead-convert-notice').hidden = true
  document.querySelector('#lead-convert-dialog').showModal()
}
async function convertLead(event) {
  event.preventDefault()
  if (!canManageLeads()) return setLeadNotice('lead-convert-notice', 'Sua conta não tem permissão para converter leads.')
  const form = new FormData(event.currentTarget)
  if (form.get('contact_consent_confirmed') !== 'on') return setLeadNotice('lead-convert-notice', 'Confirme a autorização antes de registrar o contato no CRM.')
  const { data, error } = await supabase.rpc('convert_lead_to_opportunity', {
    p_lead_id: String(form.get('lead_id') || ''),
    p_opportunity_title: String(form.get('opportunity_title') || '').trim(),
    p_contact_consent_confirmed: true,
  })
  if (error) return setLeadNotice('lead-convert-notice', dbError(error))
  if (!data?.contact_id || !data?.opportunity_id) return setLeadNotice('lead-convert-notice', 'O banco não confirmou a criação do contato e da oportunidade.')
  document.querySelector('#lead-convert-dialog').close()
  await refreshWorkspace()
  applyWorkspaceView('opportunities', { pushHistory: true })
  message('Lead convertido; o contato e a oportunidade foram criados no funil.', 'success')
}
function openLeadMatchDialog(leadId) {
  const lead = state.leads.find((item) => item.id === leadId)
  if (!lead) return
  const matches = recommendedPartners(lead.segment, lead.custom_segment, lead.city, lead.state)
  document.querySelector('#lead-match-title').textContent = `Parceiros para ${lead.name}`
  document.querySelector('#lead-match-intro').textContent = `${leadSegmentLabel(lead)} · ${lead.city}, ${lead.state}. O resumo da necessidade será preenchido no pedido; revise e autorize o compartilhamento antes de enviar.`
  document.querySelector('#lead-match-results').innerHTML = partnerRecommendationCards(matches, canManageLeads(), lead)
  document.querySelector('#lead-match-dialog').showModal()
}

function openLeadForwardDialog(leadId, partnerOrganizationId = '') {
  if (!canManageLeads()) return message('Sua conta não tem permissão para encaminhar leads.')
  const lead = state.leads.find((item) => item.id === leadId)
  if (!lead || ['forwarded','converted','discarded'].includes(lead.status)) return
  if (!state.partners.length) return message('Não há perfis de parceiros publicados para encaminhar este lead.')
  const bestMatch = recommendedPartners(lead.segment, lead.custom_segment, lead.city, lead.state)[0]?.partner.organization_id
  openPartnerRequestDialog(partnerOrganizationId || bestMatch || '', leadPartnerNeed(lead), lead.id)
}
async function saveOpportunity(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const value = Number(form.get('expected_value') || 0)
  if (!Number.isFinite(value) || value < 0) return setDialogMessage('Informe um valor igual ou maior que zero.')
  const contactId = form.get('contact_id')
  const nextActionAt = form.get('next_action_at') ? new Date(`${form.get('next_action_at')}T12:00:00`).toISOString() : null
  const details = Object.fromEntries([...event.currentTarget.querySelectorAll('[data-opportunity-detail]')].map((input) => [input.dataset.opportunityDetail, input.value.trim()]).filter(([, value]) => value))
  const result = contactId
    ? await supabase.from('opportunities').insert({ organization_id: state.orgId, contact_id: contactId, title: form.get('title'), stage: form.get('stage'), expected_value: value, source: form.get('source') || null, next_action_at: nextActionAt, details })
    : await supabase.rpc('create_opportunity_with_details', {
      p_organization_id: state.orgId,
      p_contact_name: form.get('contact_name'),
      p_title: form.get('title'),
      p_company_name: form.get('company_name') || null,
      p_stage: form.get('stage'),
      p_expected_value: value,
      p_source: form.get('source') || null,
      p_next_action_at: nextActionAt,
      p_details: details,
    })
  const { error } = result
  if (error) return setDialogMessage(dbError(error))
  closeDialog(); await refreshWorkspace()
}
function setDialogMessage(text) {
  const box = document.querySelector('#dialog-notice')
  box.textContent = text; box.dataset.type = 'error'; box.hidden = false
}
function dbError(error) {
  if (error.code === 'PGRST202' || error.code === '42P01' || error.code === 'PGRST205') return 'O banco ainda não está preparado. Aplique a migração da pasta supabase/migrations no projeto de desenvolvimento e tente novamente.'
  if (error.code === '42501') return 'Sua conta não tem permissão para essa ação neste espaço.'
  return error.message || 'Não foi possível concluir a operação.'
}
async function refreshWorkspace() {
  try { await loadOrganizations(); await loadPublicLeadSlug(); await loadMembers(); await loadOpportunities(); await loadTasks(); await loadContacts(); await loadLeads(); await loadLeadDailyActivity(); await loadReceivables(); await loadPayables(); await loadServiceCatalog(); await loadPartnerNetwork(); await loadReservations(); await loadPilotDashboard(); refreshAiSelectedRecord(); renderWorkspace() }
  catch (error) { app.querySelector('#notice')?.removeAttribute('hidden'); message(dbError(error)) }
}
async function loadWorkspace() {
  try {
    await loadOrganizations()
    if (!state.orgs.length) return renderEmptyOrg()
    await loadPublicLeadSlug(); await loadMembers(); await loadOpportunities(); await loadTasks(); await loadContacts(); await loadLeads(); await loadLeadDailyActivity(); await loadReceivables(); await loadPayables(); await loadServiceCatalog(); await loadPartnerNetwork(); await loadReservations(); await loadPilotDashboard(); refreshAiSelectedRecord(); renderWorkspace(); await processCheckInFromUrl()
  } catch (error) {
    renderAuth(); message(dbError(error))
  }
}

async function start() {
  const captureSlug = new URLSearchParams(location.search).get('captacao')
  if (isPublicLeadRoute) {
    if (!configured) return renderSetup()
    renderPublicLeadCapture(captureSlug || '')
    return
  }
  if (!configured) return renderSetup()
  const { data: { session } } = await supabase.auth.getSession()
  state.session = session
  if (session) await loadWorkspace(); else renderPublicPortal()
  supabase.auth.onAuthStateChange((event, sessionValue) => {
    if (event === 'PASSWORD_RECOVERY') return renderPasswordRecovery()
    state.session = sessionValue
    if (sessionValue) loadWorkspace()
    else if (!app.querySelector('.public-portal')) returnToPublicPortal()
  })
}

start()

document?.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null
  if (!target) return

  const spotDialog = document.getElementById('spotlight-dialog')
  const spotInput = document.getElementById('spotlight-input')

  if (target.closest('#open-spotlight-search')) {
    spotDialog?.showModal()
    spotInput?.focus()
    return
  }

  if (target.closest('#close-spotlight') || target.closest('[data-close-spot]')) {
    spotDialog?.close()
    return
  }

  const notifDrop = document.getElementById('notif-dropdown')
  if (target.closest('#toggle-notifications')) {
    if (notifDrop) notifDrop.hidden = !notifDrop.hidden
    return
  }
  if (notifDrop && !notifDrop.hidden && !target.closest('.top-notif-wrap')) {
    notifDrop.hidden = true
  }

  if (target.closest('#toggle-fullscreen')) {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.()
    else document.exitFullscreen?.()
  }
})

document?.addEventListener('input', (event) => {
  const target = event.target
  if (target instanceof HTMLInputElement && target.id === 'spotlight-input') {
    const q = target.value.toLowerCase().trim()
    document.querySelectorAll('#spotlight-dialog .spot-item').forEach((item) => {
      item.hidden = Boolean(q && !item.textContent.toLowerCase().includes(q))
    })
  }
})

document?.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    const spotDialog = document.getElementById('spotlight-dialog')
    spotDialog?.showModal()
    document.getElementById('spotlight-input')?.focus()
  }
})
document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : null
  if (!target) return
  const guideDialog = document.getElementById('quick-guide-dialog')
  if (target.closest('#open-quick-guide')) {
    guideDialog?.showModal()
    document.getElementById('quick-guide-input')?.focus()
  }
  if (target.closest('#close-quick-guide')) {
    guideDialog?.close()
  }
})

document.addfunction formatAiChatHtml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/^#{1,4}\s*(.+)$/gm, '<strong>$1</strong>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/^\s*[-*•]\s+(.+)$/gm, '<div style="padding-left:12px;margin:4px 0;">• $1</div>')
    .replace(/\n{2,}/g, '<br><br>')
    .replace(/\n/g, '<br>')
}

document.addEventListener('submit', async (event) => {
  const form = event.target
  if (!(form instanceof HTMLFormElement) || form.id !== 'quick-guide-form') return
  event.preventDefault()
  const input = document.getElementById('quick-guide-input')
  const box = document.getElementById('guide-messages')
  const q = input?.value.trim()
  if (!q || !box) return

  box.insertAdjacentHTML('beforeend', `<div class="guide-msg user">${q.replace(/</g, '&lt;')}</div>`)
  input.value = ''
  const loadId = 'guide-load-' + Date.now()
  box.insertAdjacentHTML('beforeend', `<div class="guide-msg bot" id="${loadId}">Analisando contexto do sistema...</div>`)
  box.scrollTop = box.scrollHeight

  const notebookContext = [
    document.querySelector('[name="services_pricing"]')?.value,
    document.querySelector('[name="hours_address"]')?.value,
    document.querySelector('[name="payment_methods"]')?.value,
    document.querySelector('[name="rules_limits"]')?.value,
  ].filter(Boolean).join(' | ')

  const systemBlueprint = [
    'Base de conhecimento O Escritório (Garanhuns/PE): Hub híbrido (Software ERP/CRM de 18 segmentos + BPO compartilhado + Coworking, Salas de Reunião, Estúdio de Podcast e Cafeteria com cadastro obrigatório + Rede de Cooperação B2B com split livre).',
    'Módulos ativos: Visão geral (Painel Piloto e Metas), Oportunidades (Funil Kanban), Contatos (CRM), Financeiro (Pix Nativo sem taxas, Dinheiro físico, Venda Rápida Cafeteria e Contas a Pagar), Equipe, Rede de parceiros (Matching local), Espaços e reservas (Banco de horas e Voucher Check-in), Prospecção de leads (Link público/QR Code e WhatsApp BPO), Consultor IA e Dados/LGPD.',
    notebookContext ? `Dados oficiais cadastrados na empresa: ${notebookContext}` : '',
    `Responda de forma direta, objetiva, em português do Brasil, sem asteriscos soltos e sem enrolação, à seguinte solicitação: ${q}`,
  ].filter(Boolean).join('\n')

  try {
    const tokenKey = Object.keys(localStorage).find((k) => k.includes('auth-token'))
    const sessionData = tokenKey ? JSON.parse(localStorage.getItem(tokenKey) || '{}') : {}
    const token = sessionData?.access_token || ''
    const orgId = document.getElementById('org-select')?.value || ''
    const res = await fetch('/api/ai-assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ organizationId: orgId, action: 'custom', question: systemBlueprint.slice(0, 1180), consent: true }),
    })
    const data = await res.json()
    const el = document.getElementById(loadId)
    if (el) el.innerHTML = formatAiChatHtml(data.text || data.error || 'Pronto! Acesse o módulo correspondente no menu lateral.')
  } catch {
    const el = document.getElementById(loadId)
    if (el) el.textContent = 'Não foi possível conectar agora. Tente novamente em instantes.'
  }
  box.scrollTop = box.scrollHeight
})

