import { defineConfig } from "vite";
import verbBank from "./scripts/verb-bank.mjs";
import react from "@vitejs/plugin-react";

declare const process: {
  env: Record<string, string | undefined>;
};

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? "/",
  plugins: [
    verbBank,
    react(),
    {
      name: "portfolio-theme-order",
      // Keep the shared theme after the generated Tailwind stylesheet.
      transformIndexHtml(html) {
        const bundle = html.match(/    <script type="module" crossorigin src="[^"]+"><\/script>\n    <link rel="stylesheet" crossorigin href="[^"]+">\n/);
        if (!bundle) return html;
        const theme = '    <link rel="stylesheet" href="/css/app-theme.css';
        return html.replace(bundle[0], "").replace(theme, bundle[0] + theme);
      },
    },
  ],
});
