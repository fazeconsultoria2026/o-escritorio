# O Escritório

Plataforma de gestão e conexão entre negócios, profissionais e prestadores de serviços, com piloto planejado para Garanhuns/PE.

## Estado do produto

O protótipo funcional reúne autenticação e organizações multiempresa, CRM com etapas por segmento, contatos e acompanhamentos, catálogo e pedidos entre parceiros, reserva de espaços, e controles de contas a receber e a pagar.

Os lançamentos financeiros são registros manuais: o sistema não emite cobranças, processa pagamentos nem confirma transações bancárias. Convites de equipe também são criados no sistema, mas ainda precisam ser compartilhados manualmente. Integrações com CRMs externos, automações de e-mail e operação pública ainda não estão habilitadas.

Use somente o projeto de desenvolvimento e dados fictícios enquanto os fluxos, permissões e recuperação de dados são avaliados. Não trate esta versão como pronta para produção.

## Executar localmente

Requer Node.js e npm.

1. Instale as dependências com `npm install`.
2. Copie `.env.example` para `.env.local` e preencha a URL e a chave pública do projeto Supabase de desenvolvimento.
3. Inicie com `npm run dev`.

O arquivo `.env.local` é ignorado pelo Git. Nunca coloque chaves `sb_secret_` ou `service_role` em variáveis `VITE_` ou no código do navegador.

## Banco de dados

Leia [`supabase/README.md`](supabase/README.md) antes de aplicar ou sincronizar alterações do banco. As migrações iniciais foram executadas manualmente no Editor SQL; por isso, o histórico remoto não corresponde integralmente aos arquivos locais. As migrações de catálogo público e financeiro já foram aplicadas ao projeto de desenvolvimento.

Não use `supabase db push` até reconciliar o histórico das migrações manuais com o registro remoto. Isso evita reaplicar tipos e objetos que já existem.

## Planejamento

Os materiais de mercado, descoberta, especificação do piloto, roteiro virtual e simuladores estão em [`outputs/`](outputs/).

