export const aiActions = [
  ['proposal', 'Proposta Comercial Personalizada'],
  ['objections', 'Roteiro de Abordagem e Quebra de Objeções'],
  ['diagnosis', 'Checklist Operacional / Diagnóstico'],
  ['scope', 'Minuta / Resumo de Escopo'],
  ['partner_match', 'Sugestão de Conexão na Rede de Parceiros'],
]

export const aiAgents = [
  ['receptionist', 'Recepcionista & Pré-Atendimento', 'Acolhe, identifica a necessidade e orienta o próximo passo.'],
  ['commercial', 'Consultor Comercial', 'Descobre necessidades, organiza propostas e conduz a conversa.'],
  ['after_sales', 'Pós-Venda / Retorno', 'Acompanha a experiência e sugere retornos com cuidado.'],
]

export function formatAiResponse(text, values = {}) {
  const today = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(new Date())
  return String(text || '')
    .replace(/\[([^\]\r\n]+)\]/g, (placeholder, marker) => {
      const key = marker.trim().toLocaleLowerCase('pt-BR')
      if (key === 'data' || key === 'data de emissão') return today
      if (Object.prototype.hasOwnProperty.call(values, key)) return values[key] || 'a confirmar'
      if (key.includes('cliente') || key.includes('empresa')) return values.empresa || values['nome do cliente'] || 'a confirmar'
      return placeholder
    })
    .replace(/\r\n?/g, '\n')
    .replace(/^[ \t]{0,3}#{1,6}[ \t]*/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export function createLocalAiFallback({ action, agent = 'commercial', segmentName, context = '', question = '', record = {}, companyNotebook = {} }) {
  const templates = {
    proposal: `PROPOSTA COMERCIAL · ${segmentName}\n\nOlá! Podemos ajudar sua empresa com uma solução alinhada às necessidades do segmento de ${segmentName.toLowerCase()}.\n\nObjetivo: [descrever o objetivo validado na conversa]\nEscopo inicial: [confirmar serviços e entregáveis]\nBenefícios esperados: [registrar benefícios realistas, sem promessas]\nPróximos passos: entender o cenário, validar o escopo e apresentar as condições comerciais.\n\nConfirme dados, valores, prazos e disponibilidade antes de enviar.`,
    objections: `ROTEIRO DE ABORDAGEM · ${segmentName}\n\nAbertura: Olá! Tudo bem? Gostaria de entender melhor o que sua empresa precisa neste momento.\n\nPergunta de diagnóstico: Qual é a principal prioridade que você deseja resolver?\n\nSe houver objeção: Entendo. Para não tomar seu tempo, posso fazer uma pergunta rápida para verificar se faz sentido retomar essa conversa?\n\nPróximo passo: combinar um retorno ou encerrar o contato conforme a preferência da pessoa.`,
    diagnosis: `CHECKLIST DE DIAGNÓSTICO · ${segmentName}\n\n□ Confirmar objetivo e urgência da demanda.\n□ Entender o processo atual e os principais desafios.\n□ Identificar escopo, responsáveis e critérios de sucesso.\n□ Confirmar recursos, prazos e dependências sem presumir condições.\n□ Registrar próximos passos e informações que ainda precisam de validação.`,
    scope: `MINUTA DE ESCOPO · ${segmentName}\n\nObjetivo: [resultado pretendido, a confirmar]\nEntregáveis: [listar itens incluídos]\nLimites e exclusões: [registrar o que não está incluído]\nResponsabilidades do cliente: [informações e aprovações necessárias]\nPremissas e dependências: [itens a validar]\nPróximos passos: confirmar escopo e condições antes de formalizar.`,
    partner_match: `CONEXÃO NA REDE · ${segmentName}\n\n1. Identifique se a necessidade exige uma especialidade complementar.\n2. Consulte os perfis e serviços publicados na Rede de Parceiros do ERP.\n3. Confirme disponibilidade e adequação antes de apresentar uma indicação.\n4. Peça autorização explícita antes de compartilhar qualquer resumo com um parceiro.`,
    custom: `CONSULTOR IA · ${segmentName}\n\nOrganize a resposta em contexto, opções possíveis, informações que ainda faltam e próximo passo recomendado. Valide dados e condições antes de assumir compromissos.`,
  }
  const agentLabel = aiAgents.find(([key]) => key === agent)?.[1] || aiAgents[1][1]
  const agentInstruction = {
    receptionist: 'Acolha com cordialidade, faça uma pergunta de triagem por vez e encaminhe assuntos técnicos para a equipe. Não solicite dados sensíveis.',
    commercial: 'Entenda objetivo, urgência e critérios de escolha. Não prometa preço, prazo ou resultado que não esteja confirmado.',
    after_sales: 'Confirme se a necessidade foi resolvida, ofereça um próximo passo apropriado e respeite a preferência por não receber novos contatos.',
  }[agent] || ''
  const metadata = [record.stage, record.status, record.temperature].filter(Boolean).join(' · ')
  const suppliedContext = action === 'custom' ? question : context
  const notebookLabels = {
    services_pricing: 'Serviços e preços',
    hours_address: 'Horários e endereço',
    payment_methods: 'Formas de pagamento e convênios',
    rules_limits: 'Regras e limites',
  }
  const notebook = Object.entries(notebookLabels)
    .map(([key, label]) => [label, String(companyNotebook[key] || '').trim()])
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`)
    .join('\n')
  return [
    `Agente selecionado · ${agentLabel}\n${agentInstruction}\n\n`,
    notebook ? `Caderno da Minha Empresa · use somente como referência confirmada\n${notebook}\n\n` : '',
    metadata ? `Registro selecionado · ${metadata}\n` : '',
    suppliedContext ? `Contexto comercial:\n${suppliedContext}\n\n` : '',
    templates[action] || templates.custom,
  ].join('')
}
