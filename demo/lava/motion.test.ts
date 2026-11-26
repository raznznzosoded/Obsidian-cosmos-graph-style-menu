import { expect, test } from "bun:test";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { MeshBasicMaterial } from "three";
import { lavaBalls, noteWander } from "./motion";

test("note wandering is bounded, smooth, independent and can be disabled", () => {
  expect(noteWander(0, 1, 0).every(value => value === 0)).toBe(true);
  expect(noteWander(100, 2, 0).every(value => value === 0)).toBe(true);
  expect(noteWander(4, 1, 0.45)).toEqual(noteWander(4, 1, 0.45));
  expect(noteWander(4, 1, 0.45)).not.toEqual(noteWander(4, 2, 0.45));
  for (const time of [0, 1, 100, 10000]) {
    const a = noteWander(time, 1.5, 0.45), b = noteWander(time + 0.001, 1.5, 0.45);
    a.forEach((v, i) => {
      expect(Math.abs(v)).toBeLessThanOrEqual(0.45);
      expect(Math.abs(v - b[i])).toBeLessThan(0.001);
    });
  }
});

test("liquid sources are deterministic, finite, inside the field and continuous", () => {
  expect(lavaBalls(4, 1, 0)).toEqual(lavaBalls(4, 1, 0));
  for (const time of [0, 1, 10, 100]) {
    const balls = lavaBalls(time, 2, 1), next = lavaBalls(time + 0.001, 2, 1);
    balls.forEach((ball, i) => {
      expect([ball.x, ball.y, ball.z, ball.strength].every(Number.isFinite)).toBe(true);
      for (const axis of ["x", "y", "z"] as const) {
        expect(ball[axis]).toBeGreaterThan(0);
        expect(ball[axis]).toBeLessThan(1);
        expect(Math.abs(ball[axis] - next[i][axis])).toBeLessThan(0.001);
      }
    });
  }
});

/** Count real mesh components, not an animation flag or an imitation of its field. */
function components(mesh: MarchingCubes): number {
  const points = mesh.geometry.getAttribute("position");
  const ids = new Map<string, number>(), parent: number[] = [];
  const find = (id: number): number => { while (parent[id] !== id) { parent[id] = parent[parent[id]]; id = parent[id]; } return id; };
  for (let i = 0; i < mesh.geometry.drawRange.count; i += 3) {
    const triangle: number[] = [];
    for (let j = i; j < i + 3; j++) {
      const key = [points.getX(j), points.getY(j), points.getZ(j)].map(v => Math.round(v * 10000)).join(",");
      if (!ids.has(key)) { const id = parent.length; ids.set(key, id); parent.push(id); }
      triangle.push(ids.get(key)!);
    }
    parent[find(triangle[1])] = find(triangle[0]);
    parent[find(triangle[2])] = find(triangle[0]);
  }
  return new Set(parent.map((_, i) => find(i))).size;
}
test("actual marching-cubes geometry splits and merges over the flow cycle", () => {
  const material = new MeshBasicMaterial();
  const mesh = new MarchingCubes(36, material, false, false, 16000);
  mesh.isolation = 65;
  const counts: number[] = [];
  for (let time = 0; time <= 80; time += 4) {
    mesh.reset();
    lavaBalls(time, 0, 0).forEach(ball => mesh.addBall(ball.x, ball.y, ball.z, ball.strength, 10));
    mesh.update();
    expect(mesh.geometry.drawRange.count).toBeGreaterThan(0);
    expect(mesh.count).toBeLessThan(mesh.geometry.getAttribute("position").count);
    counts.push(components(mesh));
  }
  mesh.geometry.dispose(); material.dispose();
  expect(Math.min(...counts)).toBe(1);
  expect(Math.max(...counts)).toBeGreaterThan(1);
});
