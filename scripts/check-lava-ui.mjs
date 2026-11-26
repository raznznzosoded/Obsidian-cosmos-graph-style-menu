import esbuild from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const result = await esbuild.build({ entryPoints: ["tests/lava-ui.ts"], bundle: true, format: "iife", write: false, target: "es2020" });
const css = await readFile("styles.css", "utf8");
const template = await readFile("demo/lava/index.html", "utf8");
await mkdir("dist", { recursive: true });
await writeFile("dist/lava-ui-test.html", template
  .replace("/* COSMOS_STYLES */", () => css)
  .replace("/* LAVA_SCRIPT */", () => result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")));
console.log("Open dist/lava-ui-test.html in Chromium; expect PASS.");
