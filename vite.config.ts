import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const nyctmcProxy = {
  "/api/nyctmc-graphql": {
    target: "https://nyctmc.org",
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => path.replace(/^\/api\/nyctmc-graphql/, "/graphql"),
  },
  "/api/nyctmc-cameras": {
    target: "https://nyctmc.org",
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => path.replace(/^\/api\/nyctmc-cameras/, "/api/cameras"),
  },
} as const;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { ...nyctmcProxy },
  },
  preview: {
    proxy: { ...nyctmcProxy },
  },
});
