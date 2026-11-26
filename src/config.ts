export interface CosmosSettings {
  nodeSize: number;
  linkOpacity: number;
  motion: number;
  glow: number;
  lavaGlow: boolean;
  lavaGlowIntensity: number;
  lavaShell: boolean;
  wander: number;
  clusterSpread: number;
  maxNodes: number;
  showOrphans: boolean;
  autoRotate: boolean;
  reducedMotion: boolean;
  background: "theme" | "dark" | "light";
  palette: "aurora" | "pastel" | "vivid";
  folderColors: Record<string, string>;
}
export const DEFAULT_SETTINGS: CosmosSettings = {
  nodeSize: 1, linkOpacity: 0.15, motion: 0.65, glow: 0.8,
  lavaGlow: false, lavaGlowIntensity: 0.9, lavaShell: false, wander: 0.45,
  clusterSpread: 1, maxNodes: 2000, showOrphans: true,
  autoRotate: true, reducedMotion: false, background: "theme",
  palette: "aurora", folderColors: {},
};
export const PALETTES = {
  aurora: ["#76b8ff", "#b18bff", "#ee8ccc", "#6ddfc0", "#efbf71", "#7ed3f0", "#f18b98"],
  pastel: ["#a5b4fc", "#c4b5fd", "#f9a8d4", "#99dfc4", "#f5d49b", "#9bd7ec", "#f3b7a7"],
  vivid: ["#4595ff", "#9955ff", "#ff4598", "#22cfa4", "#ffae32", "#22c6ed", "#ff655e"],
};
export function sanitizeSettings(value: unknown): CosmosSettings {
  const source = value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown> : {};
  const settings = { ...DEFAULT_SETTINGS };
  const ranges = { nodeSize: [0.4, 2.5], linkOpacity: [0, 0.6], motion: [0, 2], glow: [0, 2], clusterSpread: [0.5, 2], maxNodes: [100, 10000], lavaGlowIntensity: [0, 2], wander: [0, 3] };
  for (const key of Object.keys(ranges) as (keyof typeof ranges)[]) {
    const number = source[key], [min, max] = ranges[key];
    if (typeof number === "number" && Number.isFinite(number)) settings[key] = Math.min(max, Math.max(min, number));
  }
  settings.maxNodes = Math.round(settings.maxNodes);
  for (const key of ["showOrphans", "autoRotate", "reducedMotion", "lavaGlow", "lavaShell"] as const) {
    if (typeof source[key] === "boolean") settings[key] = source[key];
  }
  if (source.background === "theme" || source.background === "light" || source.background === "dark") settings.background = source.background;
  if (source.palette === "aurora" || source.palette === "pastel" || source.palette === "vivid") settings.palette = source.palette;
  settings.folderColors = Object.create(null) as Record<string, string>;
  const colors = source.folderColors;
  if (colors && typeof colors === "object" && !Array.isArray(colors)) {
    for (const [folder, color] of Object.entries(colors)) {
      if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) settings.folderColors[folder] = color;
    }
  }
  return settings;
}
