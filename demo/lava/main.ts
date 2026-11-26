import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MarchingCubes } from "three/addons/objects/MarchingCubes.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { hash, random } from "../../src/graph";
import { lavaBalls, noteWander } from "./motion";
import { mountLavaUi, type LavaUiState } from "./ui";
import { LavaGlowLayer } from "./lava-glow";

// Deliberately separate from the installed plugin: a disposable visual experiment.
const folders = [
  { name: "Идеи", color: "#b48aff", count: 165, center: [-36, 20, -6] },
  { name: "Музыка", color: "#ffb35a", count: 125, center: [-28, -22, 12] },
  { name: "Проекты", color: "#63e3c0", count: 185, center: [16, 14, 18] },
  { name: "Книги", color: "#6ebcff", count: 115, center: [36, 22, -27] },
  { name: "Личное", color: "#ff7dab", count: 130, center: [31, -24, 2] },
];
const host = document.querySelector<HTMLElement>("#lava-stage")!;
const tooltip = document.querySelector<HTMLElement>("#lava-tooltip")!;
const settings = { highlights: 1.65, opacity: 0.38, speed: 0.8, glow: 0.85, wander: 0.45, showLava: false, lavaGlow: false, lavaGlowIntensity: 0.9, light: false };
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let paused = false, action = false, actionMix = 0, selectedFolder = -1;
let selectedPath: string | null = null;
let uiError: LavaUiState["error"] = null;
let time = 0, motionTime = 0, frame = 0, last = 0, disposed = false;
const notes: { folder: number; ball: number; offset: THREE.Vector3; name: string; phase: number }[] = [];
const rng = random(74091);
const titles = ["Свет и пространство", "Поток внимания", "Звуковые волны", "Ритм и движение", "Случайные связи"];
folders.forEach((folder, group) => {
  for (let i = 0; i < folder.count; i++) {
    const z = rng() * 2 - 1, angle = rng() * Math.PI * 2, radius = Math.cbrt(rng()) * 4.6;
    notes.push({
      folder: group, ball: i % 5, phase: rng() * Math.PI * 2,
      offset: new THREE.Vector3(Math.cos(angle) * Math.sqrt(1 - z * z) * radius, z * radius, Math.sin(angle) * Math.sqrt(1 - z * z) * radius),
      name: `${folder.name}/${titles[i % titles.length]} ${i + 1}.md`,
    });
  }
});
const links: [number, number][] = [];
for (let i = 0; i < notes.length; i++) {
  for (let n = 0; n < 2; n++) {
    let target = Math.floor(rng() * notes.length);
    if (rng() < 0.9) {
      const start = folders.slice(0, notes[i].folder).reduce((sum, folder) => sum + folder.count, 0);
      target = start + Math.floor(rng() * folders[notes[i].folder].count);
    }
    if (target !== i) links.push([i, target]);
  }
}

const ui = mountLavaUi(document.querySelector<HTMLElement>(".folder-cosmos")!, () => ({
  paused, action, light: settings.light, reduced: reduced.matches,
  selectedPath, error: uiError, noteCount: notes.length, folderCount: folders.length,
}));
addEventListener("pagehide", () => ui.dispose(), { once: true });

function start(): () => void {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.dataset.i18nAria = "canvasDescription";
  host.prepend(renderer.domElement);
  const world = new THREE.Scene();
  world.background = new THREE.Color("#10131c");
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.autoRotateSpeed = 0.24; controls.minDistance = 25; controls.maxDistance = 500;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.025);
  world.environment = environment.texture;
  room.dispose(); pmrem.dispose();
  world.add(new THREE.HemisphereLight(0xb9d5ff, 0x171129, 0.6));
  const key = new THREE.DirectionalLight(0xfff4e5, 4.5);
  key.position.set(-50, 80, 80);
  const rim = new THREE.DirectionalLight(0xa3caff, 3.5);
  rim.position.set(70, 10, -60);
  const fill = new THREE.DirectionalLight(0xffb8df, 1.5);
  fill.position.set(-70, -40, 20);
  world.add(key, rim, fill);
  const blobs = folders.map(folder => {
    const color = new THREE.Color(folder.color);
    const material = new THREE.MeshPhysicalMaterial({
      color, metalness: 0.16, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.035,
      envMapIntensity: 2.2, transparent: true, opacity: settings.opacity, depthWrite: false,
      emissive: color, emissiveIntensity: 0.035, side: THREE.FrontSide,
    });
    const blob = new MarchingCubes(36, material, false, false, 16000);
    blob.isolation = 65;
    blob.scale.setScalar(28);
    blob.position.fromArray(folder.center);
    blob.frustumCulled = false;
    world.add(blob);
    return blob;
  });
  const nodeMaterial = new THREE.MeshPhysicalMaterial({
    metalness: 0.22, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.8,
  });
  const nodes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.32, 10, 8), nodeMaterial, notes.length);
  nodes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  nodes.frustumCulled = false;
  const positions = new Float32Array(notes.length * 3);
  const dummy = new THREE.Object3D();
  notes.forEach((note, i) => nodes.setColorAt(i, new THREE.Color(folders[note.folder].color).lerp(new THREE.Color("#ffffff"), 0.22)));
  world.add(nodes);
  const makeGlow = (count: number) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geometry.setAttribute("size", new THREE.BufferAttribute(new Float32Array(count), 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { scale: { value: 1 }, strength: { value: 1 } },
      vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute float size;
        varying vec3 vColor;
        uniform float scale;
        void main() {
          vColor = color;
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * p;
          gl_PointSize = clamp(size * scale / max(1.0, -p.z), 1.0, 320.0);
        }`,
      fragmentShader: `
        varying vec3 vColor;
        uniform float strength;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          if (r > 1.0) discard;
          float a = exp(-r * r * 3.8) * pow(1.0 - r, 1.5) * strength;
          gl_FragColor = vec4(vColor, a);
        }`,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    world.add(points);
    return points;
  };
  const halos = makeGlow(notes.length);
  const cloudSeeds = folders.flatMap((_, folder) => Array.from({ length: 360 }, (_, i) => ({
    folder, ball: i % 5, phase: rng() * Math.PI * 2,
    offset: new THREE.Vector3((rng() - 0.5) * 14, (rng() - 0.5) * 14, (rng() - 0.5) * 14),
  })));
  const cloud = makeGlow(cloudSeeds.length);
  notes.forEach((note, i) => {
    const color = new THREE.Color(folders[note.folder].color);
    halos.geometry.getAttribute("color").setXYZ(i, color.r, color.g, color.b);
    halos.geometry.getAttribute("size").setX(i, 3.4);
  });
  cloudSeeds.forEach((seed, i) => {
    const color = new THREE.Color(folders[seed.folder].color);
    cloud.geometry.getAttribute("color").setXYZ(i, color.r, color.g, color.b);
    cloud.geometry.getAttribute("size").setX(i, 9 + rng() * 7);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(links.length * 6), 3).setUsage(THREE.DynamicDrawUsage));
  const colors = new Float32Array(links.length * 6);
  links.forEach(([a, b], i) => {
    new THREE.Color(folders[notes[a].folder].color).toArray(colors, i * 6);
    new THREE.Color(folders[notes[b].folder].color).toArray(colors, i * 6 + 3);
  });
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const lines = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.1, depthWrite: false }));
  lines.frustumCulled = false;
  world.add(lines);
  const lavaGlow = new LavaGlowLayer(folders);
  world.add(lavaGlow.group);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(world, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.45, 1.15);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function render(): void {
    if (disposed || document.hidden) return;
    lavaGlow.update({
      camera, time: motionTime, intensity: settings.lavaGlowIntensity, enabled: settings.lavaGlow,
      selectedFolder, lightTheme: settings.light, action: actionMix, viewportHeight: renderer.domElement.height,
    });
    composer.render();
  }
  function reset(): void {
    const center = selectedFolder < 0 ? new THREE.Vector3() : new THREE.Vector3().fromArray(folders[selectedFolder].center);
    const distance = (selectedFolder < 0 ? 148 : 54) * Math.max(1, 1 / camera.aspect);
    camera.position.copy(center).add(new THREE.Vector3(distance * 0.35, distance * 0.16, distance));
    controls.target.copy(center); controls.update(); render();
  }
  function resize(): void {
    if (disposed || !host.clientWidth || !host.clientHeight) return;
    const previous = Math.max(1, 1 / camera.aspect);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    camera.position.sub(controls.target).multiplyScalar(Math.max(1, 1 / camera.aspect) / previous).add(controls.target);
    renderer.setSize(host.clientWidth, host.clientHeight);
    composer.setSize(host.clientWidth, host.clientHeight);
    const pointScale = host.clientHeight * renderer.getPixelRatio() / (2 * Math.tan(THREE.MathUtils.degToRad(22.5)));
    halos.material.uniforms.scale.value = pointScale;
    cloud.material.uniforms.scale.value = pointScale;
    render();
  }
  function updateGeometry(): void {
    const balls = folders.map((folder, i) => lavaBalls(time, hash(folder.name) / 4294967296 * Math.PI * 2, actionMix));
    blobs.forEach((blob, group) => {
      blob.visible = settings.showLava && (selectedFolder < 0 || selectedFolder === group);
      if (!blob.visible) return;
      blob.reset();
      for (const ball of balls[group]) blob.addBall(ball.x, ball.y, ball.z, ball.strength, 10);
      blob.update();
    });
    notes.forEach((note, i) => {
      const ball = balls[note.folder][note.ball];
      dummy.position.fromArray(folders[note.folder].center);
      dummy.position.add(new THREE.Vector3((ball.x - 0.5) * 56, (ball.y - 0.5) * 56, (ball.z - 0.5) * 56)).add(note.offset);
      const wander = noteWander(motionTime, note.phase, settings.wander);
      dummy.position.x += wander[0]; dummy.position.y += wander[1]; dummy.position.z += wander[2];
      positions.set(dummy.position.toArray(), i * 3);
      halos.geometry.getAttribute("position").setXYZ(i, dummy.position.x, dummy.position.y, dummy.position.z);
      halos.geometry.getAttribute("size").setX(i, selectedFolder < 0 || selectedFolder === note.folder ? 3.4 + actionMix * 1.1 : 0);
      const size = 0.75 + (1 + Math.sin(time * 0.7 + note.phase)) * (0.12 + actionMix * 0.16);
      dummy.scale.setScalar(selectedFolder < 0 || selectedFolder === note.folder ? size : 0);
      dummy.updateMatrix(); nodes.setMatrixAt(i, dummy.matrix);
    });
    nodes.instanceMatrix.needsUpdate = true;
    nodes.boundingSphere = null;
    halos.geometry.getAttribute("position").needsUpdate = true;
    halos.geometry.getAttribute("size").needsUpdate = true;
    const cloudPositions = cloud.geometry.getAttribute("position");
    cloudSeeds.forEach((seed, i) => {
      const ball = balls[seed.folder][seed.ball], center = folders[seed.folder].center;
      const curl = Math.sin(time * 0.2 + seed.phase) * 1.2;
      cloudPositions.setXYZ(i,
        center[0] + (ball.x - 0.5) * 56 + seed.offset.x + curl,
        center[1] + (ball.y - 0.5) * 56 + seed.offset.y + Math.cos(time * 0.17 + seed.phase) * 1.2,
        center[2] + (ball.z - 0.5) * 56 + seed.offset.z - curl);
      cloud.geometry.getAttribute("size").setX(i, selectedFolder < 0 || selectedFolder === seed.folder ? 8 + 3 * Math.sin(seed.phase) ** 2 : 0);
    });
    cloudPositions.needsUpdate = true;
    cloud.geometry.getAttribute("size").needsUpdate = true;
    cloud.material.uniforms.strength.value = settings.glow * (settings.light ? 0.09 : 0.035) * (1 + actionMix * 0.45) * (settings.showLava ? 0.35 : 1);
    halos.material.uniforms.strength.value = settings.glow * (settings.light ? 0.2 : 0.45);
    const attr = geometry.getAttribute("position");
    links.forEach(([a, b], i) => {
      const show = selectedFolder < 0 || (notes[a].folder === selectedFolder && notes[b].folder === selectedFolder);
      for (let side = 0; side < 2; side++) {
        const offset = (side ? b : a) * 3;
        attr.setXYZ(i * 2 + side, show ? positions[offset] : 0, show ? positions[offset + 1] : 0, show ? positions[offset + 2] : 0);
      }
    });
    attr.needsUpdate = true;
  }
  function lightSettings(): void {
    blobs.forEach(blob => {
      const material = blob.material as THREE.MeshPhysicalMaterial;
      material.opacity = settings.opacity;
      material.envMapIntensity = settings.highlights * 1.4;
      material.clearcoatRoughness = THREE.MathUtils.lerp(0.12, 0.025, settings.highlights / 3);
    });
    key.intensity = settings.highlights * 2.7;
    rim.intensity = settings.highlights * 2;
    nodeMaterial.envMapIntensity = settings.highlights;
    bloom.strength = settings.light ? 0.12 : 0.22 + settings.highlights * 0.09 + actionMix * 0.15;
    for (const points of [cloud, halos]) {
      points.material.blending = settings.light ? THREE.NormalBlending : THREE.AdditiveBlending;
      points.material.needsUpdate = true;
    }
    updateGeometry();
    render();
  }
  let lastGeometry = -Infinity;
  function tick(now: number): void {
    frame = 0;
    if (disposed || document.hidden) return;
    const dt = last ? Math.min((now - last) / 1000, 0.06) : 0;
    last = now;
    if (!paused && !reduced.matches) {
      time += dt * settings.speed * (1 + actionMix * 0.55);
      motionTime += dt;
      actionMix = THREE.MathUtils.damp(actionMix, action ? 1 : 0, 2.2, dt);
      if (now - lastGeometry > 40) { updateGeometry(); lastGeometry = now; }
      bloom.strength = settings.light ? 0.12 : 0.22 + settings.highlights * 0.09 + actionMix * 0.15;
    }
    controls.autoRotate = !paused && !reduced.matches;
    controls.enableDamping = !paused && !reduced.matches;
    controls.update(dt);
    render();
    if (!paused && !reduced.matches) frame = requestAnimationFrame(tick);
  }
  function sync(): void {
    cancelAnimationFrame(frame); frame = 0; last = 0;
    controls.autoRotate = false;
    controls.enableDamping = !paused && !reduced.matches;
    if (!document.hidden) {
      render();
      if (!paused && !reduced.matches) frame = requestAnimationFrame(tick);
    }
    ui.refresh();
  }
  const cleanups: (() => void)[] = [];
  function listen(element: EventTarget, type: string, listener: EventListener): void {
    element.addEventListener(type, listener); cleanups.push(() => element.removeEventListener(type, listener));
  }
  listen(document.querySelector("#lava-action")!, "click", event => {
    action = !action; (event.currentTarget as HTMLElement).setAttribute("aria-pressed", String(action));
    document.querySelector(".folder-cosmos")!.classList.toggle("is-action", action); sync();
  });
  listen(document.querySelector("#lava-pause")!, "click", event => {
    paused = !paused;
    (event.currentTarget as HTMLElement).setAttribute("aria-pressed", String(paused)); sync();
  });
  listen(document.querySelector("#lava-reset")!, "click", reset);
  listen(document.querySelector("#lava-theme")!, "click", () => {
    settings.light = !settings.light;
    document.body.classList.toggle("theme-light", settings.light);
    world.background = new THREE.Color(settings.light ? "#eef0f7" : "#10131c");
    lightSettings();
    ui.refresh();
  });
  for (const [id, key] of [["lava-highlights", "highlights"], ["lava-opacity", "opacity"], ["lava-speed", "speed"], ["lava-glow", "glow"], ["lava-wander", "wander"], ["lava-aura-strength", "lavaGlowIntensity"]] as const) {
    listen(document.querySelector(`#${id}`)!, "input", event => {
      const input = event.currentTarget as HTMLInputElement;
      settings[key] = Number(input.value);
      document.querySelector(`#${id}-value`)!.textContent = input.value;
      lightSettings();
    });
  }
  listen(document.querySelector("#lava-aura-enable")!, "change", event => {
    settings.lavaGlow = (event.currentTarget as HTMLInputElement).checked;
    document.querySelector<HTMLInputElement>("#lava-aura-strength")!.disabled = !settings.lavaGlow;
    render();
  });
  listen(document.querySelector("#lava-show")!, "change", event => {
    settings.showLava = (event.currentTarget as HTMLInputElement).checked;
    updateGeometry(); render();
  });
  const select = document.querySelector<HTMLSelectElement>("#lava-folder")!;
  folders.forEach((folder, i) => {
    const option = document.createElement("option"); option.value = String(i); option.textContent = folder.name; select.append(option);
    const row = document.createElement("button"); row.type = "button"; row.className = "cosmos-button lava-folder";
    const swatch = document.createElement("span"); swatch.className = "lava-swatch"; swatch.style.backgroundColor = folder.color;
    const label = document.createElement("span"); label.textContent = folder.name;
    const count = document.createElement("span"); count.className = "cosmos-folder-count"; count.textContent = String(folder.count);
    row.append(swatch, label, count);
    listen(row, "click", () => { select.value = String(selectedFolder === i ? -1 : i); select.dispatchEvent(new Event("change")); });
    document.querySelector("#lava-folders")!.append(row);
  });
  listen(select, "change", () => {
    selectedFolder = Number(select.value);
    document.querySelectorAll(".lava-folder").forEach((row, i) => row.setAttribute("aria-pressed", String(i === selectedFolder)));
    updateGeometry(); reset();
  });
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), down = new THREE.Vector2();
  function pick(event: PointerEvent): number {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    camera.updateMatrixWorld(); nodes.updateMatrixWorld();
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObject(nodes)[0]?.instanceId ?? -1;
  }
  listen(renderer.domElement, "pointermove", event => {
    const e = event as PointerEvent, index = pick(e);
    tooltip.hidden = index < 0;
    renderer.domElement.style.cursor = index < 0 ? "grab" : "pointer";
    if (index >= 0) {
      const rect = host.getBoundingClientRect();
      tooltip.textContent = notes[index].name;
      tooltip.style.left = `${Math.max(8, Math.min(e.clientX - rect.left + 12, host.clientWidth - 250))}px`;
      tooltip.style.top = `${Math.max(8, Math.min(e.clientY - rect.top + 12, host.clientHeight - 90))}px`;
    }
  });
  listen(renderer.domElement, "pointerleave", () => { tooltip.hidden = true; });
  listen(renderer.domElement, "pointerdown", event => { const e = event as PointerEvent; down.set(e.clientX, e.clientY); });
  listen(renderer.domElement, "pointerup", event => {
    const e = event as PointerEvent;
    if (e.button !== 0 || down.distanceTo(new THREE.Vector2(e.clientX, e.clientY)) > 5) return;
    const index = pick(e);
    if (index >= 0) { selectedPath = notes[index].name; ui.refresh(); }
  });
  listen(renderer.domElement, "webglcontextlost", event => {
    event.preventDefault(); paused = true; uiError = "contextLost"; sync();
  });
  listen(document, "visibilitychange", sync);
  listen(reduced, "change", sync);
  const onControlChange = () => { if (paused || reduced.matches) render(); };
  controls.addEventListener("change", onControlChange);
  const resizeObserver = new ResizeObserver(resize); resizeObserver.observe(host);
  updateGeometry(); resize(); reset(); lightSettings(); sync();
  return () => {
    disposed = true; cancelAnimationFrame(frame);
    resizeObserver.disconnect(); cleanups.forEach(clean => clean());
    controls.removeEventListener("change", onControlChange); controls.dispose();
    world.traverse(object => {
      const mesh = object as THREE.Mesh; mesh.geometry?.dispose();
      if (mesh.material) (Array.isArray(mesh.material) ? mesh.material : [mesh.material]).forEach(material => material.dispose());
    });
    nodes.dispose(); composer.passes.forEach(pass => pass.dispose()); composer.dispose();
    environment.dispose(); renderer.dispose();
    renderer.forceContextLoss(); renderer.domElement.remove();
  };
}
try {
  const dispose = start();
  addEventListener("pagehide", dispose, { once: true });
} catch (error) {
  console.error("Lava prototype initialization failed", error);
  uiError = "webgl"; ui.refresh();
}
