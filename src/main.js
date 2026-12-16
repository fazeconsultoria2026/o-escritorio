import { createClient } from '@supabase/supabase-js'
import './style.css'

const env = import.meta.env
const configured = Boolean(env.VITE_SUPABASE_URL && env.VITE_SUPABASE_PUBLISHABLE_KEY)
const supabase = configured
  ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY)
  : null
const app = document.querySelector('#app')
const segments = [
  ['services', 'Serviços e consultoria'], ['clinic', 'Clínica'], ['legal', 'Advocacia'],
  ['accounting', 'Contabilidade'], ['retail', 'Comércio'], ['solar', 'Energia solar'],
]
const stages = [
  ['lead_received', 'Novos leads'], ['contacted', 'Em contato'], ['qualified', 'Qualificados'],
  ['proposal_sent', 'Proposta enviada'], ['negotiation', 'Negociação'],
]
let state = { session: null, orgs: [], orgId: '', opportunities: [], role: '', busy: false }

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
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

function renderSetup() {
  app.innerHTML = `
    <main class="setup-page">
      <section class="setup-card">
        <div class="brand-mark">oe</div>
        <p class="eyebrow">GESTÃO CONECTADA · GARANHUNS/PE</p>
        <h1>O Escritório</h1>
        <p class="lead">Uma base de gestão para organizar negócios, clientes e oportunidades em um só lugar.</p>
        <div class="setup-note"><span class="pulse"></span><div><b>Configuração local pendente</b><p>O aplicativo precisa das variáveis do Supabase para iniciar a autenticação. O arquivo <code>.env.local</code> já foi preparado neste projeto.</p></div></div>
        <p class="small muted">Depois de instalar as dependências, inicie o ambiente de desenvolvimento. A migração do banco também precisa ser aplicada ao projeto de desenvolvimento antes de criar empresas.</p>
      </section>
    </main>`
}

function renderAuth() {
  app.innerHTML = `
    <main class="auth-layout">
      <aside class="auth-aside"><div class="brand-mark inverse">oe</div><p class="eyebrow">GARANHUNS · PERNAMBUCO</p><h1>Seu negócio<br>em movimento.</h1><p>Gestão, relacionamento e oportunidades conectados em um ecossistema empresarial.</p><div class="aside-foot">O ESCRITÓRIO <span>·</span> PLATAFORMA DE GESTÃO</div></aside>
      <section class="auth-main"><div class="auth-form-wrap"><p class="eyebrow">ACESSO À PLATAFORMA</p><h2>Bem-vindo</h2><p class="muted">Entre na sua conta ou crie seu acesso para começar.</p>
        <div id="notice" class="notice" hidden></div>
        <form id="auth-form" class="form-stack"><label>E-mail<input name="email" type="email" autocomplete="email" placeholder="voce@empresa.com" required></label><label>Senha<input name="password" type="password" minlength="8" autocomplete="current-password" placeholder="Mínimo de 8 caracteres" required></label><button class="button primary" type="submit" data-mode="login">Entrar</button><button class="button quiet" type="button" id="signup">Criar uma conta</button></form>
        <p class="tiny muted">Ao criar uma conta, você concorda em usar dados reais somente após a validação do ambiente de desenvolvimento.</p>
      </div></section>
    </main>`
  document.querySelector('#auth-form').addEventListener('submit', authenticate)
  document.querySelector('#signup').addEventListener('click', signup)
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
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) return message(error.message)
  if (!data.session) message('Conta criada. Confirme o e-mail enviado pelo Supabase e depois entre.', 'success')
}

async function loadOrganizations() {
  const { data, error } = await supabase.from('organization_memberships')
    .select('role, organization_id, organizations(id, display_name, segment)')
    .eq('active', true).order('created_at')
  if (error) throw error
  state.orgs = (data || []).filter((row) => row.organizations).map((row) => ({ ...row.organizations, role: row.role }))
  if (!state.orgId || !state.orgs.some((org) => org.id === state.orgId)) state.orgId = state.orgs[0]?.id || ''
  state.role = state.orgs.find((org) => org.id === state.orgId)?.role || ''
}

function renderEmptyOrg() {
  app.innerHTML = `<main class="empty-layout"><div class="empty-card"><div class="brand-mark">oe</div><p class="eyebrow">PRIMEIRO PASSO</p><h1>Vamos organizar sua empresa.</h1><p class="muted">Crie o espaço da organização que será usado para seus contatos, equipe e oportunidades.</p><div id="notice" class="notice" hidden></div><form id="org-form" class="form-stack"><label>Nome da empresa ou atividade<input name="name" required minlength="2" maxlength="120" placeholder="Ex.: Faze Consultoria"></label><label>Segmento<select name="segment">${segments.map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label><button class="button primary" type="submit">Criar espaço de gestão</button></form><button id="logout" class="link-button">Sair da conta</button></div></main>`
  document.querySelector('#org-form').addEventListener('submit', createOrganization)
  document.querySelector('#logout').addEventListener('click', () => supabase.auth.signOut())
}

async function createOrganization(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const { data, error } = await supabase.rpc('create_organization', { p_name: form.get('name'), p_segment: form.get('segment') })
  if (error) return message(dbError(error))
  state.orgId = data
  await loadWorkspace()
}

async function loadOpportunities() {
  if (!state.orgId) return
  const { data, error } = await supabase.from('opportunities')
    .select('id,title,stage,status,expected_value,source,next_action_at,created_at,contacts(display_name,company_name)')
    .eq('organization_id', state.orgId).eq('status', 'open').order('updated_at', { ascending: false }).limit(100)
  if (error) throw error
  state.opportunities = data || []
}

function renderWorkspace() {
  const org = state.orgs.find((item) => item.id === state.orgId)
  const canCreate = ['owner', 'admin', 'member'].includes(state.role)
  const organizations = state.orgs.map((item) => `<option value="${item.id}" ${item.id === state.orgId ? 'selected' : ''}>${esc(item.display_name)}</option>`).join('')
  const grouped = stages.map(([key, label]) => {
    const rows = state.opportunities.filter((item) => item.stage === key)
    return `<section class="stage-column"><header><span>${label}</span><b>${rows.length}</b></header><div class="stage-cards">${rows.length ? rows.map(opportunityCard).join('') : '<div class="stage-empty">Nenhuma oportunidade</div>'}</div></section>`
  }).join('')
  const total = state.opportunities.reduce((sum, item) => sum + Number(item.expected_value || 0), 0)
  app.innerHTML = `
    <div class="app-shell"><aside class="sidebar"><div class="side-brand"><div class="brand-mark">oe</div><div><b>O Escritório</b><span>GESTÃO CONECTADA</span></div></div><div class="side-label">ESPAÇO DE TRABALHO</div><label class="org-select-label"><select id="org-select">${organizations}</select></label><nav class="side-nav"><a class="nav-item active" href="#"><span>▦</span>Visão geral</a><a class="nav-item" href="#pipeline"><span>◉</span>Oportunidades</a><a class="nav-item" href="#parceiros" title="Em preparação"><span>◇</span>Rede de parceiros <i>em breve</i></a></nav><div class="sidebar-bottom"><div class="avatar">${esc((state.session.user.email || 'U')[0].toUpperCase())}</div><div class="user-meta"><b>${esc(state.session.user.email)}</b><span>${esc(state.role)}</span></div><button id="logout" class="icon-button" aria-label="Sair">↗</button></div></aside>
    <main class="main-content"><header class="topbar"><span>Início <b>/</b> Visão geral</span><span class="location">◉ &nbsp; GARANHUNS, PE</span></header><div class="page-content"><div class="page-heading"><div><p class="eyebrow">PAINEL DE OPERAÇÃO</p><h1>Bom trabalho, ${esc((state.session.user.email || '').split('@')[0])}.</h1><p class="muted">Acompanhe o movimento de ${esc(org?.display_name || 'sua empresa')}.</p></div><button class="button primary" id="new-opportunity" ${canCreate ? '' : 'disabled'}>＋ &nbsp;Nova oportunidade</button></div>
      <div id="notice" class="notice" hidden></div><section class="metric-grid"><article class="metric-card"><span>Oportunidades abertas</span><strong>${state.opportunities.length}</strong><small>Registros neste espaço</small></article><article class="metric-card"><span>Valor potencial</span><strong>${money(total)}</strong><small>Estimativa do funil atual</small></article><article class="metric-card"><span>Próximas ações</span><strong>${state.opportunities.filter((item) => item.next_action_at && new Date(item.next_action_at) >= new Date()).length}</strong><small>Com data de acompanhamento</small></article><article class="metric-card accent"><span>Seu espaço</span><strong>${esc(org?.display_name || '—')}</strong><small>${segments.find(([key]) => key === org?.segment)?.[1] || 'Negócio'}</small></article></section>
      <section class="pipeline-panel" id="pipeline"><div class="panel-heading"><div><h2>Funil de oportunidades</h2><p>Leads e negociações da sua organização</p></div><button class="button outline" id="refresh">Atualizar ↻</button></div><div class="pipeline-board">${grouped}</div></section><p class="privacy-note">Os dados são isolados por organização e protegidos pelas regras de acesso do banco.</p></div></main></div>
    <dialog id="opportunity-dialog"><form id="opportunity-form" class="dialog-form"><div class="dialog-heading"><div><p class="eyebrow">CRM · NOVO REGISTRO</p><h2>Nova oportunidade</h2></div><button type="button" class="icon-button" id="close-dialog" aria-label="Fechar">×</button></div><div id="dialog-notice" class="notice" hidden></div><label>Nome do contato<input name="contact_name" required maxlength="160" placeholder="Nome da pessoa ou empresa"></label><label>Empresa (opcional)<input name="company_name" maxlength="160" placeholder="Razão ou nome comercial"></label><label>O que essa pessoa precisa?<input name="title" required maxlength="180" placeholder="Ex.: Consultoria para abertura de empresa"></label><div class="form-row"><label>Etapa<select name="stage">${stages.map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label><label>Valor estimado (R$)<input name="expected_value" type="number" min="0" step="0.01" value="0"></label></div><div class="form-row"><label>Origem<input name="source" placeholder="Indicação, evento…"></label><label>Próximo contato<input name="next_action_at" type="date"></label></div><div class="dialog-actions"><button type="button" class="button quiet" id="cancel-dialog">Cancelar</button><button class="button primary" type="submit">Salvar oportunidade</button></div></form></dialog>`
  document.querySelector('#org-select').addEventListener('change', async (event) => { state.orgId = event.target.value; state.role = state.orgs.find((item) => item.id === state.orgId)?.role || ''; await refreshWorkspace() })
  document.querySelector('#logout').addEventListener('click', () => supabase.auth.signOut())
  document.querySelector('#new-opportunity').addEventListener('click', () => document.querySelector('#opportunity-dialog').showModal())
  document.querySelector('#close-dialog').addEventListener('click', closeDialog)
  document.querySelector('#cancel-dialog').addEventListener('click', closeDialog)
  document.querySelector('#opportunity-form').addEventListener('submit', saveOpportunity)
  document.querySelector('#refresh').addEventListener('click', refreshWorkspace)
}

function opportunityCard(item) {
  const contact = item.contacts?.company_name || item.contacts?.display_name || 'Contato'
  return `<article class="opportunity-card"><div class="card-top"><span class="source-dot"></span><span>${esc(item.source || 'Origem não informada')}</span></div><h3>${esc(item.title)}</h3><p>${esc(contact)}</p><div class="card-bottom"><b>${money(item.expected_value)}</b><span>${date(item.next_action_at)}</span></div></article>`
}
function closeDialog() { document.querySelector('#opportunity-dialog')?.close() }
async function saveOpportunity(event) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const value = Number(form.get('expected_value') || 0)
  if (!Number.isFinite(value) || value < 0) return setDialogMessage('Informe um valor igual ou maior que zero.')
  const { error } = await supabase.rpc('create_opportunity', {
    p_organization_id: state.orgId,
    p_contact_name: form.get('contact_name'),
    p_title: form.get('title'),
    p_company_name: form.get('company_name') || null,
    p_stage: form.get('stage'),
    p_expected_value: value,
    p_source: form.get('source') || null,
    p_next_action_at: form.get('next_action_at') ? new Date(`${form.get('next_action_at')}T12:00:00`).toISOString() : null,
  })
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
  try { await loadOrganizations(); await loadOpportunities(); renderWorkspace() }
  catch (error) { app.querySelector('#notice')?.removeAttribute('hidden'); message(dbError(error)) }
}
async function loadWorkspace() {
  try {
    await loadOrganizations()
    if (!state.orgs.length) return renderEmptyOrg()
    await loadOpportunities(); renderWorkspace()
  } catch (error) {
    renderAuth(); message(dbError(error))
  }
}

async function start() {
  if (!configured) return renderSetup()
  const { data: { session } } = await supabase.auth.getSession()
  state.session = session
  if (session) await loadWorkspace(); else renderAuth()
  supabase.auth.onAuthStateChange((_event, sessionValue) => {
    state.session = sessionValue
    if (sessionValue) loadWorkspace(); else renderAuth()
  })
}

start()
