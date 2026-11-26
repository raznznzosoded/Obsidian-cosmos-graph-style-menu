import { mkdir, copyFile, readFile } from "node:fs/promises";
const manifest = JSON.parse(await readFile("manifest.json", "utf8"));
await mkdir("preview", { recursive: true });
await mkdir("downloads", { recursive: true });
for (const name of ["cosmos-demo.html", "cosmos-lava.html"]) {
  await copyFile(`dist/${name}`, `preview/${name}`);
}
await copyFile("node_modules/three/LICENSE", "preview/THREE-LICENSE.txt");
await copyFile("dist/folder-cosmos.zip", `downloads/folder-cosmos-${manifest.version}.zip`);
console.log("Updated preview/ and downloads/; only synthetic demo data is included.");
