# INSTRUCOES.md — Regras de Desenvolvimento e Arquitetura do Projeto

## 1. Perfil do Usuário e Forma de Comunicação
- Não sou programador(a). Explique tudo em português claro, direto e sem jargões técnicos desnecessários.
- Execute as alterações diretamente nos arquivos do projeto sempre que possível.
- Quando precisar que eu faça algo manualmente (como rodar um comando SQL no Supabase ou configurar uma chave), dê o passo a passo exato e o código pronto para copiar e colar.
- Nunca finja que configurações externas (como faturamento, webhooks pagos ou backups gerenciados) estão ativas sem minha confirmação.

## 2. Stack e Limitações de Infraestrutura (Plano Gratuito)
- Frontend: HTML + CSS (src/style.css) + JavaScript Vanilla (src/main.js) rodando via Vite (localhost:5173).
- Backend / Banco de Dados: Supabase (Plano Gratuito / Free Tier).
- Versionamento: GitHub.
- Regra do Plano Gratuito: Não dependa de recursos pagos do Supabase (como backups automáticos gerenciados, Point-in-Time Recovery ou limites altos de Edge Functions). Sempre adapte a arquitetura e o plano operacional às limitações reais do plano gratuito.

## 3. Identidade Visual e Padrão de Interface (UI)
- Projeto: O Escritório — Plataforma de Gestão ("Seu negócio em movimento — Gestão, relacionamento e oportunidades conectados em um ecossistema empresarial").
- Identidade Visual: usar a logo oficial `public/logo-o-escritorio.png` no portal, acesso, captação pública e menu lateral; também como favicon. Paleta institucional em azul-marinho profundo (#0F1E2E), dourado champagne (#C8A96A), terracota suave (#D97736) e fundo off-white/branco limpo (#FAF9F6), com texto de alto contraste.
- Idioma da Interface: Todo texto visível ao usuário deve estar em Português (Brasil), com tom profissional, limpo e moderno.

## 4. Regras de Banco de Dados e Supabase
- Sempre que criar ou alterar tabelas, relacionamentos (Foreign Keys) ou políticas de segurança (RLS), gere também o script SQL idempotente (usando IF NOT EXISTS ou CREATE OR REPLACE) para execução no SQL Editor do Supabase.
- Após alterações estruturais no banco, lembre de verificar o cache de schema do PostgREST (NOTIFY pgrst, 'reload schema';) para evitar erros de relacionamento na API.

## 5. Fluxo de Trabalho Contínuo
1. Antes de fazer grandes mudanças, leia os arquivos existentes e o histórico recente do Git para manter consistência com o que já foi construído.
2. Mantenha o arquivo de Plano Operacional (se existir no projeto) sempre atualizado com o que foi concluído e os próximos passos.
3. Ao finalizar uma tarefa funcional e testada sem erros no navegador, prepare ou execute o git commit e git push para manter o GitHub sincronizado.

---
