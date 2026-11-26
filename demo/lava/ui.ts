import { normalizeLanguage, translate, type Language, type MessageKey } from "./i18n";

export interface LavaUiState {
  paused: boolean;
  action: boolean;
  light: boolean;
  reduced: boolean;
  selectedPath: string | null;
  error: "contextLost" | "webgl" | null;
  noteCount: number;
  folderCount: number;
}
interface LanguageStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
const STORAGE_KEY = "folder-cosmos.lava.language";
function defaultStorage(): LanguageStorage | undefined {
  try { return window.localStorage; } catch { return undefined; }
}

/** UI-only controls: language/visibility never rebuild or reset the 3D scene. */
export function mountLavaUi(root: HTMLElement, getState: () => LavaUiState, storage = defaultStorage()) {
  let language: Language = "ru", hidden = false;
  try { language = normalizeLanguage(storage?.getItem(STORAGE_KEY)); } catch { /* Local files can disallow storage. */ }
  const toggle = root.querySelector<HTMLButtonElement>("#lava-toggle-ui")!;
  const toggleParent = toggle.parentElement!;
  const languageButtons = root.querySelectorAll<HTMLButtonElement>("[data-lava-language]");
  const cleanup: (() => void)[] = [];
  const text = (key: MessageKey) => translate(language, key);

  function refresh(): void {
    root.lang = language;
    // This controller belongs only to the standalone experiment, not the Obsidian document.
    root.ownerDocument.documentElement.lang = language;
    root.ownerDocument.title = text("title");
    root.querySelectorAll<HTMLElement>("[data-i18n]").forEach(element => {
      element.textContent = text(element.dataset.i18n as MessageKey);
    });
    root.querySelectorAll<HTMLElement>("[data-i18n-aria]").forEach(element => {
      element.setAttribute("aria-label", text(element.dataset.i18nAria as MessageKey));
    });
    const state = getState();
    root.querySelector("#lava-pause")!.textContent = text(state.paused ? "resume" : "pause");
    root.querySelector("#lava-pause")!.setAttribute("aria-pressed", String(state.paused));
    root.querySelector("#lava-theme")!.textContent = text(state.light ? "darkTheme" : "lightTheme");
    root.querySelector("#lava-mode")!.textContent = text(state.reduced ? "reduced" : state.paused ? "paused" : state.action ? "action" : "calm");
    root.querySelector("#lava-status")!.textContent = state.error ? text(state.error)
      : state.selectedPath ? translate(language, "selected", { path: state.selectedPath })
      : translate(language, "counts", { notes: state.noteCount, folders: state.folderCount });
    toggle.textContent = hidden ? "+" : text("hideUi");
    toggle.title = text(hidden ? "showHint" : "hideHint");
    toggle.setAttribute("aria-label", text(hidden ? "showUi" : "hideUi"));
    toggle.setAttribute("aria-expanded", String(!hidden));
    languageButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.lavaLanguage === language)));
  }
  function setHidden(value: boolean): void {
    hidden = value;
    root.classList.toggle("lava-ui-hidden", hidden);
    // Move the same button out of the hidden toolbar; there is always a visible escape route.
    (hidden ? root : toggleParent).appendChild(toggle);
    refresh();
    toggle.focus({ preventScroll: true });
  }
  const onToggle = () => setHidden(!hidden);
  toggle.addEventListener("click", onToggle);
  cleanup.push(() => toggle.removeEventListener("click", onToggle));
  const onKey = (event: KeyboardEvent) => {
    if (event.key === "Escape" && hidden) { event.preventDefault(); setHidden(false); }
  };
  root.ownerDocument.addEventListener("keydown", onKey);
  cleanup.push(() => root.ownerDocument.removeEventListener("keydown", onKey));
  languageButtons.forEach(button => {
    const onLanguage = () => {
      language = normalizeLanguage(button.dataset.lavaLanguage);
      try { storage?.setItem(STORAGE_KEY, language); } catch { /* Translation still works without persistence. */ }
      refresh();
    };
    button.addEventListener("click", onLanguage);
    cleanup.push(() => button.removeEventListener("click", onLanguage));
  });
  refresh();
  return {
    refresh,
    get language(): Language { return language; },
    dispose(): void {
      cleanup.forEach(remove => remove());
      root.classList.remove("lava-ui-hidden");
      toggleParent.appendChild(toggle);
    },
  };
}
