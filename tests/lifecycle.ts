import { CosmosPanel } from "../src/panel";
import { buildGraph } from "../src/graph";
import { sanitizeSettings } from "../src/config";

const output = document.querySelector("#results")!;
const host = document.querySelector<HTMLElement>("#host")!;
const checks: string[] = [];
let renders = 0, rafs = 0;
const originalClear = WebGL2RenderingContext.prototype.clear;
WebGL2RenderingContext.prototype.clear = function (mask) { renders++; originalClear.call(this, mask); };
const originalRaf = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = callback => { rafs++; return originalRaf(callback); };
function assert(condition: boolean, name: string): void {
  if (!condition) throw new Error(name);
  checks.push(name);
}
const graph = (count: number) => buildGraph(
  Array.from({ length: count }, (_, i) => ({ path: `Folder/${i}.md`, basename: String(i) })),
  {}, { folder: "", query: "", maxNodes: 100, showOrphans: true },
);
let panel: CosmosPanel | undefined;
try {
  if (document.hidden) {
    await new Promise<void>(resolve => document.addEventListener("visibilitychange", () => resolve(), { once: true }));
  }
  panel = new CosmosPanel(host, sanitizeSettings(null), {
    initialVisible: false,
    onSelect: () => undefined, onFilter: () => undefined, onSettings: async () => undefined,
  });
  const hide = host.querySelector<HTMLButtonElement>(".cosmos-hide-ui");
  assert(!!hide, "Hide interface control is available");
  hide!.click();
  assert(panel.root.classList.contains("cosmos-ui-hidden") && hide!.textContent === "+", "Hide leaves compact restore control");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  assert(!panel.root.classList.contains("cosmos-ui-hidden"), "Escape restores controls");
  const english = host.querySelector<HTMLButtonElement>(".cosmos-language-en");
  assert(!!english, "English language button is available");
  english!.click();
  assert(host.textContent!.includes("Action") && host.textContent!.includes("Note wandering"), "English translates controls");
  const russian = host.querySelector<HTMLButtonElement>(".cosmos-language-ru");
  russian!.click();
  assert(host.textContent!.includes("Действие") && host.textContent!.includes("Блуждание заметок"), "Russian restores controls");
  panel.setData(graph(1));
  assert(renders === 0 && rafs === 0 && host.querySelectorAll("canvas").length === 0, "Initially hidden graph does not create/render/schedule a GPU scene");
  panel.setVisible(true);
  assert(renders > 0 && rafs > 0 && host.querySelectorAll("canvas").length === 1, `Showing graph creates a single live scene (renders=${renders}, RAF=${rafs}, hidden=${document.hidden})`);
  const toggles = Array.from(host.querySelectorAll<HTMLLabelElement>("label.cosmos-toggle"));
  const particleToggle = toggles.find(label => label.textContent?.includes("Лава-частицы"))?.querySelector("input");
  const shellToggle = toggles.find(label => label.textContent?.includes("Жидкая оболочка"))?.querySelector("input");
  assert(!!particleToggle && !!shellToggle, "Lava effects are independently controllable");
  particleToggle!.checked = true;
  particleToggle!.dispatchEvent(new Event("change"));
  shellToggle!.checked = true;
  shellToggle!.dispatchEvent(new Event("change"));
  assert(host.querySelectorAll("canvas").length === 1, "Enabling effects retains the real graph scene");
  await new Promise<void>(resolve => originalRaf(() => resolve()));
  panel.setVisible(false);
  const before = { renders, rafs };
  panel.setData(graph(2));
  panel.setData(graph(3));
  assert(renders === before.renders && rafs === before.rafs, "Hidden metadata refreshes do not render or schedule animation");
  panel.setVisible(true);
  assert(host.querySelectorAll("canvas").length === 1 && host.querySelector(".cosmos-stats")!.textContent!.startsWith("3 "), "Showing uses only latest deferred graph");
  panel.dispose();
  const disposed = { renders, rafs };
  await new Promise<void>(resolve => originalRaf(() => resolve()));
  await new Promise<void>(resolve => originalRaf(() => resolve()));
  assert(renders === disposed.renders && rafs === disposed.rafs && host.querySelectorAll("canvas").length === 0, "Dispose removes scene and stops all render/frame requests");
  output.textContent = `PASS: ${checks.length}\n${checks.join("\n")}`;
  document.body.dataset.result = "pass";
} catch (error) {
  output.textContent = `FAIL: ${String(error)}\n${checks.join("\n")}`;
  document.body.dataset.result = "fail";
} finally {
  panel?.dispose();
  WebGL2RenderingContext.prototype.clear = originalClear;
  window.requestAnimationFrame = originalRaf;
}
