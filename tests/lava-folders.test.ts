import { expect, test } from "bun:test";
import { lavaFolders } from "../src/lava-folders";
import { sanitizeSettings } from "../src/config";

test("Lava uses real folder centers and safely handles an empty graph", () => {
  expect(lavaFolders([], {}, sanitizeSettings(null))).toEqual([]);
  const folders = lavaFolders(["/", "Projects"], { "/": [0, 0, 0], Projects: [1, 2, 3] }, sanitizeSettings(null));
  expect(folders.map(folder => folder.name)).toEqual(["/", "Projects"]);
  expect(folders[1].center).toEqual([1, 2, 3]);
});

test("Lava limits folder effects to avoid unbounded GPU allocations", () => {
  const names = Array.from({ length: 100 }, (_, i) => `f${i}`);
  const centers = Object.fromEntries(names.map(name => [name, [0, 0, 0] as [number, number, number]]));
  expect(lavaFolders(names, centers, sanitizeSettings(null)).length).toBe(32);
});
