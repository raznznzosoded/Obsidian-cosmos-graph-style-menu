import { expect, test } from "bun:test";
import * as THREE from "three";
import { LavaGlowLayer } from "./lava-glow";

const folders = [
  { name: "Ideas", color: "#b48aff", center: [-20, 10, 0] },
  { name: "Music", color: "#ffb35a", center: [20, -10, 5] },
];
const camera = new THREE.PerspectiveCamera();
const options = { camera, time: 0, intensity: 0.9, enabled: true, selectedFolder: -1, lightTheme: false, action: 0 };

test("lava glow is separately switchable and zero strength fully disables it", () => {
  const glow = new LavaGlowLayer(folders);
  glow.update(options);
  expect(glow.group.visible).toBe(true);
  glow.update({ ...options, enabled: false });
  expect(glow.group.visible).toBe(false);
  glow.update({ ...options, intensity: 0 });
  expect(glow.group.visible).toBe(false);
  glow.update({ ...options, intensity: NaN });
  expect(glow.group.visible).toBe(false);
});
test("glow respects folder selection, stays anchored and receives animated time", () => {
  const glow = new LavaGlowLayer(folders);
  glow.update({ ...options, time: 12, selectedFolder: 1 });
  const first = glow.group.children[0] as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  const second = glow.group.children[1] as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  expect(first.visible).toBe(false);
  expect(second.visible).toBe(true);
  expect(second.position.toArray()).toEqual([20, -10, 5]);
  expect(second.material.uniforms.uTime.value).toBe(12);
  const positions = Array.from(second.geometry.getAttribute("position").array);
  glow.update({ ...options, time: 18, selectedFolder: 1 });
  expect(second.material.uniforms.uTime.value).toBe(18);
  expect(Array.from(second.geometry.getAttribute("position").array)).not.toEqual(positions);
  expect(Array.from(second.geometry.getAttribute("size").array).every(size => size > 0 && size <= 1)).toBe(true);
  expect(Array.from(second.geometry.getAttribute("position").array).every(value => Math.abs(value) < 20)).toBe(true);
  expect(second.position.toArray()).toEqual([20, -10, 5]);
});
test("tiny particles use light-theme blending without changing folder positions", () => {
  const glow = new LavaGlowLayer(folders);
  camera.position.set(10, 20, 80); camera.lookAt(0, 0, 0);
  glow.update({ ...options, lightTheme: true, intensity: 100 });
  const plane = glow.group.children[0] as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  expect(plane.material.blending).toBe(THREE.NormalBlending);
  expect(plane.material.uniforms.uStrength.value).toBeLessThanOrEqual(2);
  expect(plane.geometry.getAttribute("position").count).toBe(140);
  expect(plane.position.toArray()).toEqual([-20, 10, 0]);
  glow.update(options);
  expect(plane.material.blending).toBe(THREE.AdditiveBlending);
});

test("disposing a glow layer releases its geometry and material", () => {
  const glow = new LavaGlowLayer(folders);
  const points = glow.group.children[0] as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  let geometryDisposed = false;
  let materialDisposed = false;
  points.geometry.addEventListener("dispose", () => { geometryDisposed = true; });
  points.material.addEventListener("dispose", () => { materialDisposed = true; });
  glow.dispose();
  expect(geometryDisposed).toBe(true);
  expect(materialDisposed).toBe(true);
  expect(glow.group.children.length).toBe(0);
});
