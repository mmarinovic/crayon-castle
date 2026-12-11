import tailwindcss from "@tailwindcss/vite"
import { defineConfig } from "vite"
import type { Plugin } from "vite"
import { viteSingleFile } from "vite-plugin-singlefile"

const artifact = process.env.BUILD_TARGET === "artifact"

const pageViews: Plugin = {
  name: "page-views",
  apply: "build",
  transformIndexHtml: () => [
    { tag: "script", attrs: { defer: true, src: "/_vercel/insights/script.js" }, injectTo: "head" }
  ]
}

export default defineConfig({
  plugins: artifact ? [tailwindcss(), viteSingleFile()] : [tailwindcss(), pageViews],
  build: {
    target: "es2022",
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    ...(artifact ? { outDir: "dist/.artifact", emptyOutDir: true, copyPublicDir: false } : { manifest: true })
  }
})
