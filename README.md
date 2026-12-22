# Evolion (Vite + React + Tailwind + Supabase)

## Rodar local
```
npm install
npm run dev
```
## Publicar na Vercel
1. Suba esta pasta para um repositório (GitHub) e importe na Vercel — o preset **Vite** é detectado (build `npm run build`, saída `dist`).
2. (Opcional) Variáveis em Settings > Environment Variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ENABLE_DEMO_MODE=false`. Para a imagem de pré-visualização do link (WhatsApp/Instagram) usar seu domínio, defina também `VITE_SITE_URL=https://seu-dominio.com` (na Vercel, sem isso ele usa o domínio de produção automaticamente).
   Ícones, nome e cores do "Adicionar à tela inicial" ficam em `public/` (`manifest.webmanifest`, `icon-*.png`, `favicon.*`, `og-image.png`).
3. No Supabase > Authentication > URL Configuration: em **Site URL** e **Redirect URLs** coloque o endereço https da Vercel (ex.: `https://evolion.vercel.app/`). Sem isso o login com Google/Apple não volta para o app.
4. Supabase > SQL Editor: rode `supabase-setup.sql` (uma vez).
5. Supabase > Authentication > Providers: ative Google e Apple.

A chave publishable é pública por desenho (o RLS protege os dados). Nunca use a `service_role` no front-end.

## IA do prato (Edge Function)
Veja `supabase/functions/analisar-prato/index.ts` e o passo a passo em `LEIA-ME` abaixo:
`supabase secrets set OPENROUTER_API_KEY=...` e `supabase functions deploy analisar-prato --no-verify-jwt`. Rode também a seção 7 do `supabase-setup.sql`. A chave nunca vai para o front-end.
