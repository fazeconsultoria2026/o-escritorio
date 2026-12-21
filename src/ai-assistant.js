export const aiActions = [
  ['proposal', 'Proposta Comercial Personalizada'],
  ['objections', 'Roteiro de Abordagem e Quebra de Objeções'],
  ['diagnosis', 'Checklist Operacional / Diagnóstico'],
  ['scope', 'Minuta / Resumo de Escopo'],
  ['partner_match', 'Sugestão de Conexão na Rede de Parceiros'],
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

export function createLocalAiFallback({ action, segmentName, context = '', question = '', record = {} }) {
  const templates = {
    proposal: `PROPOSTA COMERCIAL · ${segmentName}\n\nOlá! Podemos ajudar sua empresa com uma solução alinhada às necessidades do segmento de ${segmentName.toLowerCase()}.\n\nObjetivo: [descrever o objetivo validado na conversa]\nEscopo inicial: [confirmar serviços e entregáveis]\nBenefícios esperados: [registrar benefícios realistas, sem promessas]\nPróximos passos: entender o cenário, validar o escopo e apresentar as condições comerciais.\n\nConfirme dados, valores, prazos e disponibilidade antes de enviar.`,
    objections: `ROTEIRO DE ABORDAGEM · ${segmentName}\n\nAbertura: Olá! Tudo bem? Gostaria de entender melhor o que sua empresa precisa neste momento.\n\nPergunta de diagnóstico: Qual é a principal prioridade que você deseja resolver?\n\nSe houver objeção: Entendo. Para não tomar seu tempo, posso fazer uma pergunta rápida para verificar se faz sentido retomar essa conversa?\n\nPróximo passo: combinar um retorno ou encerrar o contato conforme a preferência da pessoa.`,
    diagnosis: `CHECKLIST DE DIAGNÓSTICO · ${segmentName}\n\n□ Confirmar objetivo e urgência da demanda.\n□ Entender o processo atual e os principais desafios.\n□ Identificar escopo, responsáveis e critérios de sucesso.\n□ Confirmar recursos, prazos e dependências sem presumir condições.\n□ Registrar próximos passos e informações que ainda precisam de validação.`,
    scope: `MINUTA DE ESCOPO · ${segmentName}\n\nObjetivo: [resultado pretendido, a confirmar]\nEntregáveis: [listar itens incluídos]\nLimites e exclusões: [registrar o que não está incluído]\nResponsabilidades do cliente: [informações e aprovações necessárias]\nPremissas e dependências: [itens a validar]\nPróximos passos: confirmar escopo e condições antes de formalizar.`,
    partner_match: `CONEXÃO NA REDE · ${segmentName}\n\n1. Identifique se a necessidade exige uma especialidade complementar.\n2. Consulte os perfis e serviços publicados na Rede de Parceiros do ERP.\n3. Confirme disponibilidade e adequação antes de apresentar uma indicação.\n4. Peça autorização explícita antes de compartilhar qualquer resumo com um parceiro.`,
    custom: `CONSULTOR IA · ${segmentName}\n\nOrganize a resposta em contexto, opções possíveis, informações que ainda faltam e próximo passo recomendado. Valide dados e condições antes de assumir compromissos.`,
  }
  const metadata = [record.stage, record.status, record.temperature].filter(Boolean).join(' · ')
  const suppliedContext = action === 'custom' ? question : context
  return [
    metadata ? `Registro selecionado · ${metadata}\n` : '',
    suppliedContext ? `Contexto comercial:\n${suppliedContext}\n\n` : '',
    templates[action] || templates.custom,
  ].join('')
}
