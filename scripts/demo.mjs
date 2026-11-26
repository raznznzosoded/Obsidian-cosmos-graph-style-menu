import esbuild from "esbuild";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const result = await esbuild.build({
  entryPoints: [root + "demo/main.ts"], bundle: true, format: "iife",
  target: "es2020", write: false, sourcemap: "inline",
});
const routes = {
  "/": () => readFile(root + "demo/index.html"),
  "/styles.css": () => readFile(root + "styles.css"),
  "/demo.js": () => result.outputFiles[0].contents,
};
const types = { "/": "text/html; charset=utf-8", "/styles.css": "text/css; charset=utf-8", "/demo.js": "text/javascript; charset=utf-8" };
const server = Bun.serve({
  hostname: "127.0.0.1", port: Number(process.env.PORT || 4173),
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (!(path in routes)) return new Response("Not found", { status: 404 });
    return new Response(await routes[path](), { headers: { "content-type": types[path], "cache-control": "no-store" } });
  },
});
console.log(`Folder Cosmos demo: ${server.url}`);
