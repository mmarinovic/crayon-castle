import cloudflare from "@cloudflare/oxlint-config"
import { defineConfig } from "oxlint"

export default defineConfig({
  extends: [cloudflare],
  env: cloudflare.env,
  ignorePatterns: [...cloudflare.ignorePatterns, "dist/**", "public/**", "src/generated/**", ".pages/**"],
  rules: {
    "react-hooks/rules-of-hooks": "off",
    "typescript/no-unnecessary-type-assertion": "off"
  },
  overrides: [
    { files: ["scripts/**"], rules: { "no-console": "off" } },
    { files: ["src/engine/**", "src/board/**", "scripts/**"], rules: { "typescript/no-non-null-assertion": "off" } }
  ]
})
