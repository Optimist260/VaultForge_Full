import { defineConfig } from "electron-vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  main: {
    build: {
      outDir: "dist/main"
    }
  },
  preload: {
    build: {
      outDir: "dist/preload",
      rollupOptions: {
        input: "src/preload/preload.ts",
        output: {
          format: "cjs",
          entryFileNames: "preload.js"
        },
        external: ["electron"]
      }
    }
  },
  renderer: {
    plugins: [react()]
  }
});
