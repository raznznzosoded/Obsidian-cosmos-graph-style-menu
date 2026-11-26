import { Notice, Plugin } from "obsidian";
import { sanitizeSettings, type CosmosSettings } from "./config";
import { CosmosSettingTab } from "./settings";
import { CosmosView, VIEW_TYPE } from "./view";

export default class FolderCosmosPlugin extends Plugin {
  settings: CosmosSettings = sanitizeSettings(null);
  private refreshTimer = 0;
  private saveQueue: Promise<void> = Promise.resolve();
  private unloading = false;

  async onload(): Promise<void> {
    try { this.settings = sanitizeSettings(await this.loadData()); }
    catch (error) {
      console.error("Folder Cosmos: settings load failed", error);
      new Notice("Folder Cosmos: настройки не удалось прочитать. Используются настройки по умолчанию.");
    }
    this.registerView(VIEW_TYPE, leaf => new CosmosView(leaf, this));
    this.addRibbonIcon("orbit", "Открыть Folder Cosmos", () => { void this.openGraph(); });
    this.addCommand({ id: "open-3d-graph", name: "Открыть 3D-граф", callback: () => { void this.openGraph(); } });
    this.addSettingTab(new CosmosSettingTab(this.app, this));
    const refresh = () => this.requestRefresh();
    this.registerEvent(this.app.metadataCache.on("resolved", refresh));
    this.registerEvent(this.app.metadataCache.on("changed", refresh));
    this.registerEvent(this.app.vault.on("create", refresh));
    this.registerEvent(this.app.vault.on("delete", refresh));
    this.registerEvent(this.app.vault.on("rename", refresh));
    this.register(() => window.clearTimeout(this.refreshTimer));
  }
  async openGraph(): Promise<void> {
    const existing = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    const leaf = existing ?? this.app.workspace.getLeaf("tab");
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await this.app.workspace.revealLeaf(leaf);
  }
  private views(): CosmosView[] {
    return this.app.workspace.getLeavesOfType(VIEW_TYPE)
      .map(leaf => leaf.view).filter((view): view is CosmosView => view instanceof CosmosView);
  }
  private requestRefresh(): void {
    window.clearTimeout(this.refreshTimer);
    this.refreshTimer = window.setTimeout(() => {
      for (const view of this.views()) view.refresh();
    }, 450);
  }
  async saveSettings(rebuild = false): Promise<void> {
    this.settings = sanitizeSettings(this.settings);
    const snapshot = sanitizeSettings(this.settings);
    const save = this.saveQueue.catch(() => undefined).then(() => this.saveData(snapshot));
    this.saveQueue = save;
    await save;
    if (this.unloading) return;
    for (const view of this.views()) {
      view.updateSettings(this.settings);
      if (rebuild) view.refresh();
    }
  }
  onunload(): void {
    this.unloading = true;
    window.clearTimeout(this.refreshTimer);
    // Obsidian asks plugins not to detach leaves on unload: the user's layout
    // should survive disabling or updating the plugin.
  }
}
