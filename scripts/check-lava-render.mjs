import { readFile, writeFile } from "node:fs/promises";
const html = await readFile("dist/cosmos-lava.html", "utf8");
const capture = `<script>
window.__lavaRenderErrors = [];
const originalError = console.error.bind(console);
console.error = (...args) => { window.__lavaRenderErrors.push(args.map(String).join(" ")); originalError(...args); };
addEventListener("error", event => window.__lavaRenderErrors.push(event.message));
</script>`;
const run = `<script>
const toggle = document.querySelector("#lava-aura-enable");
if (document.querySelector("canvas")) toggle.click();
requestAnimationFrame(() => requestAnimationFrame(() => {
  const passed = document.querySelector("canvas") && toggle.checked && !window.__lavaRenderErrors.length;
  document.body.dataset.renderTest = passed ? "pass" : "fail";
  document.querySelector("#lava-status").textContent = passed
    ? "RENDER TEST PASS: tiny lava particles enabled; no WebGL/shader errors"
    : "RENDER TEST FAIL: " + window.__lavaRenderErrors.join(" | ");
}));
</script>`;
await writeFile("dist/lava-render-test.html", html
  .replace("<script>", () => `${capture}<script>`)
  .replace("</body>", () => `${run}</body>`));
console.log("Created dist/lava-render-test.html; inspect render-test status in Chromium.");
