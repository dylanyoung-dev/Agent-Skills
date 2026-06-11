import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["runner.ts"],
  format: ["esm"],
  target: "node18",
  platform: "node",
  clean: true,
  dts: false,
});
