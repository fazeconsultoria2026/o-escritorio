# O Escritório — especificação funcional e cenário de piloto

**Versão:** 0.1 · **Data:** 15/12/2026 · **Natureza:** proposta funcional; não é software de produção nem previsão comercial

## Entendimento do projeto

O Escritório será uma plataforma multiempresa com serviços operacionais e uma rede de parceiros. O produto deve gerenciar rotinas internas de cada associado e, com consentimento, permitir que necessidades sejam atendidas por fornecedores dentro ou fora do ecossistema. Cada organização controla seus dados e suas permissões. A experiência combina funcionalidades gerais com pacotes configurados para cada segmento.

O plano passa a avançar em três trilhas conectadas:

1. **Produto e implementação:** especificação, protótipo e desenvolvimento por módulos.
2. **Abertura de mercado:** lista qualificada, abordagem, ofertas, conversão e retenção.
3. **Operação do ecossistema:** implantação, suporte, serviços, parceiros, qualidade e, depois, espaços físicos.

## Princípios de implementação

- Uma plataforma compartilhada com módulos ativáveis por plano e segmento.
- Um CRM configurável; os CRMs verticais são modelos de dados, etapas, automações e painéis, não cópias independentes do sistema.
- Isolamento por organização como regra padrão. Nenhum dado operacional de uma empresa é compartilhado com outra por padrão.
- Diretório de parceiros separado dos dados dos clientes. Publicar somente perfis e ofertas escolhidos pelo parceiro; encaminhar uma necessidade específica apenas após autorização do solicitante.
- Importar e exportar dados; não prender o cliente a uma integração proprietária.
- IA auxilia a equipe; ações externas, financeiras e profissionais exigem validação humana conforme o risco.

## Perfis e papéis

| Perfil | Acesso inicial |
|---|---|
| Administrador O Escritório | Configura catálogo, planos, unidades próprias, equipe central e indicadores agregados de operação; não acessa conteúdo privado do cliente sem finalidade e permissão autorizadas |
| Administrador do associado | Gerencia usuários, permissões, funis, serviços, configurações e dados da própria organização |
| Equipe do associado | Acessa apenas funções e registros permitidos pelo administrador da organização |
| Parceiro | Gerencia seu próprio perfil, ofertas, disponibilidade, solicitações recebidas e estado de atendimento |
| Cliente final do associado | Não é usuário do ecossistema por padrão; recebe formulários, mensagens ou portal somente quando ativados pelo associado |
| Secretaria/operador terceirizado | Acesso delegado por cliente, finalidade, módulo e prazo definidos; ações registradas em auditoria |

## Núcleo funcional da plataforma

### 1. Organizações, planos e unidades

Cadastro de organização, CNPJ opcional até a contratação, segmento, unidades, plano, módulos ativos, responsável, status de implantação e limites. Uma conta de usuário pode participar de mais de uma organização com permissões diferentes.

### 2. Identidade, acesso e auditoria

Autenticação, convites, recuperação de acesso, papéis, permissões por módulo, revogação, log de eventos, histórico de alteração e registro de acesso delegado. Dados de demonstração separados de dados de produção.

### 3. CRM universal

- Contatos e organizações relacionadas; origem e consentimento de contato.
- Funis por equipe/segmento, etapas editáveis, responsável, prioridade, valor e próxima ação.
- Histórico de interações, tarefas, lembretes e anexos com restrição de acesso.
- Formulários de entrada, classificação e atribuição de lead.
- Propostas/serviços ligados à oportunidade; motivo de ganho/perda.
- Relatórios de entrada, velocidade de resposta, conversão e oportunidades sem próxima ação.

### 4. Rotinas e atendimento

Caixa de tarefas, agenda, fila de solicitações, templates de resposta, SLA interno e escalonamento. Integração com e-mail, calendário e mensageria é opcional, depende de provedor e consentimentos e será priorizada após entrevistas. O MVP pode começar com registro manual e importação de contatos.

### 5. Serviços, propostas e cobranças

Catálogo de serviços, escopo, preço, proposta, status de aceite, entrega, renovação e registro de cobrança. Na primeira versão, o módulo acompanha status e vencimentos; não substitui contabilidade, emissão fiscal nem instituição de pagamento.

### 6. Diretório e correspondência de parceiros

Perfis publicados voluntariamente, categoria, área atendida, capacidade, credenciais declaradas, disponibilidade e avaliações verificadas. Solicitação de conexão mostra ao parceiro apenas os dados autorizados. A equipe pode fazer correspondência manual no piloto e registrar motivo, tempo de resposta, aceite, contratação, conclusão e avaliação.

### 7. Painel gerencial

Indicadores da própria organização: leads por origem/etapa, tarefas vencidas, propostas abertas, renovações, cobranças registradas e serviços entregues. A operação central vê indicadores agregados necessários para suporte e faturamento; não deve usar isso para expor o desempenho de um cliente a outro.

## Pacotes verticais: o que muda e o que é compartilhado

| Segmento | Fluxo configurado no CRM | Campos/templates iniciais | Limite do piloto |
|---|---|---|---|
| Clínicas e consultórios | Novo contato → triagem administrativa → agendamento solicitado → confirmação → comparecimento/retorno administrativo | Especialidade geral, canal, responsável, data solicitada, status de confirmação | Sem prontuário, diagnóstico, resultado, informação clínica ou dado sensível no MVP |
| Advocacia | Novo contato → área de interesse → consulta administrativa → proposta → contratação → onboarding de documentos | Área declarada, canal, responsável, prazo de retorno e checklist administrativo | Sem aconselhamento automatizado, análise de mérito, conteúdo de processo ou documentos confidenciais no CRM genérico |
| Contabilidade | Lead → diagnóstico comercial → proposta → contratação → onboarding → solicitações recorrentes | Tipo de empresa, regime informado pelo cliente, checklist, competência e status de solicitação | Sistema acompanha relacionamento; não faz escrituração, cálculo tributário nem folha |
| Comércio | Contato/oportunidade → orçamento → pedido confirmado → separação/entrega → pós-venda | Produto/serviço, origem, valor, prazo, status, retorno | Sem estoque/fiscal integral na versão inicial; avaliar integração com ERP existente |
| Consultoria e serviços B2B | Lead → reunião → diagnóstico → proposta → contrato → entrega → renovação | Serviço, escopo, decisor, etapa, próxima reunião, marco e renovação | Primeiro candidato a fluxo de teste de baixo risco de dado sensível |
| Energia solar | Lead → qualificação → visita técnica → proposta → aprovação → instalação → homologação/retorno | Tipo de imóvel, conta/consumo declarado, responsável, visita, etapa técnica | Dados de consumo e localização com acesso restrito; não substitui projeto/engenharia ou conformidade técnica |

Os campos verticais são configuráveis. A plataforma registra definições do segmento e pode exportá-las. Não cria tabela/ambiente acessível por outras organizações sem controle.

## Fluxo completo de uma demanda no ecossistema

1. A organização registra uma necessidade, categoria, prazo e resultado desejado.
2. O sistema oferece primeiro recursos internos e fornecedores já contratados pelo próprio cliente.
3. Se ele optar por buscar parceiro, seleciona quais informações serão compartilhadas.
4. A correspondência sugere parceiros por serviço, região, disponibilidade e compatibilidade; no piloto uma pessoa revisa a indicação.
5. O parceiro aceita ou recusa; o sistema registra horário, motivo e prazo esperado.
6. O solicitante decide se contrata diretamente; contrato, preço e pagamento ficam explícitos entre as partes.
7. Ao fim, solicitante e parceiro registram conclusão e avaliação; disputas são encaminhadas à equipe de operação.
8. Dados do atendimento não são reutilizados para treinar IA nem divulgados a outros membros sem base legal, configuração, consentimento e revisão apropriada.

## Agentes de IA: fases e permissões

### Fase inicial — assistência interna, sem autonomia externa

- **Assistente de implantação:** converte respostas de onboarding em checklist e configuração sugerida, revisada pelo operador.
- **Assistente de CRM:** resume histórico, identifica campo ausente e sugere próxima ação com fonte visível.
- **Assistente de atendimento:** classifica fila e prepara rascunho usando conteúdo aprovado pela organização.
- **Assistente de rede:** sugere categorias de parceiro conforme demanda e localização autorizadas; não envia dados a parceiros.

### Fases posteriores, condicionadas a validação

- Triagem/secretaria com atendimento ao público por canal contratado, limite de escopo, identificação de que é assistente e opção de transferir para humano.
- Cobrança com lembrete pré-aprovado, registro e escalonamento; nunca renegocia ou executa pagamento sem autorização.
- Rotina vertical com conhecimento de conteúdo aprovado por profissional responsável; sem aconselhamento médico, jurídico, contábil ou de engenharia autônomo.

Cada ação de IA precisa de organização, usuário responsável, finalidade, entrada, saída, modelo/fornecedor, confirmação humana quando necessária e log. Dados entre empresas nunca entram em contexto de outra empresa.

## Cenário de abertura de mercado: 90 dias

**Este é um cenário para planejar capacidade; as conversões abaixo são premissas de teste, não taxas observadas.** Use o [Kit de descoberta](kit-descoberta-garanhuns.md) e o [Simulador Financeiro](simulador-financeiro-o-escritorio.html) para substituir premissas pelos resultados de campo.

| Fase | Atividade | Hipótese de volume | Resultado a observar |
|---|---|---:|---|
| Dias 1–15 | Selecionar lista e convite personalizado | 40 organizações, 5 segmentos | Taxa de contato válido e de aceite da conversa |
| Dias 16–35 | Entrevistas de problema | 12–18 entrevistas | Dores repetidas, ferramentas, urgência, decisor e orçamento |
| Dias 36–50 | Demonstração e oferta, focando um segmento | 8 demonstrações como hipótese operacional | Uso do protótipo, objeções e solicitação de proposta |
| Dias 51–65 | Proposta de piloto com escopo e preço | 4 propostas como hipótese | Compromissos com preço, decisor e data |
| Dias 66–90 | Pilotar e revisar | 3–5 organizações, se houver aceite | Ativação, uso semanal, resultado, custo de suporte e renovação |

### Funil numérico de planejamento

Dos 40 nomes, planejar para 24 contatos válidos, 15 entrevistas, 8 demonstrações, 4 propostas e 3 pilotos pagos. Esse exemplo supõe 60%, 63%, 53%, 50% e 75% de passagem entre etapas, respectivamente. Nenhuma dessas taxas é dado local; medir as taxas reais a cada semana. Se contato ou entrevista ficar abaixo do plano, revisar origem, mensagem e público antes de aumentar volume.

### Oferta de entrada para testar

**Piloto de CRM e rotina comercial:** configuração de um funil, importação assistida limitada, treinamento, revisão semanal e painel com até 3 indicadores. Duração a negociar (sugestão 6 semanas); preço mostrado antes da contratação; delimitar número de usuários, suporte, exportação e o que fica fora do escopo. Uma mensalidade de referência pode ser testada em bandas de preço; não prometer pacote final sem custos de suporte medidos.

### Captação dos primeiros parceiros

Começar com 8–12 entrevistas de fornecedores (contabilidade, marketing, tecnologia, treinamento, endereço fiscal e serviços profissionais). Recrutar 3–5 parceiros para uma rodada manual; definir categoria, área, capacidade, resposta em prazo acordado, critérios de qualidade, remuneração/ausência de remuneração, conflito de interesse e processo de reclamação. Não anunciar “rede completa” antes de medir cobertura real.

## Operação de cada cliente no piloto

1. **Pré-venda:** qualificar problema, segmento, decisor, sistema atual, volume, dados envolvidos e critérios de sucesso.
2. **Proposta:** módulos e serviços separados, limites, preço, implantação, suporte, integrações, responsabilidades de dados e saída.
3. **Onboarding:** contrato/termos, conta da organização, administradores, mapa de permissões, configuração e plano de importação.
4. **Ativação:** equipe recebe treinamento com dados fictícios; só depois de acesso e controles revisados, habilitar os dados mínimos aprovados pelo cliente.
5. **Uso assistido:** acompanhamento semanal, registro de chamados e decisões de customização.
6. **Revisão de valor:** comparar indicador de linha de base com o do piloto; buscar confirmação de usuário e decisor.
7. **Renovação/saída:** explicar preço recorrente e exportar os dados em formato acordado; desativar acessos e aplicar retenção/exclusão definida.

## Métricas mínimas do produto e do negócio

| Tema | Métrica | Pergunta respondida |
|---|---|---|
| Aquisição | contatos válidos, reuniões e custo/horas por oportunidade | Conseguimos chegar a decisores? |
| Venda | propostas, pilotos pagos, conversão e tempo de ciclo | A dor gera compromisso de compra? |
| Implantação | horas até primeira ação de valor e customização por cliente | O produto pode ser entregue repetidamente? |
| Uso | usuários ativos semanais e leads com próxima ação | A equipe usa o fluxo principal? |
| Resultado | tempo de resposta, conversão ou retrabalho, conforme o segmento | A solução melhora algo que importa? |
| Economia unitária | receita líquida, suporte, implantação, infraestrutura e margem por conta | Cada cliente contribui para pagar a operação? |
| Ecossistema | solicitações aceitas, atendidas, prazo e repetição | A rede resolve necessidades reais? |
| Confiança | incidentes, acessos indevidos, exportações e reclamações | Controles e suporte são suficientes? |

## Backlog recomendado para a primeira versão

### Must have (piloto)

- Organização, usuários, papéis e isolamento entre empresas.
- Contato, lead, funil configurável, próxima ação, tarefa e histórico.
- Importação/exportação simples, com prévia e confirmação antes de gravar.
- Painel por organização e relatórios básicos.
- Configuração de template vertical e trilha de alteração.
- Diretório de parceiros publicado voluntariamente e fluxo manual de solicitação com autorização.
- Registro de suporte, configuração e status de implantação.

### Depois da validação

- Integração oficial com calendário, mensageria, pagamentos e ERPs verticais que clientes priorizarem.
- Assinatura/plano automatizado, reservas de salas e portal externo.
- Correspondência automatizada de fornecedores, avaliações e gestão de comissão.
- Assistentes IA voltados a público externo.
- Aplicações móveis nativas, BI avançado e filiais/franquias.

### Não construir ainda

ERP fiscal, prontuário eletrônico, sistema processual, escrituração contábil, folha, gateway de pagamento, marketplace com custódia, recomendações autônomas ou infraestrutura própria de IA. Integrar ou contratar sistemas especializados depois de confirmar necessidade, requisitos, custos e responsabilidades.

## Decisões pendentes para a especificação técnica

Stack e hospedagem; login/MFA; banco de dados; política de tenant; armazenamento de anexos; trilha de auditoria; backup e recuperação; modelo de integração; cobrança; monitoramento; ambiente de teste/produção; controle de versões; política de retenção; contratos e termos. Escolher esses itens depois do escopo e de avaliar a plataforma de desenvolvimento escolhida, custo e portabilidade. O protótipo existente é visual e seus dados são fictícios; ainda não implementa autenticação, persistência, isolamento ou integrações.

