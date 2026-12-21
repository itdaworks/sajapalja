import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  base: "/sajapalja/",
  plugins: [react()],
  build: { outDir: "docs" },
});
