import { expect, test } from "bun:test";
import { buildGraph } from "./graph";
import { createLayout, samplePosition, cameraFitScale } from "./layout";

const graph = buildGraph(
  ["Work/a.md", "Work/b.md", "Work/Child/c.md", "Life/d.md", "root.md"].map(path => ({ path, basename: path })),
  {}, { query: "", folder: "", maxNodes: 2000, showOrphans: true },
);
test("layout is deterministic, truly 3D and finite", () => {
  const a = createLayout(graph, 1), b = createLayout(graph, 1);
  expect(a).toEqual(b);
  const positions = graph.nodes.map((_, i) => samplePosition(a, i, 0, 0));
  expect(new Set(positions.map(p => p[2])).size).toBeGreaterThan(2);
  expect(positions.flat().every(Number.isFinite)).toBe(true);
});
test("nested folder centers stay nearer their parent than unrelated top-level folders", () => {
  const layout = createLayout(graph, 1);
  const distance = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
  expect(distance(layout.centers["Work"], layout.centers["Work/Child"]))
    .toBeLessThan(distance(layout.centers["Work"], layout.centers["Life"]));
});
test("zero intensity is static, nonzero motion is bounded and continuous", () => {
  const layout = createLayout(graph, 1);
  expect(samplePosition(layout, 0, 0, 0)).toEqual(samplePosition(layout, 0, 100, 0));
  const a = samplePosition(layout, 0, 4, 1), b = samplePosition(layout, 0, 4.001, 1);
  expect(a).not.toEqual(samplePosition(layout, 0, 8, 1));
  expect(Math.hypot(...a.map((v, i) => v - b[i]))).toBeLessThan(0.1);
  for (const t of [0, 1, 100, 1e5]) {
    const point = samplePosition(layout, 0, t, 2);
    expect(point.every(Number.isFinite)).toBe(true);
    expect(Math.hypot(...point)).toBeLessThan(layout.radius * 2);
  }
});
test("empty and single-note layouts stay valid", () => {
  const empty = createLayout({ nodes: [], edges: [], folders: [], total: 0 }, 1);
  expect(Number.isFinite(empty.radius)).toBe(true);
  const one = createLayout({ ...graph, nodes: [graph.nodes[0]], folders: ["Work"], edges: [], total: 1 }, 1);
  expect(samplePosition(one, 0, 2, 1).every(Number.isFinite)).toBe(true);
});
test("portrait panes move the camera back to avoid clipping the graph horizontally", () => {
  expect(cameraFitScale(2)).toBe(1);
  expect(cameraFitScale(1)).toBe(1);
  expect(cameraFitScale(0.5)).toBe(2);
  expect(cameraFitScale(0)).toBe(1);
});
