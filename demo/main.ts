import { buildGraph, random } from "../src/graph";
import { sanitizeSettings } from "../src/config";
import { CosmosPanel } from "../src/panel";

const folders = ["Идеи", "Идеи/Наброски", "Музыка", "Проекты", "Проекты/Cosmos", "Книги", "Личное"];
const rng = random(7381);
const names = ["Свет и пространство", "Поток внимания", "Звуковые волны", "Геометрия мысли", "Точки соприкосновения", "Ритм и движение"];
const files = Array.from({ length: 1100 }, (_, i) => {
  const folder = folders[i % folders.length];
  const name = `${names[i % names.length]} ${i + 1}`;
  return { path: `${folder}/${name}.md`, basename: name };
});
files.push({ path: "Отдельная заметка.md", basename: "Отдельная заметка" });
const links: Record<string, Record<string, number>> = Object.create(null);
files.slice(0, -1).forEach((file, i) => {
  const targets: Record<string, number> = {};
  const count = 2 + Math.floor(rng() * 7);
  for (let j = 0; j < count; j++) {
    let target = Math.floor(rng() * 1100);
    if (rng() < 0.86) target = (Math.floor(target / folders.length) * folders.length + i % folders.length) % 1100;
    if (target !== i) targets[files[target].path] = 1;
  }
  links[file.path] = targets;
});
let settings = sanitizeSettings(null);
// Demonstrate the plugin's per-folder palette overrides, not synthetic links.
Object.assign(settings.folderColors, {
  "Идеи": "#a88bfa", "Идеи/Наброски": "#dc9cf1", "Музыка": "#f1ac66",
  "Проекты": "#6dc7ae", "Проекты/Cosmos": "#a2e2c5",
  "Книги": "#72b5ed", "Личное": "#eb82ae",
});
let panel: CosmosPanel;
let query = "", folder = "";
function update(): void {
  panel.setFolders([...folders, "/"].sort());
  panel.setData(buildGraph(files, links, { query, folder, maxNodes: settings.maxNodes, showOrphans: settings.showOrphans }), false);
}
function create(): void {
  panel = new CosmosPanel(document.querySelector("#app")!, settings, {
    onSelect: path => { document.querySelector("#demo-message")!.textContent = `Выбрано: ${path}`; },
    onFilter: (q, f) => { query = q; folder = f; update(); },
    onSettings: async value => { settings = value; panel.updateSettings(value); },
  });
  update();
}
create();
document.querySelector("#demo-theme")!.addEventListener("click", event => {
  const light = document.body.classList.toggle("theme-light");
  document.body.classList.toggle("theme-dark", !light);
  (event.target as HTMLButtonElement).textContent = light ? "Тёмная тема" : "Светлая тема";
});
document.querySelector("#demo-recreate")!.addEventListener("click", () => {
  panel.dispose(); query = ""; folder = ""; create();
});
document.addEventListener("visibilitychange", () => panel.setVisible(!document.hidden));
