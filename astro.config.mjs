// @ts-check
import { defineConfig } from "astro/config";
import { contentApi } from "./scripts/content-api.mjs";
import { adminRoute } from "./scripts/admin-route.mjs";

export default defineConfig({
  devToolbar: { enabled: false },
  site: "https://www.majd.cloud",
  integrations: [adminRoute()],
  vite: { plugins: [contentApi()] },
});
