# Backend inicial — O Escritório

Esta pasta contém a primeira migração do banco multiempresa usando Supabase Auth e PostgreSQL. A escolha é um adaptador inicial para avançar com autenticação e regras de acesso no banco; o modelo relacional pode migrar para PostgreSQL gerenciado em outro provedor.

## O que a migração cria

- Organizações e vínculos com papéis de proprietário, administrador, membro e leitura.
- Criação de organização com inclusão atômica do primeiro proprietário.
- Convites por e-mail com aceite apenas pelo usuário autenticado com endereço confirmado.
- Contatos, oportunidades, tarefas e catálogo de serviços pertencentes a uma única organização.
- Perfis publicados de parceiros e solicitações que ficam visíveis somente às organizações participantes.
- Políticas RLS para leitura e gravação, permissões por coluna para impedir a troca de organização dos registros e chaves estrangeiras compostas para bloquear referências cruzadas entre empresas.
- Registro de alterações em contatos, oportunidades e tarefas, sem copiar conteúdo pessoal para a trilha de auditoria.

## Fluxos disponíveis no banco

1. Criar organização: RPC `create_organization(p_name, p_segment)`.
2. Criar oportunidade junto com o contato: RPC `create_opportunity(p_organization_id, p_contact_name, p_title, ...)`. A função confere o vínculo e o papel da pessoa antes de inserir os dois registros.
3. Criar convite: RPC `create_organization_invite(p_org_id, p_email, p_role)`. O banco registra o convite, mas o envio de e-mail ainda depende de uma função confiável ou provedor de e-mail.
4. Aceitar convite: RPC `accept_organization_invite(p_invite_id)`; exige login e e-mail confirmado, e o e-mail do usuário precisa corresponder ao convite.
5. Remover membro: RPC `remove_organization_member(p_org_id, p_user_id)`, respeitando os limites de proprietário e administrador.
6. Gerenciar CRM, tarefas e catálogo usando a sessão autenticada do Supabase. O banco aplica as regras RLS em todas as requisições.

## Aplicar em ambiente Supabase

1. Criar um projeto de desenvolvimento separado do projeto de produção.
2. Instalar e autenticar a CLI do Supabase na máquina de desenvolvimento.
3. Na raiz do projeto, executar `supabase init` se ainda não houver configuração e depois vincular a pasta ao projeto de desenvolvimento com `supabase link`.
4. Revisar a migração com a equipe técnica e aplicar no projeto de desenvolvimento por `supabase db push`.
5. Configurar provedores de login, URL de retorno, regras de convite e domínio de e-mail.
6. Manter apenas a chave pública do projeto no navegador. A chave de serviço permanece em função de servidor e nunca entra em HTML ou JavaScript entregue ao cliente.

Esta migração ainda não foi aplicada a um projeto Supabase; não há credenciais ou projeto remoto configurados neste repositório.

## Pendências antes de usar dados reais

- Encaminhar convites por e-mail em função confiável e limitar repetição/abuso de envio.
- Criar fluxo de resposta a solicitações de parceiros e restringir transições de status a RPCs autorizadas.
- Configurar limites de tamanho, retenção, exclusão/exportação de titular, backups, recuperação e monitoramento.
- Revisar as regras com profissional técnico e de privacidade e testar isolamento com usuários de duas organizações antes de abrir o piloto.
- Completar recuperação de senha, convites com envio de e-mail e convite/entrada de usuários na organização pela interface.
- A aplicação web inicial está na raiz (`src/`): autenticação por e-mail, criação/seleção de organização e funil de oportunidades conectado ao banco. Ela requer esta migração aplicada para funcionar além da tela de configuração.
- Definir gestão de anexos em bucket privado, com políticas próprias e links temporários.
- Adicionar tratamento de conflitos, paginação e erros de rede na interface.

## Limites de escopo

As tabelas são núcleo de CRM e operação geral. Não armazenar prontuários clínicos, documentos confidenciais de processos ou contabilidade técnica nesta primeira versão. A tabela de oportunidades guarda dados comerciais mínimos; informações de clientes finais só devem ser registradas quando a organização determinar finalidade, acesso e retenção adequados.

As funções de convite criam e aceitam registros, mas não enviam e-mail. Perfis de parceiro publicados ficam legíveis para qualquer usuário autenticado, enquanto solicitações específicas continuam limitadas aos participantes.

