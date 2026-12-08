// @ts-check
import { defineConfig } from "astro/config";
import { contentApi } from "./scripts/content-api.mjs";

export default defineConfig({
  devToolbar: { enabled: false },
  site: "https://www.majd.cloud",
  vite: { plugins: [contentApi()] },
});
