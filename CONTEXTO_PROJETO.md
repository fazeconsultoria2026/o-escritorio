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
- Acesso e Multiempresa: Cadastro, login, recuperação de senha, criação e alternância entre organizações, papéis e permissões. O fluxo de login e a conexão com o banco existente foram validados anteriormente.
- CRM Segmentado: Cadastro de contatos (com controle de consentimento LGPD), oportunidades vinculadas a contatos, etapas de funil e campos específicos por segmento, movimentação entre etapas, encerramento (ganho/perdido com motivo) e tarefas de acompanhamento com prazo e responsável.
- Financeiro Básico: Contas a pagar e a receber manuais, vinculação com oportunidades ganhas ("Preparar cobrança") e baixa manual.
- Equipe e Convites: Geração e aceite de convites por código.
- Rede de Parceiros: Perfil público da empresa, catálogo de serviços e envio/aceite/recusa de pedidos entre organizações.
- Espaços Físicos: Cadastro de salas, mesas e estúdio de podcast, com agenda e bloqueio de conflito de horários.
- Painel Gerencial: Visão geral com indicadores do funil, checklist de primeiros passos e quadro de pendências operacionais.
- Captação e Prospecção de Leads: módulo implementado na aplicação com cadastro individual e em lote (lista/CSV), filtros, indicadores, abordagem pelo WhatsApp, conversão em contato/oportunidade com confirmação de consentimento e encaminhamento autorizado à rede de parceiros.

## 4. Estado do Banco e Próximas Etapas
- A migration `20261218170300_lead_capture_prospecting.sql` cria a tabela de leads, as políticas RLS por organização e as funções transacionais para conversão e encaminhamento. O arquivo inclui o recarregamento do cache de schema do PostgREST.
- A migration de leads ainda precisa ser executada no SQL Editor do Supabase. Até essa execução, as operações do módulo não foram validadas contra a tabela de leads na nuvem.
- Próximas Etapas:
  1. Executar a migration de leads no SQL Editor do Supabase e confirmar que ela terminou sem erros.
  2. Testar no ambiente conectado ao Supabase o cadastro, a importação, a conversão com consentimento e o encaminhamento autorizado.
  3. Concluir a estabilização do ERP (LGPD, regras de cobrança/reservas e backup no plano gratuito) e estruturar a operação piloto em Garanhuns/PE.
