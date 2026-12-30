import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const page = (f) => fileURLToPath(new URL(f, import.meta.url));

// three pages: the site, plus the privacy policy and terms of use
export default defineConfig({
  build: {
    rollupOptions: {
      input: { main: page("./index.html"), privacy: page("./privacy.html"), terms: page("./terms.html") },
    },
  },
});
