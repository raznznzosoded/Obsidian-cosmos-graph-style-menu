import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { PALETTES, type CosmosSettings } from "./config";
import { hash, type GraphData } from "./graph";
import { cameraFitScale, createLayout, samplePosition, type Layout } from "./layout";
import { LavaGlowLayer } from "../demo/lava/lava-glow";
import { noteWander } from "../demo/lava/motion";
import { lavaFolders } from "./lava-folders";
import { LavaShells } from "./lava-shell";

export const MAX_EDGES = 18000;
export interface CameraState { position: number[]; target: number[]; fitScale: number }

export function folderColor(folder: string, settings: CosmosSettings): string {
  return Object.prototype.hasOwnProperty.call(settings.folderColors, folder)
    ? settings.folderColors[folder] : PALETTES[settings.palette][hash(folder) % PALETTES[settings.palette].length];
}

function glowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { scale: { value: 1 }, strength: { value: 1 } },
    vertexShader: `
      attribute float size;
      varying vec3 vColor;
      uniform float scale;
      void main() {
        vColor = color;
        vec4 point = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * point;
        gl_PointSize = clamp(size * scale / max(1.0, -point.z), 1.0, 512.0);
      }`,
    fragmentShader: `
      varying vec3 vColor;
      uniform float strength;
      void main() {
        float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
        if (r > 1.0) discard;
        float alpha = exp(-r * r * 5.0) * pow(1.0 - r, 1.5) * strength;
        gl_FragColor = vec4(vColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/** Owns every GPU object, observer, listener and animation frame it creates. */
export class CosmosScene {
  private renderer: THREE.WebGLRenderer;
  private world = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(48, 1, 0.1, 3000);
  private controls: OrbitControls;
  private layout: Layout;
  private nodes: THREE.InstancedMesh;
  private positions: Float32Array;
  private colors: THREE.Color[] = [];
  private links: THREE.LineSegments;
  private halos: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private haze: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private pulses: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private lavaGlow?: LavaGlowLayer;
  private lavaShells?: LavaShells;
  private selection: THREE.Mesh;
  private edges: [number, number][];
  private tooltip: HTMLDivElement;
  private resizeObserver: ResizeObserver;
  private themeObserver: MutationObserver;
  private motionQuery: MediaQueryList;
  private cleanup: (() => void)[] = [];
  private pointer = new THREE.Vector2(3, 3);
  private raycaster = new THREE.Raycaster();
  private pointerStart = new THREE.Vector2();
  private pointerLocation = new THREE.Vector2();
  private hoverIndex = -1;
  private lastPick = 0;
  private action = false;
  private intensity = 0;
  private paused = false;
  private visible = true;
  private disposed = false;
  private frame = 0;
  private lastTime = 0;
  private time = 0;
  private dark = true;
  private fitScale = 1;
  private dummy = new THREE.Object3D();
  private scratchColor = new THREE.Color();
  private onVisibility = () => this.syncAnimation();
  private onMotion = () => this.syncAnimation();

  constructor(
    private container: HTMLElement,
    private data: GraphData,
    private settings: CosmosSettings,
    private onSelect: (path: string, newLeaf: boolean) => void,
    cameraState?: CameraState,
  ) {
    this.layout = createLayout(data, settings.clusterSpread);
    this.edges = data.edges.slice(0, MAX_EDGES);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.85;
    const canvas = this.renderer.domElement;
    canvas.className = "cosmos-canvas";
    canvas.setAttribute("aria-label", "3D-граф заметок. Перетаскивайте для вращения, используйте колесо для масштаба. Список заметок доступен в панели папок.");
    this.container.appendChild(canvas);
    // Shared with the standalone browser demo, where Obsidian's createEl is unavailable.
    this.tooltip = this.container.ownerDocument.createElement("div");
    this.tooltip.className = "cosmos-tooltip";
    this.tooltip.hidden = true;
    this.container.appendChild(this.tooltip);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.065;
    this.controls.autoRotateSpeed = 0.32;
    this.controls.minDistance = 5;
    this.controls.maxDistance = Math.max(600, this.layout.radius * 8);
    this.resetCamera();
    if (cameraState) {
      this.fitScale = cameraState.fitScale;
      this.camera.position.fromArray(cameraState.position);
      this.controls.target.fromArray(cameraState.target);
      this.controls.update();
    }
    this.positions = new Float32Array(data.nodes.length * 3);
    this.nodes = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 10, 8),
      new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.05 }),
      data.nodes.length,
    );
    this.nodes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.nodes.frustumCulled = false;
    this.world.add(this.nodes, new THREE.HemisphereLight(0xffffff, 0x47556f, 1.8));
    const light = new THREE.DirectionalLight(0xffffff, 1.2);
    light.position.set(80, 150, 100);
    this.world.add(light);
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.edges.length * 6), 3).setUsage(THREE.DynamicDrawUsage));
    lineGeometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(this.edges.length * 6), 3));
    this.links = new THREE.LineSegments(lineGeometry, new THREE.LineBasicMaterial({
      vertexColors: true, transparent: true, opacity: settings.linkOpacity, depthWrite: false,
    }));
    this.links.frustumCulled = false;
    this.world.add(this.links);
    const makePoints = (count: number) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
      geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
      geometry.setAttribute("size", new THREE.BufferAttribute(new Float32Array(count), 1));
      const points = new THREE.Points(geometry, glowMaterial());
      points.frustumCulled = false;
      this.world.add(points);
      return points;
    };
    this.halos = makePoints(data.nodes.length);
    this.haze = makePoints(data.folders.length);
    this.pulses = makePoints(Math.min(this.edges.length, 120));
    this.selection = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.65, depthTest: false }),
    );
    this.selection.visible = false;
    this.world.add(this.selection);
    this.motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.motionQuery.addEventListener("change", this.onMotion);
    this.container.ownerDocument.addEventListener("visibilitychange", this.onVisibility);
    this.cleanup.push(() => this.motionQuery.removeEventListener("change", this.onMotion));
    this.cleanup.push(() => this.container.ownerDocument.removeEventListener("visibilitychange", this.onVisibility));

    const listen = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void) => {
      canvas.addEventListener(type, handler);
      this.cleanup.push(() => canvas.removeEventListener(type, handler));
    };
    listen("pointermove", event => {
      const rect = canvas.getBoundingClientRect();
      this.pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1);
      this.pointerLocation.set(event.clientX - rect.left, event.clientY - rect.top);
      if (this.paused || this.reduced) { this.pick(); this.render(); }
    });
    listen("pointerleave", () => {
      this.pointer.set(3, 3);
      this.hoverIndex = -1;
      this.tooltip.hidden = true;
      this.selection.visible = false;
      this.render();
    });
    listen("pointerdown", event => this.pointerStart.set(event.clientX, event.clientY));
    listen("pointerup", event => {
      if (event.button !== 0 || this.pointerStart.distanceTo(new THREE.Vector2(event.clientX, event.clientY)) > 5) return;
      this.pick();
      if (this.hoverIndex >= 0) this.onSelect(this.data.nodes[this.hoverIndex].path, event.ctrlKey || event.metaKey);
    });
    const onContextLost = (event: Event) => {
      event.preventDefault();
      this.setVisible(false);
      this.container.dispatchEvent(new CustomEvent("cosmos-error", { detail: "Потеряно соединение с видеокартой. Закройте вкладку графа и откройте её снова." }));
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    this.cleanup.push(() => canvas.removeEventListener("webglcontextlost", onContextLost));
    this.controls.addEventListener("change", this.onControlChange);
    this.cleanup.push(() => this.controls.removeEventListener("change", this.onControlChange));
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.themeObserver = new MutationObserver(() => { this.applyTheme(); this.render(); });
    this.themeObserver.observe(this.container.ownerDocument.body, { attributes: true, attributeFilter: ["class", "style"] });
    this.updateSettings(settings);
    this.resize();
    this.syncAnimation();
  }

  private get reduced(): boolean { return this.settings.reducedMotion || this.motionQuery.matches; }
  private onControlChange = () => { if (this.paused || this.reduced) this.render(); };
  getCameraState(): CameraState { return { position: this.camera.position.toArray(), target: this.controls.target.toArray(), fitScale: this.fitScale }; }
  setAction(active: boolean): void { this.action = active; this.syncAnimation(); }
  setPaused(paused: boolean): void { this.paused = paused; this.syncAnimation(); }
  setVisible(visible: boolean): void { this.visible = visible; this.syncAnimation(); }

  resetCamera(): void {
    const distance = this.layout.radius * 1.7 * this.fitScale;
    this.camera.position.set(distance * 0.6, distance * 0.32, distance);
    this.camera.far = Math.max(3000, distance * 10);
    this.camera.updateProjectionMatrix();
    if (this.controls) { this.controls.target.set(0, 0, 0); this.controls.update(); }
    this.render();
  }

  updateSettings(settings: CosmosSettings): void {
    const relayout = settings.clusterSpread !== this.settings.clusterSpread;
    this.settings = { ...settings, folderColors: { ...settings.folderColors } };
    if (relayout) this.layout = createLayout(this.data, settings.clusterSpread);
    if (this.lavaGlow) {
      this.world.remove(this.lavaGlow.group);
      this.lavaGlow.dispose();
    }
    if (this.lavaShells) {
      this.world.remove(this.lavaShells.group);
      this.lavaShells.dispose();
    }
    const folders = lavaFolders(this.data.folders, this.layout.centers, settings);
    this.lavaGlow = new LavaGlowLayer(folders);
    this.lavaShells = settings.lavaShell ? new LavaShells(folders) : undefined;
    this.world.add(this.lavaGlow.group);
    if (this.lavaShells) this.world.add(this.lavaShells.group);
    this.colors = this.data.nodes.map(node => new THREE.Color(folderColor(node.folder, settings)));
    this.applyTheme();
    const lineColors = this.links.geometry.getAttribute("color");
    this.edges.forEach(([a, b], i) => {
      lineColors.setXYZ(i * 2, this.colors[a].r, this.colors[a].g, this.colors[a].b);
      lineColors.setXYZ(i * 2 + 1, this.colors[b].r, this.colors[b].g, this.colors[b].b);
    });
    lineColors.needsUpdate = true;
    this.data.folders.forEach((folder, i) => {
      const color = new THREE.Color(folderColor(folder, settings));
      const center = this.layout.centers[folder];
      this.haze.geometry.getAttribute("position").setXYZ(i, ...center);
      this.haze.geometry.getAttribute("color").setXYZ(i, color.r, color.g, color.b);
      this.haze.geometry.getAttribute("size").setX(i, 55);
    });
    for (const name of ["position", "color", "size"]) this.haze.geometry.getAttribute(name).needsUpdate = true;
    this.updateGeometry();
    this.syncAnimation();
  }

  private applyTheme(): void {
    const style = getComputedStyle(this.container);
    const themeColor = style.getPropertyValue("--background-primary").trim();
    const background = new THREE.Color();
    if (this.settings.background === "dark") background.set("#10131b");
    else if (this.settings.background === "light") background.set("#f5f6fa");
    else {
      background.set(this.container.ownerDocument.body.classList.contains("theme-dark") ? "#17191f" : "#f7f7fa");
      if (themeColor && CSS.supports("color", themeColor)) background.setStyle(themeColor);
    }
    this.dark = background.getHSL({ h: 0, s: 0, l: 0 }).l < 0.35;
    this.world.background = background;
    this.container.dataset.contrast = this.dark ? "dark" : "light";
    for (const points of [this.halos, this.haze, this.pulses]) {
      points.material.blending = this.dark ? THREE.AdditiveBlending : THREE.NormalBlending;
      points.material.needsUpdate = true;
    }
    (this.selection.material as THREE.MeshBasicMaterial).color.set(this.dark ? "#ffffff" : "#303648");
  }

  private resize(): void {
    if (this.disposed) return;
    const width = this.container.clientWidth, height = this.container.clientHeight;
    if (!width || !height) return;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    const nextFitScale = cameraFitScale(this.camera.aspect);
    this.camera.position.sub(this.controls.target).multiplyScalar(nextFitScale / this.fitScale).add(this.controls.target);
    this.fitScale = nextFitScale;
    this.camera.updateProjectionMatrix();
    const scale = height * this.renderer.getPixelRatio() / (2 * Math.tan(THREE.MathUtils.degToRad(24)));
    for (const points of [this.halos, this.haze, this.pulses]) points.material.uniforms.scale.value = scale;
    this.render();
  }

  private updateGeometry(): void {
    const motion = this.reduced ? 0 : this.settings.motion;
    const intensity = motion * (0.5 + this.intensity * 1.9);
    const breath = this.reduced ? 1 : 1 + Math.sin(this.time * 0.85) * (0.035 + this.intensity * 0.08) * motion;
    const haloPosition = this.halos.geometry.getAttribute("position");
    const haloColor = this.halos.geometry.getAttribute("color");
    const haloSize = this.halos.geometry.getAttribute("size");
    for (let i = 0; i < this.data.nodes.length; i++) {
      const position = samplePosition(this.layout, i, this.time, intensity);
      const wander = noteWander(this.time, this.layout.points[i].phase, this.reduced ? 0 : this.settings.wander);
      for (let axis = 0; axis < 3; axis++) position[axis] += wander[axis];
      this.positions.set(position, i * 3);
      const radius = this.settings.nodeSize * (0.38 + Math.min(1.3, Math.log1p(this.data.nodes[i].degree) * 0.18)) * breath;
      this.dummy.position.set(...position);
      this.dummy.scale.setScalar(radius * (i === this.hoverIndex ? 1.25 : 1));
      this.dummy.updateMatrix();
      this.nodes.setMatrixAt(i, this.dummy.matrix);
      const shimmer = this.reduced ? 0 : Math.sin(this.time * 0.3 + this.layout.points[i].phase) * (0.015 + this.intensity * 0.025) * motion;
      this.scratchColor.copy(this.colors[i]).offsetHSL(shimmer, 0, this.dark ? 0.045 : -0.07);
      this.nodes.setColorAt(i, this.scratchColor);
      haloPosition.setXYZ(i, ...position);
      haloColor.setXYZ(i, this.scratchColor.r, this.scratchColor.g, this.scratchColor.b);
      haloSize.setX(i, radius * (7 + this.intensity * 6));
    }
    this.nodes.instanceMatrix.needsUpdate = true;
    this.nodes.boundingSphere = null;
    if (this.nodes.instanceColor) this.nodes.instanceColor.needsUpdate = true;
    for (const name of ["position", "color", "size"]) this.halos.geometry.getAttribute(name).needsUpdate = true;
    this.halos.material.uniforms.strength.value = this.settings.glow * (this.dark ? 0.4 : 0.25) * (1 + this.intensity * 1.1);
    this.haze.material.uniforms.strength.value = this.settings.glow * (this.dark ? 0.09 : 0.045) * (1 + this.intensity);
    this.lavaGlow?.update({
      camera: this.camera, time: this.time, intensity: this.settings.lavaGlowIntensity,
      enabled: this.settings.lavaGlow, selectedFolder: -1, lightTheme: !this.dark,
      action: this.intensity, viewportHeight: this.container.clientHeight * this.renderer.getPixelRatio(),
    });
    this.lavaShells?.update(this.settings.lavaShell, this.time, this.intensity);
    const linkPositions = this.links.geometry.getAttribute("position");
    this.edges.forEach(([a, b], i) => {
      linkPositions.setXYZ(i * 2, this.positions[a * 3], this.positions[a * 3 + 1], this.positions[a * 3 + 2]);
      linkPositions.setXYZ(i * 2 + 1, this.positions[b * 3], this.positions[b * 3 + 1], this.positions[b * 3 + 2]);
    });
    linkPositions.needsUpdate = true;
    (this.links.material as THREE.LineBasicMaterial).opacity = this.settings.linkOpacity * (1 + this.intensity * 0.6);
    this.pulses.visible = !this.reduced && motion > 0 && this.settings.glow > 0;
    const pulsePositions = this.pulses.geometry.getAttribute("position");
    const pulseColors = this.pulses.geometry.getAttribute("color");
    const pulseSizes = this.pulses.geometry.getAttribute("size");
    for (let i = 0; i < pulsePositions.count; i++) {
      const [a, b] = this.edges[Math.floor(i * this.edges.length / pulsePositions.count)];
      const t = (this.time * (0.07 + this.intensity * 0.11) * motion + i * 0.618) % 1;
      pulsePositions.setXYZ(i,
        THREE.MathUtils.lerp(this.positions[a * 3], this.positions[b * 3], t),
        THREE.MathUtils.lerp(this.positions[a * 3 + 1], this.positions[b * 3 + 1], t),
        THREE.MathUtils.lerp(this.positions[a * 3 + 2], this.positions[b * 3 + 2], t));
      pulseColors.setXYZ(i, this.colors[a].r, this.colors[a].g, this.colors[a].b);
      pulseSizes.setX(i, 1.5 + this.intensity * 2);
    }
    for (const name of ["position", "color", "size"]) this.pulses.geometry.getAttribute(name).needsUpdate = true;
    this.pulses.material.uniforms.strength.value = this.settings.glow * (0.45 + this.intensity);
    this.updateSelection();
  }

  private updateSelection(): void {
    this.selection.visible = this.hoverIndex >= 0;
    if (this.hoverIndex < 0) return;
    this.selection.position.fromArray(this.positions, this.hoverIndex * 3);
    this.selection.scale.setScalar(this.settings.nodeSize * 1.7);
  }
  private pick(): void {
    if (this.disposed) return;
    this.camera.updateMatrixWorld();
    this.nodes.updateMatrixWorld();
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const result = this.raycaster.intersectObject(this.nodes, false)[0];
    this.hoverIndex = result?.instanceId ?? -1;
    this.tooltip.hidden = this.hoverIndex < 0;
    this.renderer.domElement.style.cursor = this.hoverIndex < 0 ? "grab" : "pointer";
    if (this.hoverIndex >= 0) {
      const node = this.data.nodes[this.hoverIndex];
      this.tooltip.textContent = `${node.name}\n${node.path}`;
      this.tooltip.style.left = `${Math.min(this.pointerLocation.x + 14, Math.max(8, this.container.clientWidth - 260))}px`;
      this.tooltip.style.top = `${Math.max(8, Math.min(this.pointerLocation.y + 14, this.container.clientHeight - 70))}px`;
    }
    this.updateSelection();
  }
  private render(): void {
    if (!this.renderer || this.disposed || !this.visible || this.container.ownerDocument.hidden) return;
    this.renderer.render(this.world, this.camera);
  }
  private tick = (now: number): void => {
    this.frame = 0;
    if (this.disposed || !this.visible || this.container.ownerDocument.hidden) return;
    const dt = this.lastTime ? Math.min((now - this.lastTime) / 1000, 0.05) : 0;
    this.lastTime = now;
    if (!this.paused && !this.reduced) {
      this.time += dt;
      this.intensity = THREE.MathUtils.damp(this.intensity, this.action ? 1 : 0, 2.5, dt);
      this.updateGeometry();
    }
    this.controls.autoRotate = this.settings.autoRotate && !this.paused && !this.reduced;
    this.controls.enableDamping = !this.paused && !this.reduced;
    this.controls.update(dt);
    if (now - this.lastPick > 100) { this.pick(); this.lastPick = now; }
    this.render();
    if (!this.paused && !this.reduced) this.frame = window.requestAnimationFrame(this.tick);
  };
  private syncAnimation(): void {
    if (this.disposed) return;
    window.cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.lastTime = 0;
    this.controls.autoRotate = false;
    this.controls.enableDamping = !this.paused && !this.reduced;
    if (this.reduced) { this.intensity = 0; this.updateGeometry(); }
    this.render();
    if (this.visible && !this.container.ownerDocument.hidden && !this.paused && !this.reduced) this.frame = window.requestAnimationFrame(this.tick);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.cancelAnimationFrame(this.frame);
    this.resizeObserver.disconnect();
    this.themeObserver.disconnect();
    this.cleanup.forEach(clean => clean());
    this.controls.dispose();
    this.world.traverse(object => {
      const renderable = object as THREE.Mesh;
      renderable.geometry?.dispose();
      const materials = renderable.material ? (Array.isArray(renderable.material) ? renderable.material : [renderable.material]) : [];
      materials.forEach(material => material.dispose());
    });
    this.nodes.dispose();
    this.world.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
    this.tooltip.remove();
  }
}
