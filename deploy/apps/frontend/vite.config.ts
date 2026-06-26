/// <reference types="vite/client" />

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// Hope's Musicbox — Vite config for the React SPA.
//
// During `vite dev`, API requests are proxied to the local Express dev server
// (http://localhost:8080). In production, nginx (or Caddy) handles the
// /api proxying, so this is dev-only.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      // Resolve the workspace package straight to its source for HMR speed.
      "@hopes-musicbox/shared": path.resolve(
        __dirname,
        "../../packages/shared/src",
      ),
    },
  },
  server: {
    port: 5173,
    host: true,
    proxy: {
      "/api": {
        target: "http://localhost:8080",
        changeOrigin: true,
        // Don't buffer audio streaming responses.
        ws: false,
      },
    },
  },
  build: {
    outDir: "dist",
    sourcemap: true,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          player: ["react-h5-audio-player"],
          state: ["zustand"],
        },
      },
    },
  },
});
