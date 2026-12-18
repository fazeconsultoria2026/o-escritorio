# CONTEXTO_PROJETO.md — Ecossistema "O Escritório"

## 1. Visão Geral do Negócio
- Nome: O Escritório — Super Plataforma Gerencial e Ecossistema Empresarial.
- Cidade Piloto de Lançamento: Garanhuns / PE (futura expansão via franquias ou filiais).
- Conceito ("Cooperativa de Operações"): Plataforma que conecta empresas consolidadas, negócios em crescimento e empreendedores iniciantes. Quem contrata serviços também pode oferecer seus próprios produtos/serviços como parceiro no ecossistema. Se uma demanda não for resolvida dentro da rede, a plataforma busca soluções externas.
- Frentes do Ecossistema:
  1. Software (Super ERP + CRMs Segmentados): Base única multiempresa (multitenant) com núcleo compartilhado (contatos, tarefas, agenda, financeiro, equipe) + funis e campos personalizados por segmento.
  2. Serviços BPO / Terceirização: Secretárias remotas, captação e funil de leads, pós-venda, cobranças, jurídico, contabilidade, endereço fiscal, papelaria e treinamentos.
  3. Espaço Físico: Coworking com cafeteria (aberta ao público), salas de reunião, mesas privativas e estúdio de podcast (reservas avulsas ou inclusas nos planos).

## 2. Segmentos Atendidos (18 predefinidos + customizável)
- Serviços e consultoria, Clínicas e consultórios, Advocacia e jurídico, Contabilidade e BPO, Comércio e varejo, Energia solar, Corretagem de imóveis, Venda de veículos, Barbearia, Salão de beleza, Motoristas e transporte, Indústria, Veterinário, Pet shop, Web design, Desenvolvimento de software, Análises clínicas, Músicos e eventos, além da opção "Outro segmento (cadastrar novo)".

## 3. O que já foi implementado no Código e Banco
- Acesso e Multiempresa: Cadastro, login, recuperação de senha, criação e alternância entre organizações, papéis e permissões.
- CRM Segmentado: Cadastro de contatos (com controle de consentimento LGPD), oportunidades vinculadas a contatos, etapas de funil e campos específicos por segmento, movimentação entre etapas, encerramento (ganho/perdido com motivo) e tarefas de acompanhamento com prazo e responsável.
- Financeiro Básico: Contas a pagar e a receber manuais, vinculação com oportunidades ganhas ("Preparar cobrança") e baixa manual.
- Equipe e Convites: Geração e aceite de convites por código.
- Rede de Parceiros: Perfil público da empresa, catálogo de serviços e envio/aceite/recusa de pedidos entre organizações.
- Espaços Físicos: Cadastro de salas, mesas e estúdio de podcast, com agenda e bloqueio de conflito de horários.
- Painel Gerencial: Visão geral com indicadores do funil, checklist de primeiros passos e quadro de pendências operacionais.

## 4. Bug Atual e Próximas Etapas
- Bug Imediato: Erro no carregamento da equipe "Could not find a relationship between 'organization_memberships' and 'user_profiles' in the schema cache", causado pela ausência de uma chave estrangeira entre as tabelas. O código agora aponta para a relação nomeada; falta executar o SQL de correção no Supabase e recarregar o cache do schema.
- Próximas Etapas:
  1. Executar no Supabase o SQL que cria a chave estrangeira entre organization_memberships e user_profiles.
  2. Concluir a estabilização do ERP (LGPD, regras de cobrança/reservas e backup no plano gratuito).
  3. Avançar para captação/prospecção de leads, matching de parceiros e estruturação da operação piloto em Garanhuns/PE.
