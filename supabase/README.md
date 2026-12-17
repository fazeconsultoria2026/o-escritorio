# Banco de dados — O Escritório

O Supabase é o backend do protótipo. O projeto conectado para desenvolvimento é `o-escritorio-dev` (`jhracuqmgejagduzrlzz`), na região de São Paulo. Não use o projeto de produção para esta etapa.

## Estrutura disponível

- Organizações, equipe, papéis e convites vinculados à organização.
- Contatos, oportunidades, tarefas e funis configurados por segmento.
- Catálogo de serviços, perfis de parceiros e pedidos de serviço.
- Recursos reserváveis e solicitações de espaço.
- Contas a receber e a pagar com baixa manual.
- Registro de alterações e políticas de isolamento por organização.

As tabelas de negócio em `public` usam Row Level Security. As políticas limitam os registros à organização da pessoa autenticada, com exceções específicas para perfis publicados no catálogo de parceiros.

## Estado das migrações

Os arquivos em `migrations/` descrevem a estrutura aplicada. O núcleo e as migrações de reservas e respostas de parceiros foram executados anteriormente pelo Editor SQL; essas execuções não foram gravadas no histórico gerenciado de migrações do Supabase.

As migrações de catálogo público e financeiro (`20261217000300_public_partner_service_catalog.sql` e `20261217000400_receivables.sql`) foram aplicadas pela conexão Supabase em 17/12/2026. O Supabase registrou versões próprias para essas duas aplicações, diferentes dos nomes locais. Uma terceira migração, `20261217121041_revoke_public_rls_auto_enable.sql`, revogou a execução de uma função `SECURITY DEFINER` sem uso pela API.

**Não rode `supabase db push` nem reaplique os arquivos iniciais completos.** Primeiro é necessário reconciliar as migrações já executadas manualmente com o histórico remoto e alinhar os identificadores de versão. Repetir a migração inicial causa conflitos com tipos e tabelas existentes.

## Operações ainda manuais ou pendentes

- Convites de equipe são criados no banco, mas a pessoa administradora compartilha o código manualmente; ainda não há envio automático de e-mail.
- Pedidos entre parceiros registram solicitações e respostas, mas não fazem contratação, repasse ou pagamento.
- Contas a receber e a pagar são controles internos. Não emitem boletos, Pix, notas fiscais ou movimentações bancárias.
- Não use dados reais de clientes até concluir validação de acesso entre organizações, retenção, exportação, exclusão, backup e recuperação.

## Segurança operacional

- No navegador, use apenas a URL e a chave pública (`sb_publishable_...`).
- Nunca use uma chave secreta ou `service_role` em `VITE_`, JavaScript entregue ao navegador, GitHub ou chat.
- A conexão administrativa do Supabase usada para aplicar as migrações fica vinculada à integração autenticada; não copie credenciais administrativas para arquivos do projeto.
- Antes de disponibilizar o piloto, revisar políticas de acesso, configurar recuperação de conta, domínio e remetente de e-mail, backups e monitoramento.

