import { PALETTES, type CosmosSettings } from "./config";
import { hash } from "./graph";
import type { Point3 } from "./layout";

export function lavaFolders(names: string[], centers: Record<string, Point3>, settings: CosmosSettings): { name: string; color: string; center: Point3 }[] {
  return names.slice(0, 32).filter(name => centers[name] !== undefined).map(name => ({
    name,
    center: centers[name],
    color: Object.prototype.hasOwnProperty.call(settings.folderColors, name)
      ? settings.folderColors[name]
      : PALETTES[settings.palette][hash(name) % PALETTES[settings.palette].length],
  }));
}
