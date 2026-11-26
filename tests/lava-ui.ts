import { mountLavaUi, type LavaUiState } from "../demo/lava/ui";

const root = document.querySelector<HTMLElement>(".folder-cosmos")!;
const state: LavaUiState = { paused: false, action: false, light: false, reduced: false, selectedPath: null, error: null, noteCount: 720, folderCount: 5 };
const saved = new Map<string, string>();
const storage = { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => { saved.set(key, value); } };
const results: string[] = [];
const assert = (value: boolean, text: string) => { if (!value) throw Error(text); results.push(text); };
const button = (id: string) => document.querySelector<HTMLButtonElement>(id)!;
const text = (id: string) => document.querySelector(id)!.textContent;
try {
  const ui = mountLavaUi(root, () => state, storage);
  const slider = document.querySelector<HTMLInputElement>("#lava-wander")!;
  slider.value = "1.25";
  const checkbox = document.querySelector<HTMLInputElement>("#lava-show")!; checkbox.checked = true;
  button("#lava-eng").click();
  assert(root.lang === "en" && text("#lava-action") === "Action", "ENG translates interface and updates root language");
  assert(button("#lava-eng").getAttribute("aria-pressed") === "true" && button("#lava-rus").getAttribute("aria-pressed") === "false", "Language buttons expose the active language");
  assert(slider.value === "1.25" && checkbox.checked, "Language change preserves visualization settings");
  state.paused = true; state.light = true; state.selectedPath = "Идеи/<не HTML>.md"; ui.refresh();
  assert(text("#lava-pause") === "Resume" && text("#lava-theme") === "Dark theme", "Dynamic paused and theme labels stay translated");
  assert(text("#lava-status") === "Selected: Идеи/<не HTML>.md · demo data" && !document.querySelector("#lava-status")!.children.length, "Note paths stay intact and are rendered as plain text");
  button("#lava-toggle-ui").click();
  assert(root.classList.contains("lava-ui-hidden") && getComputedStyle(document.querySelector("#lava-toolbar")!).display === "none" && getComputedStyle(document.querySelector("#lava-sidebar")!).display === "none", "Hide removes toolbar and sidebar");
  assert(root.contains(button("#lava-toggle-ui")) && button("#lava-toggle-ui").getBoundingClientRect().width > 0 && text("#lava-toggle-ui") === "+" && button("#lava-toggle-ui").getAttribute("aria-label") === "Show interface", "A compact plus restore button remains visible with a translated accessible label");
  assert(document.activeElement === button("#lava-toggle-ui"), "Keyboard focus stays on the restore button");
  const stage = document.querySelector("#lava-stage")!.getBoundingClientRect();
  assert(Math.abs(stage.width - root.clientWidth) < 2 && Math.abs(stage.height - root.clientHeight) < 2, "Hidden interface gives the entire view to the graph");
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert(!root.classList.contains("lava-ui-hidden") && text("#lava-toggle-ui") === "Hide interface" && root.lang === "en", "Escape restores interface without resetting language");
  button("#lava-toggle-ui").click(); button("#lava-toggle-ui").click();
  assert(!root.classList.contains("lava-ui-hidden"), "Restore button also works without Escape");
  ui.dispose();
  const next = mountLavaUi(root, () => state, storage);
  assert(root.lang === "en" && !root.classList.contains("lava-ui-hidden"), "New session restores language but starts with visible controls");
  button("#lava-rus").click();
  assert(root.lang === "ru" && text("#lava-pause") === "Продолжить" && text("#lava-theme") === "Тёмная тема", "RUS restores Russian including dynamic labels");
  next.dispose();
  const unavailable = { getItem: () => { throw Error("blocked"); }, setItem: () => { throw Error("blocked"); } };
  const safe = mountLavaUi(root, () => state, unavailable);
  button("#lava-eng").click();
  assert(root.lang === "en", "Blocked storage does not prevent switching language");
  safe.dispose();
  document.body.dataset.result = "pass";
  const output = document.createElement("pre"); output.id = "test-results"; output.textContent = `PASS: ${results.length}\n${results.join("\n")}`; root.replaceChildren(output);
} catch (error) {
  document.body.dataset.result = "fail";
  const output = document.createElement("pre"); output.id = "test-results"; output.textContent = `FAIL: ${String(error)}\n${results.join("\n")}`; root.replaceChildren(output);
}
