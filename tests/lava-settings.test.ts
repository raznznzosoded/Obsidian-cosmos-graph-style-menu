import { describe, expect, test } from "bun:test";
import { sanitizeSettings } from "../src/config";

describe("Lava settings migration", () => {
  test("old settings gain the Lava defaults without losing existing settings", () => {
    const settings = sanitizeSettings({ nodeSize: 2 });
    expect(settings.nodeSize).toBe(2);
    expect(settings.lavaGlow).toBe(false);
    expect(settings.lavaGlowIntensity).toBe(0.9);
    expect(settings.lavaShell).toBe(false);
    expect(settings.wander).toBe(0.45);
  });

  test("invalid numeric values are safely bounded", () => {
    const settings = sanitizeSettings({ lavaGlowIntensity: 8, wander: -1 });
    expect(settings.lavaGlowIntensity).toBe(2);
    expect(settings.wander).toBe(0);
  });
});
