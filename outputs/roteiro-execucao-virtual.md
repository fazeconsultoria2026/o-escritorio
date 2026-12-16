# O Escritório — roteiro de execução virtual

**Versão:** 0.2 · **Praça de validação:** Garanhuns/PE · **Horizonte de planejamento:** 12 meses após início da descoberta

Este roteiro organiza o trabalho e os critérios de decisão. Prazos são faixas de planejamento, não promessas: dependem de disponibilidade do fundador, equipe, orçamento, acesso a entrevistados e tecnologia escolhida. Os números financeiros devem ser preenchidos com cotações e compromissos reais antes de uma decisão de investimento.

## Base factual, hipóteses e limites

- **Fato público:** Garanhuns tinha 142.506 pessoas no Censo 2022; a estimativa populacional exibida pelo IBGE é 152.484 em 2026. O PIB municipal de referência publicado é de 2023. A população e o PIB indicam contexto, não quantidade de clientes potenciais nem demanda por software. [IBGE — Garanhuns](https://www.ibge.gov.br/cidades-e-estados?c=2606002)
- **Fonte para dimensionar empresas:** o Mapa de Empresas do Ministério do Empreendedorismo disponibiliza bases mensais com empresas ativas, abertas/fechadas e recortes por município, porte e natureza jurídica. Na etapa de mercado, filtrar Garanhuns e municípios próximos por CNAE e porte, deduplicar estabelecimentos e documentar a data de extração. [Repositório de dados abertos do MEMP](https://www.gov.br/memp/pt-br/acesso-a-informacao/dados-abertos/repositorio-de-dados-abertos)
- **Hipótese ainda não testada:** pequenos negócios locais pagarão por um CRM com implantação e suporte próximos. Não há preço comprovado, taxa de conversão ou projeção de receita validada neste momento.
- **Regra de planejamento:** nenhuma frente recebe contratação de espaço fixo ou equipe permanente antes de ter orçamento, demanda observada e decisão de gate documentada.

## Etapas e portões de decisão

### Etapa 0 — Alinhamento e controle do projeto | 1 semana

**Trabalho:** registrar visão, objetivo de 12 meses, disponibilidade semanal, limite de caixa para descoberta, responsáveis e critérios para interromper ou mudar a hipótese.

**Entregáveis:** este roteiro, registro de decisões, pasta de pesquisa, planilha de hipóteses, lista de organizações candidatas e calendário.

**Gate 0:** fundador define quem executa entrevistas e quanto tempo/dinheiro pode comprometer na descoberta. Não é necessário decidir ainda quanto investir na empresa inteira.

### Etapa 1 — Tamanho e mapa do mercado local | 1–2 semanas

**Trabalho:** obter dados abertos mensais do Mapa de Empresas; filtrar Garanhuns e raio de expansão escolhido; contar matrizes/filiais separadamente; agrupar por CNAE/porte; conferir amostras manualmente; mapear associações, fornecedores de software e canais públicos de empreendedorismo.

**Entregáveis:** tabela de mercado com fonte/data, estimativa de organizações alcançáveis, recorte de concorrentes/substitutos e shortlist de 20 contatos para convite.

**Gate 1:** há um conjunto de negócios alcançável suficiente para a validação? Se os dados de CNAE forem imprecisos, usar diretórios para encontrar nomes, mas não para calcular mercado sem revisão.

### Etapa 2 — Descoberta de problemas e seleção do nicho | 2–3 semanas

**Trabalho:** realizar 12–18 entrevistas usando o kit; observar o fluxo sem receber dados pessoais; pontuar segmentos com matriz; anotar evidências, citações anonimizadas, objeções e ferramentas existentes.

**Entregáveis:** mapa da jornada atual, 3 problemas recorrentes, matriz comparativa e proposta de segmento inicial.

**Gate 2:** ao menos 5 pessoas do mesmo segmento relatam dor parecida com exemplos recentes; pelo menos 3 aceitam avançar para demonstração com preço; problema tem impacto observável e pode ser testado sem lidar com dados sensíveis no MVP. Se não, revisar segmento/problema.

### Etapa 3 — Oferta e preço testados | 1–2 semanas

**Trabalho:** testar três pacotes em conversas reais: CRM configurado; CRM + treinamento/implantação; CRM + serviço operacional assistido. Explicitar mensalidade, implantação, limites, suporte, prazo de piloto e dados tratados. Perguntar quem decide e qual orçamento existe.

**Entregáveis:** ficha de oferta, tabela de preço testada, objeções, custo de implantação observado e minuta simples de proposta para revisão profissional.

**Gate 3:** buscar três compromissos concretos para piloto pago ou documento de intenção com decisor, preço e prazo. Interesse verbal sem próximo passo não valida receita.

### Etapa 4 — Especificação e protótipo validado | 2–3 semanas

**Trabalho:** desenhar fluxos de onboarding, cadastro de lead, funil, tarefa, proposta, cobrança registrada e relatório. Testar com 5 usuários; observar onde travam. Definir acesso multiempresa, exportação e registros de auditoria desde o início.

**Entregáveis:** mapa de telas, histórias de usuário, modelo de dados, permissões, critérios de aceite, backlog priorizado e arquitetura de integrações.

**Gate 4:** usuários conseguem completar as tarefas principais no protótipo sem explicação excessiva; escopo do piloto cabe no prazo/capacidade e o limite de dados está documentado.

### Etapa 5 — MVP implementado | planejamento de 6–12 semanas

**Base do MVP:** organizações e usuários; permissões; contatos e empresas; funil configurável; tarefas/lembretes; histórico de atividade; painel simples; importação/exportação controlada; registros de consentimento quando aplicável; trilha de auditoria e procedimento de backup.

**Pacote vertical inicial:** um funil e modelos de campos/tarefas para o nicho escolhido. Evitar prontuário, conteúdo processual, escrituração, folha, emissão fiscal e execução autônoma por IA no primeiro piloto.

**Integrações:** começar com uma matriz: sistema usado pelo cliente, necessidade, API/importação disponível, custo, dependência, risco e plano de saída. Usar integração oficial onde exista; não automatizar acesso contrário aos termos de plataformas.

**Entregáveis:** ambiente de demonstração, ambiente de piloto, manual curto, rotina de suporte, plano de recuperação, termos e política revisados por profissional competente.

**Gate 5:** segurança básica e isolamento por organização revisados; exportação/importação testada; nenhum defeito crítico no fluxo do piloto; contratos e responsabilidades de tratamento definidos antes de inserir dados reais.

### Etapa 6 — Piloto acompanhado | 6–8 semanas

**Escopo:** 3–5 organizações do mesmo nicho, objetivos acordados e reuniões semanais. Comparar linha de base e resultado; documentar solicitações que se repetem vs. customizações isoladas.

**Métricas:** ativação (usuários que completam ação principal), uso semanal, leads sem próxima ação, tempo até primeiro retorno, tarefas vencidas, conversão de oportunidades, tempo de implantação, chamados por organização e intenção/renovação paga.

**Gate 6:** avançar se pelo menos 3 pilotos usam o sistema semanalmente, o problema melhora em métrica acordada, ao menos 2 renovam/pagam o próximo ciclo, o suporte é sustentável e não há pendência grave de segurança. Os limites finais devem ser acordados antes do piloto.

### Etapa 7 — Produto repetível e rede | meses 4–9

Adicionar configurações de um segundo segmento somente se o núcleo se reutilizar. Testar diretório de parceiros manualmente: solicitação, aceite, prazo de resposta, qualidade e recorrência. Registrar consentimento antes de publicar perfil. Monetização de indicação só depois de provar transações e definir regras transparentes.

**Gate 7:** medir margem de contribuição por cliente, custo de implantação, retenção e solicitações da rede atendidas; pausar módulo com baixa adoção ou suporte desproporcional.

### Etapa 8 — Espaço físico e replicação | meses 9–12 ou depois

Antes de alugar ou reformar: testar reservas em espaços de terceiros, mapear demanda e horários, calcular ocupação de equilíbrio, custos de pessoal, manutenção, seguro, acessibilidade e sazonalidade. Franquia/filial só entra em estudo após processos, suporte e economia unitária replicáveis em uma operação piloto.

**Gate 8:** investimento fixo só com pré-reservas/uso observado, cenário de caixa conservador, capital de giro e análise local de imóvel/licenças.

## Arquitetura de produto a preservar

1. **Núcleo compartilhado:** organização, unidade, usuário, papel, contato, atividade, tarefa, negócio/oportunidade e serviço.
2. **Configuração, não bifurcação:** cada pacote vertical define funil, campos e templates por configuração, evitando cópias independentes do CRM.
3. **Separação de dados:** `organization_id` em registros empresariais; acesso por organização e papel; nenhuma consulta de rede atravessa cliente privado.
4. **Extensões por integração:** adaptadores desacoplados, registro de falhas, limites e possibilidade de exportar os dados.
5. **IA assistiva em etapa posterior:** resumo/classificação/sugestão, fonte visível, revisão humana e log; sem decisão profissional autônoma.

## Segurança e privacidade desde o protótipo

Incluir minimização de dados, papéis e permissões, autenticação adequada, cópias de segurança, trilha de auditoria, procedimento para incidentes, canal para titulares, contratos com fornecedores e revisão de retenção. A ANPD publica guia e checklist de segurança para agentes de pequeno porte; usar como insumo, sem tratar o checklist como parecer jurídico ou certificação. [Guia da ANPD](https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/guia-orientativo-sobre-seguranca-da-informacao-para-agentes-de-tratamento-de-pequeno-porte) · [Resolução CD/ANPD nº 2/2022](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022)

## Custos a levantar antes do orçamento

| Rubrica | Como obter valor real |
|---|---|
| Descoberta e vendas | Horas do fundador/equipe, deslocamento e material; registrar custo de oportunidade |
| Desenvolvimento | Estimar backlog com responsável técnico; separar implantação inicial e manutenção mensal |
| Infraestrutura | Cotar hospedagem, banco de dados, backups, logs, e-mail, domínio e monitoramento para volume inicial |
| Integrações | Validar API, licença, provedor, limites e custo por mensagem/transação antes de prometer |
| Segurança e privacidade | Horas técnicas e revisão profissional de contratos, controles e políticas |
| Implantação e suporte | Medir horas por cliente no piloto e multiplicar por custo/hora carregado |
| Comercial | Canal, comissão, eventos, deslocamento e tempo até receber |
| Espaço físico | Apenas após piloto: aluguel, condomínio, reforma, mobiliário, equipamentos, internet, equipe, licenças e capital de giro |

## Cadência de gestão

- Reunião semanal de 30 minutos: evidências, entregáveis, bloqueios, caixa e decisões pendentes.
- Revisão quinzenal: mover itens no backlog por valor observado e esforço; registrar mudanças de hipótese.
- Cada decisão: data, decisão, evidência, responsável, consequência e condição de revisão.
- Relatório mensal: entrevistas, leads qualificados, pilotos, métricas de uso, receita recebida, custos comprometidos, riscos e próximo gate.

## O que ainda não sabemos

Segmento vencedor, preço, custo de aquisição, taxa de conversão, churn, custo de suporte, stack final, interesse em espaço físico e liquidez da rede. A calculadora em separado ajuda a testar relações entre variáveis, mas precisa ser preenchida com evidência antes de virar previsão de caixa.

