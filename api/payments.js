import { createClient } from '@supabase/supabase-js'

const providers = {
  asaas: { label: 'Asaas', env: 'ASAAS_API_KEY' },
  mercadopago: { label: 'Mercado Pago', env: 'MP_ACCESS_TOKEN' },
  efi: { label: 'Efí Bank', env: 'EFI_CLIENT_ID' },
}

function send(res, status, payload) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(payload))
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' })

  let body
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
  } catch {
    return send(res, 400, { error: 'O corpo da solicitação precisa ser JSON válido.' })
  }

  const token = (req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)?.[1]
  const organizationId = String(body.organizationId || '').trim()
  const provider = providers[String(body.provider || '').trim().toLowerCase()]
  if (!token) return send(res, 401, { error: 'Entre novamente no sistema.' })
  if (!/^[0-9a-f-]{36}$/i.test(organizationId)) return send(res, 400, { error: 'Selecione uma organização válida.' })
  if (!provider) return send(res, 400, { error: 'Selecione Asaas, Mercado Pago ou Efí Bank.' })

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
  const supabaseKey = process.env.SUPABASE_ANON_KEY
    || process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    || process.env.VITE_SUPABASE_ANON_KEY
  if (!supabaseUrl || !supabaseKey) {
    return send(res, 503, { error: 'Configuração do Supabase ausente na Vercel.' })
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data: authData, error: authError } = await supabase.auth.getUser(token)
  if (authError || !authData?.user) return send(res, 401, { error: 'Sessão expirada. Entre novamente.' })

  const { data: membership, error: membershipError } = await supabase
    .from('organization_memberships')
    .select('organization_id')
    .eq('organization_id', organizationId)
    .eq('user_id', authData.user.id)
    .eq('active', true)
    .maybeSingle()
  if (membershipError) return send(res, 503, { error: 'Não foi possível validar o acesso à organização.' })
  if (!membership) return send(res, 403, { error: 'Sem acesso a esta organização.' })

  return send(res, 501, {
    provider: provider.label,
    error: `${provider.label} ainda não está ativado para cobranças. Nenhum pagamento foi enviado ou criado.`,
    requiredEnvironmentVariable: provider.env,
    setupHint: `Configure ${provider.env} na Vercel e conclua a ativação comercial e técnica antes de habilitar este conector.`,
    configured: Boolean(String(process.env[provider.env] || '').trim()),
  })
}
