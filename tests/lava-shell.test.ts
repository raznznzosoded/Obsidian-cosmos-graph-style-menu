import { expect, test } from "bun:test";
import { LavaShells } from "../src/lava-shell";

test("shells start hidden, respond to enable and release resources", () => {
  const shells = new LavaShells([{ name: "/", center: [0, 0, 0], color: "#ff5500" }]);
  expect(shells.group.visible).toBe(false);
  shells.update(true, 1, 0);
  expect(shells.group.visible).toBe(true);
  shells.update(false, 2, 0);
  expect(shells.group.visible).toBe(false);
  shells.dispose();
  expect(shells.group.children.length).toBe(0);
});
