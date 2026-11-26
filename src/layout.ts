import { hash, random, type GraphData } from "./graph";

export type Point3 = [number, number, number];
export interface Layout {
  centers: Record<string, Point3>;
  points: { center: Point3; offset: Point3; phase: number }[];
  radius: number;
}
export function cameraFitScale(aspect: number): number {
  return aspect > 0 && Number.isFinite(aspect) ? Math.max(1, 1 / aspect) : 1;
}

export function createLayout(data: GraphData, spread: number): Layout {
  const centers = Object.create(null) as Record<string, Point3>;
  const roots = [...new Set(data.folders.map(folder => folder === "/" ? "/" : folder.split("/")[0]))].sort();
  const distance = (42 + Math.sqrt(roots.length) * 9) * spread;
  roots.forEach((root, i) => {
    const y = 1 - 2 * (i + 0.5) / roots.length;
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    const r = Math.sqrt(1 - y * y);
    centers[root] = roots.length === 1 ? [0, 0, 0] : [Math.cos(angle) * r * distance, y * distance * 0.8, Math.sin(angle) * r * distance];
  });
  for (const folder of [...data.folders].sort((a, b) => a.split("/").length - b.split("/").length)) {
    if (centers[folder]) continue;
    const parts = folder.split("/");
    for (let depth = 2; depth <= parts.length; depth++) {
      const path = parts.slice(0, depth).join("/");
      if (centers[path]) continue;
      const parent = centers[parts.slice(0, depth - 1).join("/")];
      const rng = random(hash(path));
      centers[path] = parent.map(v => v + (rng() - 0.5) * 30 * spread / Math.sqrt(depth)) as Point3;
    }
  }
  const counts = new Map<string, number>();
  data.nodes.forEach(node => counts.set(node.folder, (counts.get(node.folder) ?? 0) + 1));
  let radius = 20;
  const points = data.nodes.map(node => {
    const rng = random(hash(node.path));
    const theta = rng() * Math.PI * 2, z = rng() * 2 - 1;
    const clusterRadius = 8 + Math.cbrt(counts.get(node.folder) ?? 1) * 3.5;
    const r = Math.cbrt(rng()) * clusterRadius / (1 + Math.log1p(node.degree) * 0.12);
    const offset: Point3 = [Math.cos(theta) * Math.sqrt(1 - z * z) * r, z * r, Math.sin(theta) * Math.sqrt(1 - z * z) * r];
    const center = centers[node.folder] ?? [0, 0, 0];
    radius = Math.max(radius, Math.hypot(...center) + clusterRadius + 12);
    return { center, offset, phase: rng() * Math.PI * 2 };
  });
  return { centers, points, radius };
}

export function samplePosition(layout: Layout, index: number, time: number, intensity: number): Point3 {
  const { center, offset, phase } = layout.points[index];
  const breath = 1 + intensity * (0.035 * Math.sin(time * 0.85) + 0.025 * Math.sin(time * 1.3 + phase));
  const angle = intensity * 0.12 * Math.sin(time * 0.22 + phase * 0.15);
  const x = offset[0] * Math.cos(angle) - offset[2] * Math.sin(angle);
  const z = offset[0] * Math.sin(angle) + offset[2] * Math.cos(angle);
  return [
    center[0] * (1 + (breath - 1) * 0.4) + x * breath + Math.sin(time * 0.4 + phase) * intensity * 0.6,
    center[1] * (1 + (breath - 1) * 0.4) + offset[1] * breath + Math.cos(time * 0.37 + phase) * intensity * 0.6,
    center[2] * (1 + (breath - 1) * 0.4) + z * breath + Math.sin(time * 0.31 + phase) * intensity * 0.6,
  ];
}
