import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { windPwa } from "./scripts/pwa.mjs";

const proxy = { "/api": "http://127.0.0.1:8788" };

export default defineConfig({
  plugins: [react(), windPwa()],
  server: { proxy },
  preview: { proxy },
  base: "./",
  build: {
    target: ["chrome107", "edge107", "firefox104", "safari15"],
    rollupOptions: {
      input: { app: "index.html", presentation: "presentation.html" },
      output: {
        manualChunks(id) {
          if (id.endsWith("/course/library/approved.json")) return "wind-curriculum";
          if (id.includes("/src/wind-knowledge/data/")) return "wind-knowledge";
        },
      },
    },
  },
});
