import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    rollupOptions: {
      input: { app: "index.html", presentation: "presentation.html" },
      output: {
        manualChunks(id) {
          if (id.includes("/src/wind-knowledge/data/")) return "wind-knowledge";
        },
      },
    },
  },
});
