import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { fileURLToPath } from "node:url";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const frontendRoot = path.dirname(fileURLToPath(import.meta.url));
  const env = loadEnv(mode, frontendRoot, "");

  if (!env.VITE_API_URL) {
    throw new Error("Missing required frontend environment variable VITE_API_URL.");
  }
  if (!env.VITE_BACKEND_URL) {
    throw new Error("Missing required frontend environment variable VITE_BACKEND_URL.");
  }

  return {
    root: frontendRoot,
    envDir: frontendRoot,
    server: {
      host: "::",
      port: Number(env.VITE_PORT),
      strictPort: true,
      proxy: {
        "/api": {
          target: env.VITE_BACKEND_URL,
          changeOrigin: true,
          secure: false,
        },
      },
      hmr: {
        overlay: false,
      },
    },
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
      dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              id.includes("/src/lib/languageCatalogs/") ||
              id.endsWith("/src/lib/language.ts")
            ) {
              return "translations";
            }
            if (
              id.includes("/node_modules/react/") ||
              id.includes("/node_modules/react-dom/") ||
              id.includes("/node_modules/scheduler/")
            ) {
              return "react-vendor";
            }
            if (
              id.includes("/node_modules/@remix-run/router/") ||
              id.includes("/node_modules/react-router/") ||
              id.includes("/node_modules/react-router-dom/")
            ) {
              return "router-vendor";
            }
          },
        },
      },
    },
  };
});
