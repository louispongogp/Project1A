import { copyFile, mkdir, readdir, rm } from "node:fs/promises";
import { build } from "esbuild";

await build({
  entryPoints: ["app.js"],
  bundle: true,
  platform: "browser",
  format: "iife",
  minify: true,
  legalComments: "none",
  outfile: "assets/app.bundle.js"
});

await rm("dist", { recursive: true, force: true });
await mkdir("dist/assets", { recursive: true });

for (const file of ["index.html", "styles.css", "manifest.webmanifest", "service-worker.js", "supabase-config.js"]) {
  await copyFile(file, `dist/${file}`);
}

for (const file of await readdir("assets")) {
  if (file !== "app.bundle.js") {
    await copyFile(`assets/${file}`, `dist/assets/${file}`);
  }
}

await copyFile("assets/app.bundle.js", "dist/assets/app.bundle.js");
