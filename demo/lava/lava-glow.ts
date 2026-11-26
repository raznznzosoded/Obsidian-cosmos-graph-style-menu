import * as THREE from "three";
import { hash, random } from "../../src/graph";

interface GlowFolder { name: string; color: string; center: readonly number[] }
interface GlowFrame {
  camera: THREE.Camera;
  time: number;
  intensity: number;
  enabled: boolean;
  selectedFolder: number;
  lightTheme: boolean;
  action: number;
  viewportHeight?: number;
}

/** Small flowing lava specks, not a large background glow or a liquid shell. */
export class LavaGlowLayer {
  readonly group = new THREE.Group();
  private layers: {
    points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
    seeds: { x: number; y: number; z: number; phase: number }[];
  }[];

  constructor(folders: GlowFolder[]) {
    this.group.visible = false;
    this.layers = folders.map(folder => {
      const base = new THREE.Color(folder.color);
      const rng = random(hash(folder.name));
      const count = 140;
      const positions = new Float32Array(count * 3), colors = new Float32Array(count * 3);
      const sizes = new Float32Array(count), phases = new Float32Array(count);
      const seeds = Array.from({ length: count }, (_, i) => {
        const angle = rng() * Math.PI * 2, z = rng() * 2 - 1, radius = Math.cbrt(rng()) * 17;
        const seed = {
          x: Math.cos(angle) * Math.sqrt(1 - z * z) * radius,
          y: z * radius,
          z: Math.sin(angle) * Math.sqrt(1 - z * z) * radius,
          phase: rng() * Math.PI * 2,
        };
        positions.set([seed.x, seed.y, seed.z], i * 3);
        base.clone().offsetHSL((rng() - 0.5) * 0.12, 0.05, 0.04).toArray(colors, i * 3);
        sizes[i] = 0.35 + rng() * 0.65;
        phases[i] = seed.phase;
        return seed;
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      geometry.setAttribute("size", new THREE.BufferAttribute(sizes, 1));
      geometry.setAttribute("phase", new THREE.BufferAttribute(phases, 1));
      const material = new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 }, uStrength: { value: 0 },
          uScale: { value: 1 },
        },
        vertexColors: true, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
        vertexShader: `
          attribute float size, phase;
          uniform float uTime, uScale;
          varying vec3 vColor;
          varying float vPulse;
          void main() {
            float shimmer = 0.5 + 0.5 * sin(uTime * 0.55 + phase);
            vColor = mix(color, color.zxy, shimmer * 0.12);
            vPulse = 0.55 + shimmer * 0.45;
            vec4 point = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * point;
            gl_PointSize = clamp(size * uScale / max(1.0, -point.z), 1.0, 12.0);
          }`,
        fragmentShader: `
          uniform float uStrength;
          varying vec3 vColor;
          varying float vPulse;
          void main() {
            float r = length(gl_PointCoord - 0.5) * 2.0;
            if (r > 1.0) discard;
            float alpha = exp(-r * r * 4.0) * pow(1.0 - r, 1.2) * uStrength * vPulse;
            gl_FragColor = vec4(vColor, alpha);
          }`,
      });
      const points = new THREE.Points(geometry, material);
      points.position.fromArray(folder.center);
      points.frustumCulled = false;
      this.group.add(points);
      return { points, seeds };
    });
  }
  update(frame: GlowFrame): void {
    const intensity = Number.isFinite(frame.intensity) ? THREE.MathUtils.clamp(frame.intensity, 0, 2) : 0;
    this.group.visible = frame.enabled && intensity > 0;
    if (!this.group.visible) return;
    this.layers.forEach(({ points, seeds }, index) => {
      points.visible = frame.selectedFolder < 0 || frame.selectedFolder === index;
      if (!points.visible) return;
      const uniforms = points.material.uniforms;
      uniforms.uTime.value = frame.time;
      uniforms.uStrength.value = intensity * (frame.lightTheme ? 0.55 : 1) * (1 + frame.action * 0.3);
      uniforms.uScale.value = (frame.viewportHeight ?? 800) * frame.camera.projectionMatrix.elements[5] * 0.5;
      const positions = points.geometry.getAttribute("position");
      seeds.forEach((seed, i) => {
        const angle = frame.time * 0.055 + Math.sin(frame.time * 0.17 + seed.phase) * 0.12;
        const cos = Math.cos(angle), sin = Math.sin(angle);
        positions.setXYZ(i,
          seed.x * cos - seed.z * sin + Math.sin(frame.time * 0.31 + seed.phase) * 0.7,
          seed.y + Math.sin(frame.time * 0.26 + seed.phase) * 1.4,
          seed.x * sin + seed.z * cos + Math.cos(frame.time * 0.29 + seed.phase) * 0.7);
      });
      positions.needsUpdate = true;
      const blending = frame.lightTheme ? THREE.NormalBlending : THREE.AdditiveBlending;
      if (points.material.blending !== blending) {
        points.material.blending = blending;
        points.material.needsUpdate = true;
      }
    });
  }

  dispose(): void {
    for (const { points } of this.layers) {
      points.geometry.dispose();
      points.material.dispose();
    }
    this.layers = [];
    this.group.clear();
  }
}
