import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
import { viteSingleFile } from "vite-plugin-singlefile"

export default defineConfig({
  plugins: [tailwindcss(), viteSingleFile()],
  build: { target: "es2022", assetsInlineLimit: Number.MAX_SAFE_INTEGER }
})
