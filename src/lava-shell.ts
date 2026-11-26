import * as THREE from "three";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { lavaBalls } from "../demo/lava/motion";
import { hash } from "./graph";
import type { Point3 } from "./layout";

export class LavaShells {
  readonly group = new THREE.Group();
  private meshes: { mesh: MarchingCubes; phase: number }[];

  constructor(folders: { name: string; color: string; center: Point3 }[]) {
    this.group.visible = false;
    this.meshes = folders.slice(0, 8).map(folder => {
      const color = new THREE.Color(folder.color);
      const material = new THREE.MeshPhysicalMaterial({
        color, metalness: 0.16, roughness: 0.22, clearcoat: 1,
        transparent: true, opacity: 0.38, depthWrite: false,
        emissive: color, emissiveIntensity: 0.035,
      });
      const mesh = new MarchingCubes(28, material, false, false, 10000);
      mesh.isolation = 65;
      mesh.scale.setScalar(28);
      mesh.position.fromArray(folder.center);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return { mesh, phase: hash(folder.name) / 0xffffffff * Math.PI * 2 };
    });
  }

  update(enabled: boolean, time: number, action: number): void {
    this.group.visible = enabled;
    if (!enabled) return;
    for (const { mesh, phase } of this.meshes) {
      mesh.reset();
      for (const ball of lavaBalls(time, phase, action)) mesh.addBall(ball.x, ball.y, ball.z, ball.strength, 12);
      mesh.update();
    }
  }

  dispose(): void {
    for (const { mesh } of this.meshes) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.meshes = [];
    this.group.clear();
  }
}
