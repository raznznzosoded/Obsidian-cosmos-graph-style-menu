export interface LavaBall { x: number; y: number; z: number; strength: number }

/** Smooth independent wandering, bounded by amplitude on every axis; never a random teleport. */
export function noteWander(time: number, phase: number, amplitude: number): [number, number, number] {
  return [
    (Math.sin(time * 0.73 + phase) * 0.65 + Math.sin(time * 1.37 + phase * 2.3) * 0.35) * amplitude,
    (Math.sin(time * 0.61 + phase * 1.7) * 0.65 + Math.cos(time * 1.13 + phase * 0.8) * 0.35) * amplitude,
    (Math.cos(time * 0.67 + phase * 1.3) * 0.65 + Math.sin(time * 1.21 + phase * 2.1) * 0.35) * amplitude,
  ];
}

/** Normalized scalar-field sources: the small rising drop can leave and rejoin the body. */
export function lavaBalls(time: number, phase: number, action: number): LavaBall[] {
  const t = time * 0.48;
  const stretch = 1 + action * 0.1;
  return [
    { x: 0.5 + Math.sin(t * 0.6 + phase) * 0.035, y: 0.5, z: 0.5, strength: 1.6 },
    { x: 0.5 + Math.sin(t + phase) * 0.16, y: 0.5 + Math.cos(t * 0.7 + phase) * 0.15, z: 0.5 + Math.cos(t * 0.8 + phase) * 0.12, strength: 1.15 },
    { x: 0.5 - Math.cos(t * 0.8 + phase) * 0.16, y: 0.5 - Math.sin(t * 0.9 + phase) * 0.17, z: 0.5 + Math.sin(t * 0.6 + phase) * 0.12, strength: 1.05 },
    { x: 0.5 + Math.cos(t * 0.7 + phase) * 0.11, y: 0.5 + Math.sin(t * 0.65 + phase) * 0.34 * stretch, z: 0.5 - Math.sin(t + phase) * 0.12, strength: 0.68 },
    { x: 0.5 - Math.sin(t * 0.75 + phase) * 0.27, y: 0.5 - Math.cos(t * 0.55 + phase) * 0.19, z: 0.5 + Math.cos(t * 0.8 + phase) * 0.1, strength: 0.56 },
  ];
}
