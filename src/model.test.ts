import { describe, expect, test } from "bun:test";
import { buildGraph, folderOf } from "./graph";
import { sanitizeSettings } from "./config";

const files = ["a.md", "Work/b.md", "Work/Deep/в.md", "Workish/c.md"].map(path => ({
  path, basename: path.split("/").pop()!.slice(0, -3),
}));
const options = { query: "", folder: "", maxNodes: 2000, showOrphans: true };
describe("graph", () => {
  test("empty vault produces an empty graph", () => {
    expect(buildGraph([], {}, options)).toEqual({ nodes: [], edges: [], folders: [], total: 0 });
  });
  test("deduplicates reciprocal links, ignores self and missing notes", () => {
    const graph = buildGraph(files, { "a.md": { "a.md": 1, "Work/b.md": 3, "missing.md": 1 }, "Work/b.md": { "a.md": 1 } }, options);
    expect(graph.edges).toHaveLength(1);
    expect(graph.nodes.find(n => n.path === "a.md")?.degree).toBe(1);
    expect(graph.nodes.find(n => n.path === "Work/b.md")?.degree).toBe(1);
  });
  test("folder filtering includes children but not similar prefixes", () => {
    expect(buildGraph(files, {}, { ...options, folder: "Work" }).nodes.map(n => n.path).sort())
      .toEqual(["Work/Deep/в.md", "Work/b.md"].sort());
  });
  test("root folder selection includes only root notes", () => {
    expect(buildGraph(files, {}, { ...options, folder: "/" }).nodes.map(n => n.path)).toEqual(["a.md"]);
  });
  test("search accepts Unicode and caps nodes without dangling edges", () => {
    expect(buildGraph(files, {}, { ...options, query: "В" }).nodes.map(n => n.path)).toEqual(["Work/Deep/в.md"]);
    const graph = buildGraph(files, { "a.md": { "Work/b.md": 1 } }, { ...options, maxNodes: 1 });
    expect(graph.total).toBe(4);
    expect(graph.nodes).toHaveLength(1);
    expect(graph.edges).toEqual([]);
  });
  test("hides isolated notes and identifies root folder", () => {
    expect(buildGraph(files, {}, { ...options, showOrphans: false }).nodes).toEqual([]);
    expect(folderOf("Note.md")).toBe("/");
  });
});
describe("saved settings", () => {
  test("invalid settings retain safe defaults", () => {
    const settings = sanitizeSettings({ nodeSize: NaN, glow: Infinity, motion: -5, maxNodes: 50000, palette: "constructor", autoRotate: "yes" });
    expect(settings.nodeSize).toBe(1);
    expect(settings.glow).toBe(0.8);
    expect(settings.motion).toBe(0);
    expect(settings.maxNodes).toBe(10000);
    expect(settings.palette).toBe("aurora");
    expect(settings.autoRotate).toBe(true);
  });
  test("null, primitive values and arrays are safe", () => {
    for (const input of [null, false, 42, "oops", []]) {
      expect(sanitizeSettings(input).palette).toBe("aurora");
    }
  });
  test("only real hexadecimal folder colors are retained including prototype-like names", () => {
    const settings = sanitizeSettings({ folderColors: JSON.parse('{"__proto__":"#123456","constructor":"#abcdef","Ideas":"red","Work":"#112233"}') });
    expect(Object.getPrototypeOf(settings.folderColors)).toBeNull();
    expect(settings.folderColors["__proto__"]).toBe("#123456");
    expect(settings.folderColors.constructor as unknown).toBe("#abcdef");
    expect(settings.folderColors.Ideas).toBeUndefined();
    expect(settings.folderColors.Work).toBe("#112233");
  });
});
