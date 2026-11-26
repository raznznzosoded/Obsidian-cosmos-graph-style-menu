import esbuild from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const result = await esbuild.build({
  entryPoints: ["demo/lava/main.ts"], bundle: true, format: "iife", write: false,
  target: "es2020", minify: true,
});
const css = await readFile("styles.css", "utf8");
const script = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const template = await readFile("demo/lava/index.html", "utf8");
const license = await readFile("node_modules/three/LICENSE", "utf8");
await mkdir("dist", { recursive: true });
await writeFile("dist/cosmos-lava.html", template
  .replace("/* COSMOS_STYLES */", () => css)
  .replace("/* LAVA_SCRIPT */", () => script)
  .replace("</body>", () => `<!-- Three.js license:\n${license}\n-->\n</body>`));
console.log("Created dist/cosmos-lava.html — experimental visual only; plugin 1.0.0 unchanged.");
