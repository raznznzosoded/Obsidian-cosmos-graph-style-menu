import esbuild from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
const result = await esbuild.build({
  entryPoints: ["tests/lifecycle.ts"], bundle: true, write: false, format: "esm", target: "es2022",
});
const css = await readFile("styles.css", "utf8");
await mkdir("dist", { recursive: true });
await writeFile("dist/lifecycle-test.html", `<!doctype html><meta charset="utf-8">
<title>Cosmos lifecycle integration test</title><style>${css}
body { background:#141720;color:white;margin:0; } #host {width:700px;height:450px}
pre{white-space:pre-wrap;padding:20px}</style><pre id="results">Running…</pre><div id="host"></div>
<script type="module">${result.outputFiles[0].text.replace(/<\/script/gi, "<\\/script")}</script>`);
console.log("Open dist/lifecycle-test.html in Chromium; body[data-result] must be pass.");
