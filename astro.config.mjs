// @ts-check
import { defineConfig } from "astro/config";
import { contentApi } from "./scripts/content-api.mjs";
import { adminRoute } from "./scripts/admin-route.mjs";

export default defineConfig({
  devToolbar: { enabled: false },
  site: "https://www.majd.cloud",
  integrations: [adminRoute()],
  // Writing posts: code blocks use the theme tokens (writing.css) instead of a highlighter's fixed colours.
  markdown: { syntaxHighlight: false },
  vite: { plugins: [contentApi()] },
});
