import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/** NYCTMC GraphQL lives at https://nyctmc.org/graphql (no CORS in browsers). */
const nyctmcOrigin = {
  target: "https://nyctmc.org",
  changeOrigin: true,
  secure: true,
} as const;

const nyctmcProxy = {
  // Preferred dev URL (see fetchNycTrafficCameras.trafficCamerasGraphqlUrl).
  "/api/nyctmc-graphql": {
    ...nyctmcOrigin,
    rewrite: (path: string) => path.replace(/^\/api\/nyctmc-graphql/, "/graphql"),
  },
  // If VITE_NYCTMC_GRAPHQL_URL is set to `/graphql` (or similar), Vite still proxies here.
  "/graphql": { ...nyctmcOrigin },
  "/api/nyctmc-cameras": {
    ...nyctmcOrigin,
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
