import { ItemView, Notice, TFile, WorkspaceLeaf } from "obsidian";
import type FolderCosmosPlugin from "./main";
import { buildGraph, folderOf } from "./graph";
import { CosmosPanel } from "./panel";
import type { CosmosSettings } from "./config";

export const VIEW_TYPE = "folder-cosmos-view";

export class CosmosView extends ItemView {
  private panel?: CosmosPanel;
  private intersection?: IntersectionObserver;
  private query = "";
  private folder = "";

  constructor(leaf: WorkspaceLeaf, private plugin: FolderCosmosPlugin) { super(leaf); }
  getViewType(): string { return VIEW_TYPE; }
  getDisplayText(): string { return "Folder Cosmos"; }
  getIcon(): string { return "orbit"; }

  async onOpen(): Promise<void> {
    this.contentEl.empty();
    this.panel = new CosmosPanel(this.contentEl, this.plugin.settings, {
      initialVisible: false,
      onSelect: (path, newLeaf) => {
        const file = this.app.vault.getAbstractFileByPath(path);
        if (!(file instanceof TFile)) { new Notice("Эта заметка уже удалена или переименована."); this.refresh(); return; }
        // Use another leaf so opening a note does not replace the 3D graph.
        const target = this.app.workspace.getLeaf(newLeaf ? "tab" : false);
        const leaf = target === this.leaf ? this.app.workspace.getLeaf("tab") : target;
        void leaf.openFile(file).catch(error => {
          console.error("Folder Cosmos: note open failed", error);
          new Notice("Не удалось открыть заметку.");
        });
      },
      onFilter: (query, folder) => { this.query = query; this.folder = folder; this.refresh(true); },
      onSettings: async (settings, rebuild) => {
        this.plugin.settings = settings;
        await this.plugin.saveSettings(rebuild);
      },
    });
    this.intersection = new IntersectionObserver(entries => {
      this.panel?.setVisible(entries.some(entry => entry.isIntersecting));
    });
    this.intersection.observe(this.contentEl);
    this.refresh();
  }

  refresh(resetCamera = false): void {
    if (!this.panel) return;
    const files = this.app.vault.getMarkdownFiles();
    this.panel.setFolders([...new Set(files.map(file => folderOf(file.path)))].sort());
    this.panel.setData(buildGraph(files, this.app.metadataCache.resolvedLinks, {
      query: this.query, folder: this.folder,
      maxNodes: this.plugin.settings.maxNodes, showOrphans: this.plugin.settings.showOrphans,
    }), !resetCamera);
  }
  updateSettings(settings: CosmosSettings): void { this.panel?.updateSettings(settings); }
  async onClose(): Promise<void> {
    this.intersection?.disconnect();
    this.panel?.dispose();
    this.panel = undefined;
    this.contentEl.empty();
  }
}
