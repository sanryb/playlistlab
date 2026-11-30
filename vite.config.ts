import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  // Kopia v2 działa na porcie 5175, żeby nie kolidować z oryginałem (5173/5174),
  // i trzyma pamięć podręczną Vite we własnym folderze.
  server: {
    port: 5175,
    strictPort: true,
    // Zapytania /api trafiają do backendu FastAPI (ten sam adres = ciasteczka sesji działają bez CORS).
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
  cacheDir: ".vite-cache",
  build: { target: "es2022" },
});
