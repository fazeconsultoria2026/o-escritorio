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
- Captação Pública de Leads: página sem login com formulário responsivo, origem selecionável pelo link, consentimento registrado, rate limit no banco e slug público por organização. A aba de prospecção oferece links prontos para Instagram/WhatsApp e QR Code da cafeteria.
- Atendimento BPO: roteiros editáveis de WhatsApp com dados do lead, atualização automática para “Em contato” ao abrir a conversa e confirmação manual do envio. O checklist diário acompanha novos leads, abordagens confirmadas e follow-ups concluídos, com metas sugeridas.
- Matching Inteligente de Parceiros: recomendações ordenadas por segmento e região atendida, com os selos “Match Ideal Local”, “Especialista do Segmento” e “Rede Local”. A recomendação abre o pedido com parceiro e resumo da necessidade já preenchidos; o compartilhamento ainda exige autorização explícita.
- Painel Piloto Garanhuns/PE: visão executiva de leads, oportunidades, pedidos da rede, reservas confirmadas e movimentações financeiras do mês. Proprietários e administradores podem editar metas mensais salvas por organização; o progresso usa os registros reais e oportunidades ganhas como referência para novos clientes.
- Estabilização Operacional, LGPD e Backup Gratuito: implementação concluída no repositório. A aba Contatos exibe o estado e a data da autorização LGPD; proprietários e administradores podem anonimizar dados pessoais mantendo o histórico financeiro/estatístico. Reservas têm verificação antecipada e bloqueio de sobreposição no banco; cobranças vinculadas a oportunidades têm proteção contra duplicidade. A aba Dados, LGPD e Backup exporta manualmente um JSON completo e três CSVs no navegador, sem depender de backups pagos ou automáticos.
- Núcleo do sistema: as frentes ERP/CRM, Prospecção de Leads, Link Público, Roteiros BPO, LGPD/Backup, Matching de Parceiros e Painel Piloto estão concluídas no repositório. As proteções e os indicadores que dependem de migrations só ficam ativos no Supabase depois da aplicação dos respectivos scripts.

## 4. Estado do Banco e Próximas Etapas
- No Supabase atualmente configurado na aplicação, o módulo de leads foi consultado com sucesso e a tela de prospecção abriu com filtros ativos. O login, a conexão com o banco e o acesso existente também haviam sido validados anteriormente.
- A migration `20261218170300_lead_capture_prospecting.sql` cria a tabela de leads, as políticas RLS por organização e as funções transacionais para conversão e encaminhamento. A tabela está disponível na conexão testada.
- A migration `20261218182100_operational_stability_lgpd.sql` adiciona a anonimização protegida e auditada, a consulta de conflito de reservas e o bloqueio de cobranças duplicadas. A aplicação atual ainda não detecta a coluna de anonimização; essa migration precisa ser executada no SQL Editor do Supabase antes de considerar essas proteções ativas.
- A migration `20261218193000_public_lead_capture_bpo_tools.sql` cria slugs públicos e a RPC de envio seguro sem leitura anônima de `leads`, com validações e limite de envios. Também instala os registros de atividade usados pelo checklist e pelas confirmações de abordagem. A implementação está pronta no repositório; as novas funções e contagens ficam ativas após executar a migration no Supabase.
- A migration `20261218194000_partner_matching_pilot_dashboard.sql` adiciona cidade/UF aos perfis de parceiros, cria metas mensais isoladas por organização, permite edição somente a proprietários/administradores e disponibiliza indicadores agregados por uma RPC que verifica a associação antes de consultar os dados. Também registra a data em que uma oportunidade é ganha. O matching usa os segmentos, especialidades, serviços e regiões informados nos perfis publicados; preencha esses dados nos perfis para obter recomendações úteis.
- Próximas Etapas:
  1. Executar as migrations pendentes no SQL Editor do Supabase, na ordem: `20261218182100_operational_stability_lgpd.sql`, `20261218193000_public_lead_capture_bpo_tools.sql` e `20261218194000_partner_matching_pilot_dashboard.sql`.
  2. Validar no Supabase a captação pública, os roteiros, as recomendações de parceiros, os indicadores e as metas; testar também anonimização, reservas, cobranças e exportação.
  3. Preencher e publicar os perfis de parceiros com especialidades e cidades atendidas e ajustar as metas sugeridas para a realidade da operação piloto em Garanhuns/PE.
