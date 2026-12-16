# O Escritório

Plataforma de gestão para negócios e profissionais de diferentes segmentos, com lançamento planejado em Garanhuns/PE.

## Estado atual

Este repositório reúne a aplicação web inicial, o núcleo multiempresa do banco Supabase e os materiais de planejamento e simulação do projeto. A interface inicial inclui autenticação por e-mail, cadastro de organização e funil de oportunidades.

Ainda é um protótipo em desenvolvimento. A migração do banco precisa ser aplicada em um projeto Supabase de desenvolvimento antes dos fluxos de CRM funcionarem. Não use dados reais de clientes nesta etapa.

## Executar localmente

Requer Node.js e npm instalados.

1. Instale as dependências com `npm install`.
2. Copie `.env.example` para `.env.local` e preencha o endereço e a chave pública do projeto Supabase.
3. Inicie com `npm run dev`.

O arquivo `.env.local` é ignorado pelo Git. Nunca coloque chaves `sb_secret_` ou `service_role` em variáveis `VITE_` ou no código do navegador.

## Banco de dados

Leia [`supabase/README.md`](supabase/README.md) antes de aplicar a migração. Ela define organizações, papéis, contatos, oportunidades, tarefas, catálogo de serviços, perfis de parceiros e políticas de isolamento por organização.

## Planejamento

Os materiais de mercado, descoberta, especificação do piloto, roteiro virtual e simuladores estão em [`outputs/`](outputs/).
