import { mkdir, copyFile } from "node:fs/promises";
await mkdir("docs/preview", { recursive: true });
for (const name of ["cosmos-demo.html", "cosmos-lava.html"]) {
  await copyFile(`dist/${name}`, `docs/preview/${name}`);
}
await copyFile("node_modules/three/LICENSE", "docs/preview/THREE-LICENSE.txt");
console.log("Updated docs/preview/; only synthetic demo data is included.");
