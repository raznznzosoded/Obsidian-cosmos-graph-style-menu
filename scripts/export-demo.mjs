import esbuild from "esbuild";
import { readFile, writeFile, mkdir } from "node:fs/promises";
const result = await esbuild.build({
  entryPoints: ["demo/main.ts"], bundle: true, format: "iife",
  target: "es2020", write: false, minify: true,
});
let html = await readFile("demo/index.html", "utf8");
const css = await readFile("styles.css", "utf8");
const js = result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
html = html.replace('<link rel="stylesheet" href="/styles.css">', () => `<style>${css}</style>`);
html = html.replace('<script src="/demo.js"></script>', () => `<script>${js}</script>`);
await mkdir("dist", { recursive: true });
await writeFile("dist/cosmos-demo.html", html);
console.log("Created dist/cosmos-demo.html — self-contained, demo data only");
