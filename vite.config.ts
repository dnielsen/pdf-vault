import { defineConfig } from "vite";

const LOCALSTACK = "http://localhost:4566";

// Proxy bucket requests to LocalStack so the browser stays same-origin (no bucket CORS needed).
const proxy = { "/agent-files": { target: LOCALSTACK, changeOrigin: true } };

export default defineConfig({
  server: { proxy },
  preview: { proxy },
});
