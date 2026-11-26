import { sanitizeSettings, type CosmosSettings } from "./config";
import type { GraphData } from "./graph";
import { CosmosScene, folderColor, MAX_EDGES } from "./scene";

const englishText: Record<string, string> = {
  "Действие": "Action", "Пауза": "Pause", "Продолжить": "Resume",
  "Вернуть камеру": "Reset camera", "Настроить": "Settings", "Закрыть": "Close",
  "Скрыть интерфейс": "Hide interface", "Показать интерфейс": "Show interface",
  "Папки": "Folders", "Все папки": "All folders", "Корень хранилища": "Vault root",
  "Оформление": "Appearance", "Фон": "Background", "Тема Obsidian": "Obsidian theme",
  "Ночной": "Dark", "Светлый": "Light", "Палитра": "Palette",
  "Северное сияние": "Aurora", "Пастель": "Pastel", "Насыщенная": "Vivid",
  "Размер точек": "Node size", "Свечение": "Glow", "Движение": "Motion",
  "Блуждание заметок": "Note wandering", "Яркость лава-частиц": "Lava particle brightness",
  "Видимость связей": "Link visibility", "Расстояние кластеров": "Cluster spacing",
  "Вращать камеру": "Rotate camera", "Уменьшить движение": "Reduce motion",
  "Лава-частицы": "Lava particles", "Жидкая оболочка (до 8 папок)": "Liquid shell (up to 8 folders)",
  "Спокойный режим": "Calm mode", "На паузе": "Paused", "Движение отключено": "Motion disabled",
  "Тянуть — вращать · Колесо — масштаб · Клик — открыть": "Drag to rotate · Scroll to zoom · Click to open",
  "Цвет отдельной папки меняется в легенде. Звук пока не подключён: граф пульсирует самостоятельно.": "Change folder colors in the legend. Audio is not connected.",
  "Заметки списком": "Note list", "Корень": "Root",
  "Пока здесь тихо": "Nothing here yet", "Сбросить фильтры": "Reset filters",
  "Нет заметок для этого фильтра. Сбросьте поиск или добавьте Markdown-заметки в хранилище.": "No notes match this filter. Reset it or add Markdown notes to the vault.",
};
const russianText = Object.fromEntries(Object.entries(englishText).map(([ru, en]) => [en, ru]));
export interface PanelOptions {
  initialVisible?: boolean;
  onSelect: (path: string, newLeaf: boolean) => void;
  onFilter: (query: string, folder: string) => void;
  onSettings: (settings: CosmosSettings, rebuild: boolean) => Promise<void>;
}
function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  // The panel is shared with the standalone browser demo, where Obsidian's
  // createEl helper is not available.
  const node = typeof createEl === "function" ? createEl(tag) : document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function button(text: string, action: () => void, className = ""): HTMLButtonElement {
  const node = el("button", `cosmos-button ${className}`, text);
  node.type = "button";
  node.addEventListener("click", action);
  return node;
}

/** Shared controls for the real Obsidian view and the standalone test harness. */
export class CosmosPanel {
  readonly root = el("div", "folder-cosmos");
  private stage = el("div", "cosmos-stage");
  private legend = el("details", "cosmos-legend");
  private legendBody = el("div", "cosmos-legend-body");
  private inspector = el("aside", "cosmos-inspector");
  private stats = el("span", "cosmos-stats");
  private notice = el("div", "cosmos-notice");
  private mode = el("span", "cosmos-mode", "Спокойный режим");
  private search = el("input", "cosmos-search");
  private folderSelect = el("select", "cosmos-folder-select");
  private actionButton: HTMLButtonElement;
  private pauseButton: HTMLButtonElement;
  private settingsButton: HTMLButtonElement;
  private scene?: CosmosScene;
  private settings: CosmosSettings;
  private data: GraphData = { nodes: [], edges: [], folders: [], total: 0 };
  private folder = "";
  private action = false;
  private paused = false;
  private visible = true;
  private pendingData?: { data: GraphData; preserveCamera: boolean };
  private searchTimer = 0;
  private settingsTimer = 0;
  private disposed = false;
  private language: "ru" | "en" = "ru";
  private languageButtons: HTMLButtonElement[] = [];
  private hideUiButton: HTMLButtonElement;
  private onEscape = (event: KeyboardEvent) => {
    if (event.key === "Escape" && this.root.classList.contains("cosmos-ui-hidden")) {
      event.preventDefault();
      this.setUiHidden(false);
    }
  };
  private inspectorInputs = new Map<keyof CosmosSettings, HTMLInputElement | HTMLSelectElement>();

  constructor(host: HTMLElement, settings: CosmosSettings, private options: PanelOptions) {
    this.visible = options.initialVisible ?? true;
    this.settings = sanitizeSettings(settings);
    host.appendChild(this.root);
    try { this.language = window.localStorage.getItem("folder-cosmos.language") === "en" ? "en" : "ru"; } catch { /* Storage can be unavailable. */ }
    this.hideUiButton = button("Скрыть интерфейс", () => this.setUiHidden(!this.root.classList.contains("cosmos-ui-hidden")), "cosmos-hide-ui");
    this.root.append(this.hideUiButton);
    this.root.ownerDocument.addEventListener("keydown", this.onEscape);
    const toolbar = el("header", "cosmos-toolbar");
    toolbar.append(el("span", "cosmos-title", "Folder Cosmos"));
    const filters = el("div", "cosmos-filters");
    this.search.type = "search";
    this.search.placeholder = "Найти заметку…";
    this.search.setAttribute("aria-label", "Поиск заметок по названию или пути");
    this.search.addEventListener("input", () => {
      window.clearTimeout(this.searchTimer);
      this.searchTimer = window.setTimeout(() => this.options.onFilter(this.search.value, this.folder), 220);
    });
    this.folderSelect.setAttribute("aria-label", "Фильтр по папке");
    this.folderSelect.addEventListener("change", () => {
      this.folder = this.folderSelect.value;
      this.options.onFilter(this.search.value, this.folder);
    });
    filters.append(this.search, this.folderSelect);
    const actions = el("div", "cosmos-actions");
    for (const language of ["ru", "en"] as const) {
      const control = button(language.toUpperCase(), () => {
        this.language = language;
        try { window.localStorage.setItem("folder-cosmos.language", language); } catch { /* Ignore blocked storage. */ }
        this.translateUi();
      }, `cosmos-language-${language}`);
      this.languageButtons.push(control);
      actions.append(control);
    }
    this.actionButton = button("Действие", () => {
      this.action = !this.action;
      this.actionButton.setAttribute("aria-pressed", String(this.action));
      this.root.classList.toggle("is-action", this.action);
      this.updateMode();
      this.scene?.setAction(this.action);
    }, "cosmos-action");
    this.actionButton.setAttribute("aria-pressed", "false");
    this.actionButton.title = "Усилить движение, пульсацию и свечение";
    this.pauseButton = button("Пауза", () => {
      this.paused = !this.paused;
      this.pauseButton.textContent = this.paused ? "Продолжить" : "Пауза";
      this.pauseButton.setAttribute("aria-pressed", String(this.paused));
      this.updateMode();
      this.scene?.setPaused(this.paused);
    });
    this.pauseButton.setAttribute("aria-pressed", "false");
    const reset = button("Вернуть камеру", () => this.scene?.resetCamera(), "cosmos-reset");
    this.settingsButton = button("Настроить", () => {
      this.inspector.hidden = !this.inspector.hidden;
      this.settingsButton.setAttribute("aria-expanded", String(!this.inspector.hidden));
      if (!this.inspector.hidden) this.inspector.querySelector<HTMLElement>("select, input")?.focus();
    });
    this.settingsButton.setAttribute("aria-expanded", "false");
    actions.append(this.actionButton, this.pauseButton, reset, this.settingsButton);
    toolbar.append(filters, actions);
    this.root.append(toolbar);
    const workspace = el("div", "cosmos-workspace");
    workspace.append(this.stage);
    this.stage.addEventListener("cosmos-error", event => {
      this.notice.textContent = (event as CustomEvent<string>).detail;
      this.notice.hidden = false;
    });
    this.legend.open = true;
    this.legend.append(el("summary", "", "Папки"), this.legendBody);
    workspace.append(this.legend);
    this.inspector.hidden = true;
    this.inspector.setAttribute("aria-label", "Оформление графа");
    this.buildInspector();
    workspace.append(this.inspector);
    this.notice.hidden = true;
    this.notice.setAttribute("role", "status");
    workspace.append(this.notice);
    this.root.append(workspace);
    const footer = el("footer", "cosmos-footer");
    this.stats.setAttribute("aria-live", "polite");
    footer.append(this.stats, this.mode, el("span", "cosmos-hint", "Тянуть — вращать · Колесо — масштаб · Клик — открыть"));
    this.root.append(footer);
    this.translateUi();
  }

  private translateUi(): void {
    this.root.lang = this.language;
    this.languageButtons.forEach(control => control.setAttribute("aria-pressed", String(control.textContent?.toLowerCase() === this.language)));
    const walker = this.root.ownerDocument.createTreeWalker(this.root, NodeFilter.SHOW_TEXT);
    const replacements = this.language === "en" ? englishText : russianText;
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.parentElement?.closest(".cosmos-folder-row, .cosmos-note")) continue;
      const text = node.textContent?.trim() ?? "";
      if (replacements[text]) node.textContent = node.textContent!.replace(text, replacements[text]);
    }
    this.search.placeholder = this.language === "en" ? "Find a note…" : "Найти заметку…";
  }

  private setUiHidden(hidden: boolean): void {
    this.root.classList.toggle("cosmos-ui-hidden", hidden);
    this.hideUiButton.textContent = hidden ? "+" : "Скрыть интерфейс";
    this.hideUiButton.setAttribute("aria-label", hidden ? "Показать интерфейс" : "Скрыть интерфейс");
    this.hideUiButton.setAttribute("aria-expanded", String(!hidden));
    this.translateUi();
    this.hideUiButton.focus({ preventScroll: true });
  }

  setFolders(folders: string[]): void {
    this.folderSelect.replaceChildren();
    const all = el("option", "", "Все папки");
    all.value = "";
    this.folderSelect.append(all);
    for (const folder of folders) {
      const option = el("option", "", folder === "/" ? "Корень хранилища" : folder);
      option.value = folder;
      this.folderSelect.append(option);
    }
    if (this.folder && !folders.includes(this.folder)) {
      this.folder = "";
      this.folderSelect.value = "";
      // A folder may disappear after rename/delete; reset both UI and model filter.
      queueMicrotask(() => { if (!this.disposed) this.options.onFilter(this.search.value, ""); });
    } else this.folderSelect.value = this.folder;
    this.translateUi();
  }

  setData(data: GraphData, preserveCamera = true): void {
    if (this.disposed) return;
    if (!this.visible) {
      this.pendingData = { data, preserveCamera: preserveCamera && (this.pendingData?.preserveCamera ?? true) };
      return;
    }
    const camera = preserveCamera ? this.scene?.getCameraState() : undefined;
    this.scene?.dispose();
    this.scene = undefined;
    this.stage.replaceChildren();
    this.data = data;
    this.stats.textContent = `${data.nodes.length.toLocaleString("ru")} заметок · ${Math.min(data.edges.length, MAX_EDGES).toLocaleString("ru")} связей`;
    const warnings: string[] = [];
    if (data.total > data.nodes.length) warnings.push(`Показано ${data.nodes.length} из ${data.total} заметок. Увеличьте лимит в настройках или сузьте поиск.`);
    if (data.edges.length > MAX_EDGES) warnings.push(`Показаны первые ${MAX_EDGES} связей из ${data.edges.length}.`);
    this.notice.textContent = warnings.join(" ");
    this.notice.hidden = warnings.length === 0;
    this.renderLegend();
    if (!data.nodes.length) {
      const empty = el("div", "cosmos-empty");
      empty.append(el("h3", "", "Пока здесь тихо"), el("p", "", "Нет заметок для этого фильтра. Сбросьте поиск или добавьте Markdown-заметки в хранилище."));
      empty.append(button("Сбросить фильтры", () => {
        this.search.value = "";
        this.folder = "";
        this.folderSelect.value = "";
        this.options.onFilter("", "");
      }));
      this.stage.append(empty);
      this.translateUi();
      return;
    }
    try {
      this.scene = new CosmosScene(this.stage, data, this.settings, this.options.onSelect, camera);
      this.scene.setAction(this.action);
      this.scene.setPaused(this.paused);
      this.scene.setVisible(this.visible);
    } catch (error) {
      this.stage.replaceChildren();
      const empty = el("div", "cosmos-empty");
      empty.append(el("h3", "", "Не удалось запустить 3D"), el("p", "", "Нужен WebGL 2. Проверьте аппаратное ускорение Obsidian, драйвер видеокарты и перезапустите приложение."));
      this.stage.append(empty);
      console.error("Folder Cosmos: could not initialize scene", error);
    }
  }

  updateSettings(settings: CosmosSettings): void {
    this.settings = sanitizeSettings(settings);
    this.scene?.updateSettings(this.settings);
    for (const [key, input] of this.inspectorInputs) {
      const value = this.settings[key];
      if (input instanceof HTMLInputElement && input.type === "checkbox") input.checked = Boolean(value);
      else if (typeof value === "string" || typeof value === "number") input.value = String(value);
    }
    this.updateMode();
    this.renderLegend();
    this.translateUi();
  }
  setVisible(visible: boolean): void {
    if (this.disposed) return;
    this.visible = visible;
    if (visible && this.pendingData) {
      const pending = this.pendingData;
      this.pendingData = undefined;
      this.setData(pending.data, pending.preserveCamera);
    } else this.scene?.setVisible(visible);
  }
  private updateMode(): void {
    this.mode.textContent = this.paused ? "На паузе" : this.settings.reducedMotion ? "Движение отключено" : this.action ? "Действие" : "Спокойный режим";
    this.translateUi();
  }
  private persist(rebuild = false): void {
    this.scene?.updateSettings(this.settings);
    this.updateMode();
    window.clearTimeout(this.settingsTimer);
    this.settingsTimer = window.setTimeout(() => {
      this.settingsTimer = 0;
      void this.options.onSettings(sanitizeSettings(this.settings), rebuild).catch(error => {
        this.notice.textContent = "Не удалось сохранить настройки. Попробуйте ещё раз.";
        this.notice.hidden = false;
        console.error("Folder Cosmos: settings save failed", error);
      });
    }, 160);
  }
  private renderLegend(): void {
    this.legendBody.replaceChildren();
    this.legend.querySelector("summary")!.textContent = `Папки · ${this.data.folders.length}`;
    const counts = new Map<string, number>();
    this.data.nodes.forEach(node => counts.set(node.folder, (counts.get(node.folder) ?? 0) + 1));
    for (const folder of this.data.folders.slice(0, 120)) {
      const row = el("div", "cosmos-folder-row");
      const color = el("input", "cosmos-color");
      color.type = "color";
      color.value = folderColor(folder, this.settings);
      color.setAttribute("aria-label", `Цвет папки ${folder}`);
      color.addEventListener("change", () => {
        this.settings.folderColors[folder] = color.value;
        this.persist();
      });
      const label = button(folder === "/" ? "Корень" : folder, () => {
        this.folder = this.folder === folder ? "" : folder;
        this.folderSelect.value = this.folder;
        this.options.onFilter(this.search.value, this.folder);
      }, "cosmos-folder-name");
      label.title = folder;
      label.setAttribute("aria-pressed", String(this.folder === folder));
      row.append(color, label, el("span", "cosmos-folder-count", String(counts.get(folder))));
      this.legendBody.append(row);
    }
    if (this.data.folders.length > 120) this.legendBody.append(el("p", "cosmos-small", "Другие папки доступны в фильтре сверху."));
    const notes = el("details", "cosmos-note-list");
    notes.append(el("summary", "", "Заметки списком"));
    const list = el("div", "");
    for (const node of this.data.nodes.slice(0, 80)) {
      const open = button(node.name, () => this.options.onSelect(node.path, false), "cosmos-note");
      open.title = node.path;
      list.append(open);
    }
    if (this.data.nodes.length > 80) list.append(el("p", "cosmos-small", "Первые 80 заметок. Используйте поиск для остальных."));
    notes.append(list);
    this.legendBody.append(notes);
    this.translateUi();
  }
  private buildInspector(): void {
    const heading = el("div", "cosmos-inspector-heading");
    heading.append(el("h3", "", "Оформление"), button("Закрыть", () => {
      this.inspector.hidden = true;
      this.settingsButton.setAttribute("aria-expanded", "false");
      this.settingsButton.focus();
    }));
    this.inspector.append(heading);
    const select = (key: "background" | "palette", name: string, options: Record<string, string>) => {
      const label = el("label", "cosmos-setting", name), input = el("select", "");
      Object.entries(options).forEach(([value, text]) => {
        const option = el("option", "", text); option.value = value; input.append(option);
      });
      input.value = this.settings[key];
      input.addEventListener("change", () => {
        if (key === "background") this.settings.background = input.value as CosmosSettings["background"];
        else this.settings.palette = input.value as CosmosSettings["palette"];
        this.persist();
        this.renderLegend();
      });
      label.append(input);
      this.inspectorInputs.set(key, input);
      this.inspector.append(label);
    };
    select("background", "Фон", { theme: "Тема Obsidian", dark: "Ночной", light: "Светлый" });
    select("palette", "Палитра", { aurora: "Северное сияние", pastel: "Пастель", vivid: "Насыщенная" });
    for (const [key, name, min, max, step] of [
      ["nodeSize", "Размер точек", 0.4, 2.5, 0.1],
      ["glow", "Свечение", 0, 2, 0.1],
      ["motion", "Движение", 0, 2, 0.05],
      ["wander", "Блуждание заметок", 0, 3, 0.05],
      ["lavaGlowIntensity", "Яркость лава-частиц", 0, 2, 0.1],
      ["linkOpacity", "Видимость связей", 0, 0.6, 0.02],
      ["clusterSpread", "Расстояние кластеров", 0.5, 2, 0.1],
    ] as const) {
      const label = el("label", "cosmos-setting", name), input = el("input", "");
      input.type = "range"; input.min = String(min); input.max = String(max); input.step = String(step);
      input.value = String(this.settings[key]);
      input.addEventListener("input", () => { this.settings[key] = Number(input.value); this.persist(); });
      this.inspectorInputs.set(key, input);
      label.append(input); this.inspector.append(label);
    }
    for (const [key, name] of [["autoRotate", "Вращать камеру"], ["reducedMotion", "Уменьшить движение"], ["lavaGlow", "Лава-частицы"], ["lavaShell", "Жидкая оболочка (до 8 папок)"]] as const) {
      const label = el("label", "cosmos-setting cosmos-toggle", name), input = el("input", "");
      input.type = "checkbox"; input.checked = this.settings[key];
      input.addEventListener("change", () => { this.settings[key] = input.checked; this.persist(); });
      this.inspectorInputs.set(key, input); label.append(input); this.inspector.append(label);
    }
    this.inspector.append(el("p", "cosmos-small", "Цвет отдельной папки меняется в легенде. Звук пока не подключён: граф пульсирует самостоятельно."));
  }
  dispose(): void {
    this.disposed = true;
    this.root.ownerDocument.removeEventListener("keydown", this.onEscape);
    window.clearTimeout(this.searchTimer);
    // Persist a last slider change even if the view is closed before the debounce expires.
    if (this.settingsTimer) {
      window.clearTimeout(this.settingsTimer);
      void this.options.onSettings(sanitizeSettings(this.settings), false).catch(error => console.error("Folder Cosmos: settings save failed", error));
    }
    this.scene?.dispose();
    this.scene = undefined;
    this.pendingData = undefined;
    this.root.remove();
  }
}
