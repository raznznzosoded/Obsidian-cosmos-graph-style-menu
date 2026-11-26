# Folder Cosmos — interface and motion

The graph is the visual artifact; surrounding controls inherit Obsidian.
This is an operating view, not a separate branded dashboard.

## Tokens
- Typeface: `--font-interface`, fallback `system-ui, sans-serif`.
- Main text: `--text-normal`; secondary text: `--text-muted`.
- Surfaces: `--background-primary`, `--background-secondary`.
- Borders: `--background-modifier-border`.
- Action/focus: `--interactive-accent` and `--text-on-accent`.
- Interface type: 13px / 1.5; title 14px; footer 11px.
- Controls: 32px minimum height, 6px corners, 6–12px grouping gaps.
- Panels: 8px corners, 16px offsets. Legend 204px; inspector 264px.
- Under 700px container width, toolbar wraps and legend narrows to 166px.

## Scene
Three.js PerspectiveCamera, 48° field of view, actual X/Y/Z coordinates.
Folder clusters are deterministic. Descendants stay near their parent center.
Nodes are instanced spheres; line segments represent only real vault links.
Shader-based soft point halos and low-opacity folder haze provide glow,
with additive blending on dark backgrounds and normal blending on light ones.
ACES tone mapping limits clipped highlights.

Palette families: aurora, pastel, vivid. A stable folder hash chooses a
palette color; collisions are possible and can be corrected per folder.
The demo intentionally uses explicit per-folder overrides.

## Motion and interaction
The idle state uses bounded multi-frequency breathing and drifting, not
unbounded simulation. Action intensity eases toward its target over time.
Folder identity and note position remain recognizable.
Pause freezes automatic movement but leaves manual camera controls working.
Both system and plugin reduced-motion preferences disable node animation,
color shimmer, automatic rotation and moving edge pulses.

Hover reveals a safe text-only name/path tooltip and a selection wireframe.
Click opens a note. Keyboard users can search, filter, change settings and
open notes through the legend's note list.
Hidden views cancel requestAnimationFrame; closed views release GPU objects,
DOM listeners, media-query listeners and observers.

## Separate particle-lava experiment
`demo/lava/` inherits the interface vocabulary but is not part of the plugin
bundle. Default: folder-colored particle clouds and glossy note spheres.
Independent note wandering defaults to 0.45 world units, range 0–3; smooth
bounded multi-frequency motion, not per-frame randomness. Cloud flow has a
separate speed control. Actual Marching Cubes liquid surfaces are opt-in.
ENG/RUS updates strings and accessibility labels without replacing controls.
Language buttons use the darker #7050c5 accent with white text for contrast.
The visibility toggle moves out of the toolbar when hidden; it stays at the
top-right of the full-view graph. Escape restores the panels and keeps focus
on the toggle. UI visibility is not persisted; language storage is best-effort.
The restore control is now a 32×32 plus button, with a translated title and
accessible label rather than visible text.
An independent optional lava-particle layer adds 140 tiny flowing specks per
folder. Each softly shimmers in brightness and hue; no large colored field
or surface is added. Intensity 0–2, default 0.9 when enabled. Off by default.
Point sprites are capped at 12 physical pixels; their local drift stays bounded.
Its clock is independent of note-flow speed but respects pause/reduced motion.
See `docs/LAVA-EXPERIMENT.md` and `.impeccable/surfaces/lava.md`.
