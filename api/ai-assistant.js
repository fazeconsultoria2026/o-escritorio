import { createClient } from '@supabase/supabase-js'
import { createLocalAiFallback } from '../src/ai-assistant.js'

const segmentNames = {
  services: 'Serviços e consultoria', clinic: 'Clínicas e consultórios',
  legal: 'Advocacia e jurídico', accounting: 'Contabilidade e BPO',
  retail: 'Comércio e varejo', solar: 'Energia solar',
  real_estate: 'Corretagem de imóveis', vehicle_sales: 'Corretagem e venda de veículos',
  barbershop: 'Barbearia', beauty_salon: 'Salão de beleza',
  drivers: 'Motoristas e transporte', industry: 'Indústria',
  veterinary: 'Veterinário', pet_shop: 'Pet shop',
  web_design: 'Web design', software_development: 'Desenvolvimento de software',
  clinical_labs: 'Análises clínicas', music: 'Músicos e eventos',
  other: 'Outro segmento',
}

const taskInstructions = {
  proposal: 'Redija uma proposta comercial breve, personalizada ao segmento e à etapa comercial. Organize necessidade, escopo inicial, benefícios, próximos passos e campos que a equipe deve confirmar. Não invente preço, prazo ou resultado.',
  objections: 'Crie um roteiro curto para WhatsApp ou ligação BPO, com abertura cordial, perguntas de diagnóstico e respostas éticas para objeções comuns.',
  diagnosis: 'Monte um checklist operacional de diagnóstico para o segmento, com perguntas práticas, dados a confirmar e próximos passos.',
  scope: 'Prepare uma minuta editável de escopo de serviço, com objetivo, entregáveis, limites, responsabilidades e itens pendentes de validação.',
  partner_match: 'Identifique serviços complementares usando somente o catálogo público listado no contexto. Se não houver opções adequadas, indique consultar a Rede de Parceiros.',
  custom: 'Responda à pergunta do usuário de forma prática, clara e alinhada ao segmento e ao estágio comercial.',
}
const agentInstructions = {
  receptionist: 'Atue como Recepcionista & Pré-Atendimento: acolha, faça triagem com uma pergunta por vez, colete somente informações comerciais necessárias e encaminhe assuntos técnicos à equipe. Não solicite dados pessoais sensíveis.',
  commercial: 'Atue como Consultor Comercial: investigue objetivo, urgência e critérios de escolha; apresente próximos passos objetivos. Não prometa preço, prazo ou resultado sem confirmação no caderno.',
  after_sales: 'Atue como Pós-Venda / Retorno: confirme se a necessidade foi resolvida, proponha um próximo passo adequado e respeite a preferência da pessoa sobre novos contatos.',
}
const notebookFields = [
  ['services_pricing', 'Serviços e preços'],
  ['hours_address', 'Horários e endereço'],
  ['payment_methods', 'Formas de pagamento e convênios'],
  ['rules_limits', 'Regras e limites'],
]

const sensitivePattern = /(?:\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b|\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b|\+?\d[\d().\s-]{9,}\d)/i
const clean = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, max) : '')

function send(res, status, payload) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

async function getModels(baseUrl, apiKey) {
  const fallback = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.5-flash-lite']
  try {
    const r = await fetch(`${baseUrl}/v1beta/models`, { headers: { 'x-goog-api-key': apiKey } })
    if (!r.ok) return fallback
    const data = await r.json()
    const list = (data.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .filter((n) => n.startsWith('gemini-') && !/embedding|image|tts|vision/.test(n))
    return list.length ? list.slice(0, 6) : fallback
  } catch {
    return fallback
  }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' })
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
  const token = (req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1]
  const orgId = clean(body.organizationId, 60)
  const action = clean(body.action, 40)
  const agent = clean(body.agent || 'commercial', 40)
  const context = clean(body.context, 1200)
  const question = clean(body.question, 1200)
  const record = body.record && typeof body.record === 'object' ? body.record : {}

  if (!token || !orgId) return send(res, 401, { error: 'Entre novamente no sistema.' })
  if (!taskInstructions[action]) return send(res, 400, { error: 'Selecione uma ação válida.' })
  if (!agentInstructions[agent]) return send(res, 400, { error: 'Selecione um agente válido.' })
  if (action === 'custom' && question.length < 5) return send(res, 400, { error: 'Escreva uma pergunta com pelo menos 5 caracteres.' })

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) return send(res, 503, { error: 'Configuração do Supabase ausente na Vercel.' })

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })

  const { data: authData, error: authErr } = await supabase.auth.getUser(token)
  if (authErr || !authData?.user) return send(res, 401, { error: 'Sessão expirada. Entre novamente.' })

  const { data: member } = await supabase
    .from('organization_memberships')
    .select('organization_id')
    .eq('organization_id', orgId)
    .eq('user_id', authData.user.id)
    .eq('active', true)
    .maybeSingle()
  if (!member) return send(res, 403, { error: 'Sem acesso a esta organização.' })

  let orgResult = await supabase.from('organizations').select('segment,custom_segment,ai_company_notebook').eq('id', orgId).maybeSingle()
  if (orgResult.error && ['42703', 'PGRST204'].includes(orgResult.error.code)) {
    orgResult = await supabase.from('organizations').select('segment,custom_segment').eq('id', orgId).maybeSingle()
  }
  if (orgResult.error || !orgResult.data) return send(res, 503, { error: 'Não foi possível carregar a organização.' })
  const org = orgResult.data
  const companyNotebook = Object.fromEntries(notebookFields.map(([key]) => [key, clean(org.ai_company_notebook?.[key], 500)]))

  const segName = org.segment === 'other' ? (clean(org.custom_segment, 80) || 'Outro segmento') : (segmentNames[org.segment] || 'Serviços e consultoria')
  const stage = [record.stage, record.status, record.temperature, record.source].filter(Boolean).join(' · ')
  const apiKey = (process.env.GEMINI_API_KEY || '').trim()

  if (!apiKey) {
    return send(res, 200, {
      mode: 'template',
      text: createLocalAiFallback({
        action, agent, segmentName: segName,
        context: action === 'custom' ? question : context,
        record: { stage }, companyNotebook,
      }),
      message: 'Modo de contingência: configure GEMINI_API_KEY na Vercel.',
    })
  }

  if (body.consent !== true) return send(res, 428, { error: 'Marque a caixa de confirmação LGPD antes de enviar.' })
  const userText = action === 'custom' ? question : context
  if (sensitivePattern.test(userText)) return send(res, 422, { error: 'Remova e-mail, telefone ou CPF/CNPJ do texto antes de enviar à IA.' })
  const notebookText = notebookFields
    .map(([key, label]) => companyNotebook[key] ? `${label}: ${companyNotebook[key]}` : '')
    .filter(Boolean)
    .join('\n')
  if (sensitivePattern.test(notebookText)) {
    return send(res, 422, { error: 'Remova telefones, e-mails ou documentos do Caderno da Minha Empresa antes de usar a IA generativa.' })
  }

  let partnersInfo = ''
  if (action === 'partner_match') {
    const { data: partners } = await supabase.from('partner_profiles').select('public_name,summary').eq('status', 'published').neq('organization_id', orgId).limit(10)
    partnersInfo = (partners || []).map((p) => `${clean(p.public_name, 100)}: ${clean(p.summary, 200)}`).join('\n')
  }

  const prompt = [
    'Você é o Consultor IA interno do ERP O Escritório. Responda em português do Brasil, de forma prática, profissional e objetiva.',
    `Segmento da empresa: ${segName}.`,
    agentInstructions[agent],
    stage ? `Dados do registro no CRM: ${stage}.` : '',
    taskInstructions[action],
    notebookText ? `Caderno da Minha Empresa (referência fornecida pela organização):\n${notebookText}` : '',
    partnersInfo ? `Parceiros publicados na rede:\n${partnersInfo}` : '',
    userText ? `Contexto informado: ${userText}` : '',
    'Não invente preços, prazos ou dados pessoais. Recomende revisão humana antes de enviar ao cliente.',
  ].filter(Boolean).join('\n')

  const baseUrl = 'https:' + '//' + ['generativelanguage', 'googleapis', 'com'].join('.')
  const models = await getModels(baseUrl, apiKey)
  let lastErr = ''

  for (const model of models) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 25000)
    try {
      const resp = await fetch(`${baseUrl}/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.45, maxOutputTokens: 1200 } }),
        signal: ctrl.signal,
      })
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}))
        lastErr = err?.error?.message || `HTTP ${resp.status}`
        continue
      }
      const data = await resp.json()
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim()
      if (text) return send(res, 200, { mode: 'gemini', model, text })
    } catch (e) {
      lastErr = e?.name === 'AbortError' ? 'Tempo limite (25s).' : (e?.message || 'Erro de rede.')
    } finally {
      clearTimeout(timer)
    }
  }

  return send(res, 502, { error: `A IA não respondeu (${lastErr}).` })
}
