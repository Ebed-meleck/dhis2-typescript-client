import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "node/index": "src/node/index.ts",
    cli: "src/cli.ts"
  },
  clean: true,
  dts: true,
  format: ["esm", "cjs"],
  minify: false,
  shims: false,
  sourcemap: true,
  splitting: false,
  target: "es2022"
});
