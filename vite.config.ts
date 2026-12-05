import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
import { viteSingleFile } from "vite-plugin-singlefile"

const artifact = process.env.BUILD_TARGET === "artifact"

export default defineConfig({
  plugins: artifact ? [tailwindcss(), viteSingleFile()] : [tailwindcss()],
  build: {
    target: "es2022",
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    ...(artifact ? { outDir: "dist/.artifact", emptyOutDir: true, copyPublicDir: false } : { manifest: true })
  }
})
