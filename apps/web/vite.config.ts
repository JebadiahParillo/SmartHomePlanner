import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // Pages serves from /SmartHomePlanner/; the deploy workflow sets VITE_BASE.
  base: process.env.VITE_BASE ?? "/",
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Live supplier prices come from the local API (apps/api), which holds the keys.
    proxy: { "/api": "http://127.0.0.1:8787" },
  },
});
