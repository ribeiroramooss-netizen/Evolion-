import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// As tags og:url / og:image precisam de endereço ABSOLUTO para o WhatsApp e o Instagram mostrarem a imagem.
// Ordem: VITE_SITE_URL (seu domínio) -> domínio de produção da Vercel (automático) -> vazio (caminho relativo).
function siteUrl(env) {
  const v = env.VITE_SITE_URL || (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  return v.replace(/\/+$/, "");
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  return {
    plugins: [
      react(),
      { name: "evolion-site-url", transformIndexHtml: (html) => html.replaceAll("__SITE_URL__", siteUrl(env)) },
    ],
  };
});
