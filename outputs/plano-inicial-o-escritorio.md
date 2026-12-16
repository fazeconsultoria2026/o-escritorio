# O Escritório — plano inicial de produto e validação

**Versão:** 0.1 · **Mercado piloto:** Garanhuns/PE · **Status:** hipótese de trabalho

## Tese do produto

O Escritório conecta gestão digital, serviços especializados e uma rede local de parceiros. A plataforma começa resolvendo rotinas comerciais e operacionais que se repetem entre pequenos negócios; configurações por segmento acrescentam etapas, campos, formulários e indicadores próprios. A rede de soluções e os espaços físicos entram em etapas posteriores, após validação da demanda.

## Público inicial — hipótese para validar

Começar por negócios de serviços profissionais com atendimento recorrente e processos comerciais que hoje dependem de planilhas, WhatsApp e controles dispersos. Grupos para entrevistar em Garanhuns:

1. Clínicas e consultórios (agenda, confirmação, retorno e relacionamento; sem prontuário clínico no MVP).
2. Escritórios contábeis (prospecção, onboarding, documentos e acompanhamento de solicitações).
3. Escritórios de advocacia (captação, triagem administrativa, etapas de atendimento e tarefas; sem aconselhamento jurídico automatizado).
4. Consultorias e prestadores B2B (leads, propostas, entregas e renovação).

**Critério de escolha do primeiro nicho:** frequência e custo da dor, acesso a decisores, disposição para pagar por piloto, facilidade de implantação e risco/regulação. Não escolher pelo tamanho aparente do mercado sem entrevistas.

## MVP proposto

### Núcleo comum

- Organizações (tenants), filiais, usuários, papéis e permissões.
- Contatos e empresas, origem do lead, consentimento e histórico de interações.
- CRM: funis configuráveis, etapas, responsável, valor estimado, próxima ação e motivo de perda.
- Tarefas, agenda e lembretes; notas e anexos com controle de acesso.
- Serviços e propostas; registro de cobrança e status, sem substituir contabilidade ou meios de pagamento.
- Painel de atividade e indicadores por empresa.
- Diretório de parceiros com categorias, região, disponibilidade e pedido de contato.

### Configurações de segmento

Cada pacote configura o núcleo por metadados: etapas do funil, campos extras, modelos de tarefa, formulários, mensagens, automações e indicadores. Registros sempre incluem `organization_id`, `branch_id` quando aplicável e `segment_id`. Dados de uma empresa nunca ficam visíveis a outra por padrão. O diretório compartilha somente dados publicados voluntariamente pelo parceiro; dados de clientes e operações não alimentam recomendações entre empresas sem autorização explícita.

### Fora do primeiro MVP

Prontuário clínico, gestão processual jurídica, escrituração contábil, folha, emissão fiscal, contabilidade automática, pagamentos, marketplace transacional, agente de IA com autonomia sobre decisões e operação física própria. Primeiro validar os fluxos comerciais/administrativos e integrar ferramentas consolidadas onde couber.

## Arquitetura conceitual

1. **Plataforma base:** identidade, organizações, permissões, auditoria, configurações, notificações.
2. **Aplicações comuns:** CRM, tarefas, agenda, catálogo, propostas, cobrança e relatórios.
3. **Pacotes verticais:** clínica, jurídico, contábil, comércio, serviços, energia solar e profissional liberal.
4. **Integrações:** e-mail/calendário, WhatsApp por provedor oficial, pagamentos e sistemas verticais, avaliados conforme demanda e viabilidade.
5. **IA assistiva:** resumo, classificação, busca e sugestão de próxima ação com revisão humana, trilha de auditoria e limites por perfil.

## Plano de trabalho no campo virtual

### Etapa 1 — Descoberta (2 semanas de trabalho)

- Listar 20 organizações-alvo e conduzir pelo menos 12 entrevistas com decisores e usuários.
- Documentar processo atual, ferramentas, retrabalho, custo da dor e decisão de compra.
- Testar três ofertas: CRM configurado; CRM + implantação/treinamento; atendimento operacional + CRM.
- Registrar evidências e separar respostas observadas de suposições.

### Etapa 2 — Especificação e protótipo

- Escolher um segmento inicial com uma pontuação comparável.
- Validar protótipo navegável e fluxos com 5 usuários.
- Definir entidades, regras de acesso, importação de dados, integrações e critérios de aceite.

### Etapa 3 — Piloto pago

- Implantar em 3–5 negócios, com acompanhamento semanal.
- Medir ativação, uso semanal, leads acompanhados, tempo para primeira resposta, conversão, tarefas vencidas, retenção e suporte necessário.
- Só expandir quando houver uso recorrente, resultado percebido e economia de implantação compatível com a receita.

### Etapa 4 — Rede e operação física

- Publicar diretório de parceiros com adesão voluntária, regras de qualidade e avaliação.
- Testar reservas e benefícios de espaços com parceiros ou locação por demanda antes de assumir custos fixos de imóvel e equipamentos.

## Modelo de receita para simular

- Assinatura por organização e faixas de usuários/módulos.
- Taxa de implantação, migração e treinamento.
- Serviços terceirizados ou consultoria contratados separadamente.
- Futuramente: comissão transparente por indicação/contratação entre parceiros e receita de reservas.

Simular cenários conservador, base e acelerado com: organizações pagantes, receita média por conta, conversão de piloto, cancelamento, custo de suporte, implantação, software, equipe, aquisição, tributos e custos físicos. Não tratar comissão ou ocupação de espaços como receita comprovada antes de testar.

## Riscos e controles de desenho

- **Escopo excessivo:** priorizar um nicho e um fluxo completo antes dos demais.
- **Privacidade e segregação:** isolamento por organização, mínimo acesso, auditoria, consentimento e política de retenção desde o desenho.
- **Dados sensíveis/regulados:** evitar prontuário e conteúdo jurídico/contábil especializado no MVP; mapear requisitos antes de cada pacote.
- **Dependência de integrações:** escolher conectores por evidência de uso e custo; manter exportação de dados.
- **IA incorreta:** manter revisão humana, registrar origem e permitir correção; não automatizar aconselhamento profissional.
- **Rede sem liquidez:** medir solicitações atendidas e prazo de resposta, não apenas número de parceiros cadastrados.

## Decisões que a descoberta precisa produzir

1. Nicho e persona de entrada.
2. Problema prioritário e resultado prometido.
3. Faixa de preço testada e formato de implantação.
4. Funções indispensáveis para piloto e integrações necessárias.
5. Regras de dados, permissões e limites de IA.
6. Critérios objetivos para ampliar o piloto e iniciar a frente física.

## Registro de hipóteses

| Hipótese | Como validar | Evidência para avançar |
|---|---|---|
| Negócios locais têm CRM/rotinas comerciais desorganizadas | Entrevistas e observação do processo | Dor frequente, responsável identificado e impacto quantificado |
| Pagariam por CRM mais implantação local | Oferta de piloto com preço real | Pelo menos 3 pilotos pagos ou compromisso comercial equivalente |
| Configuração vertical reduz tempo de implantação | Prototipar dois funis e medir configuração | Reuso da base com pouca customização de código |
| Parceiros valorizam indicações qualificadas | Teste manual do diretório | Solicitações atendidas e repetição de uso |
| Espaço físico amplia retenção e receita | Pré-reservas/uso em espaço parceiro | Ocupação e margem observadas antes de investimento fixo |

