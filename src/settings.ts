import { App, PluginSettingTab, Setting } from "obsidian";
import type FolderCosmosPlugin from "./main";
import type { CosmosSettings } from "./config";

export class CosmosSettingTab extends PluginSettingTab {
  constructor(app: App, private plugin: FolderCosmosPlugin) { super(app, plugin); }
  display(): void {
    const { containerEl } = this;
    containerEl.empty();
    new Setting(containerEl).setName("Оформление графа").setHeading();
    containerEl.createEl("p", { text: "Настоящий 3D-граф. Всё обрабатывается локально, содержимое заметок никуда не отправляется." });
    new Setting(containerEl).setName("Фон").addDropdown(dropdown => dropdown
      .addOptions({ theme: "Из темы Obsidian", dark: "Тёмный", light: "Светлый" })
      .setValue(this.plugin.settings.background).onChange(async value => {
        this.plugin.settings.background = value as CosmosSettings["background"]; await this.plugin.saveSettings();
      }));
    new Setting(containerEl).setName("Палитра папок").addDropdown(dropdown => dropdown
      .addOptions({ aurora: "Северное сияние", pastel: "Пастель", vivid: "Насыщенная" })
      .setValue(this.plugin.settings.palette).onChange(async value => {
        this.plugin.settings.palette = value as CosmosSettings["palette"]; await this.plugin.saveSettings();
      }));
    this.slider("Размер узлов", "nodeSize", 0.4, 2.5, 0.1);
    this.slider("Прозрачность связей", "linkOpacity", 0, 0.6, 0.02);
    this.slider("Интенсивность движения", "motion", 0, 2, 0.05);
    this.slider("Свечение", "glow", 0, 2, 0.1);
    this.slider("Расстояние между папками", "clusterSpread", 0.5, 2, 0.1);
    new Setting(containerEl).setName("Лимит заметок").setDesc("Больше узлов — выше нагрузка на видеокарту. При превышении показывается часть графа.")
      .addDropdown(dropdown => dropdown.addOptions({ "500": "500", "1000": "1 000", "2000": "2 000", "5000": "5 000", "10000": "10 000" })
        .setValue(String(this.plugin.settings.maxNodes)).onChange(async value => {
          this.plugin.settings.maxNodes = Number(value); await this.plugin.saveSettings(true);
        }));
    for (const [key, label, description] of [
      ["showOrphans", "Заметки без связей", "Показывать заметки, у которых нет ссылок на другие заметки."],
      ["autoRotate", "Вращать камеру", "Медленное вращение вокруг графа."],
      ["reducedMotion", "Уменьшить движение", "Отключает перемещение, переливание и световые импульсы, в том числе в режиме «Действие»."],
    ] as const) {
      new Setting(containerEl).setName(label).setDesc(description).addToggle(toggle => toggle
        .setValue(this.plugin.settings[key]).onChange(async value => {
          this.plugin.settings[key] = value; await this.plugin.saveSettings(key === "showOrphans");
        }));
    }
    new Setting(containerEl).setName("Цвета папок").setHeading();
    containerEl.createEl("p", { text: "Задайте цвет папки в легенде графа. Сброс вернёт автоматическую палитру." });
    new Setting(containerEl).setName("Сбросить цвета папок").addButton(button => button.setButtonText("Сбросить").onClick(async () => {
      this.plugin.settings.folderColors = {}; await this.plugin.saveSettings();
    }));
  }
  private slider(name: string, key: "nodeSize" | "linkOpacity" | "motion" | "glow" | "clusterSpread", min: number, max: number, step: number): void {
    new Setting(this.containerEl).setName(name).addSlider(slider => slider
      .setLimits(min, max, step).setValue(this.plugin.settings[key])
      .onChange(async value => { this.plugin.settings[key] = value; await this.plugin.saveSettings(); }));
  }
}
