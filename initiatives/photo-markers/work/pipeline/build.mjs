import { build } from "esbuild";
import { mkdir, copyFile, rm, readFile, writeFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { dirname } from "node:path";
process.chdir(import.meta.dirname);
const hash = (b) => createHash("sha256").update(b).digest("hex");
await mkdir("dist/notices", { recursive: true });
await build({
  entryPoints: { client: "client.mjs", worker: "worker.mjs", probe: "test/probe.mjs", editor: "editor.mjs", "batch-ui": "batch-ui.mjs" },
  outdir: "dist",
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  legalComments: "eof",
});
await copyFile("node_modules/@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm", "dist/mozjpeg_enc.wasm");
for (const file of ["index.html", "batch.html", "guide.html", "demo.json", "editor.css"]) await copyFile(file, "dist/" + file);
const commit = "ffebf8c1ee449e544955a7e813c54f9b73848eac";
for (const [name, source, expected] of [
  [
    "NotoSans-Bold.ttf",
    "hinted/ttf/NotoSans/NotoSans-Bold.ttf",
    "c976e4b1b99edc88775377fcc21692ca4bfa46b6d6ca6522bfda505b28ff9d6a",
  ],
  [
    "notices/Noto-LICENSE",
    "LICENSE",
    "0dab92d0544f7b233403f14b84a663bdbfa746982eda629e7f4f9ffe1b036feb",
  ],
]) {
  let bytes;
  try {
    bytes = await readFile("dist/" + name);
    if (hash(bytes) !== expected) throw Error();
  } catch {
    const response = await fetch(
      `https://raw.githubusercontent.com/notofonts/noto-fonts/${commit}/${source}`,
    );
    if (!response.ok) throw Error("Font asset unavailable");
    bytes = Buffer.from(await response.arrayBuffer());
    if (hash(bytes) !== expected) throw Error("Font hash mismatch");
    await writeFile("dist/" + name, bytes);
  }
}
const notices = ["notices/Noto-LICENSE"];
for (const name of [
  "@js-temporal/polyfill",
  "@jsquash/jpeg",
  "exifr",
  "exifreader",
  "@xmldom/xmldom",
  "@rapideditor/country-coder",
  "@types/geojson",
  "which-polygon",
  "lineclip",
  "quickselect",
  "rbush",
  "jpeg-js",
  "opentype.js",
  "jsbi",
  "fflate",
]) {
  const dest = "notices/" + name.replaceAll("/", "-");
  await mkdir("dist/" + dest, { recursive: true });
  for (const file of await readdir("node_modules/" + name)) {
    if (!/^(license|copying|notice)/i.test(file)) continue;
    const notice = dest + "/" + file.replace(/^LICENSE\.(md|txt)$/i, "LICENSE");
    await copyFile("node_modules/" + name + "/" + file, "dist/" + notice);
    notices.push(notice);
  }
}
for (const file of await readdir("node_modules/@jsquash/jpeg/codec")) {
  if (!/^(license|copying|notice|readme)/i.test(file)) continue;
  await copyFile("node_modules/@jsquash/jpeg/codec/" + file, "dist/notices/" + file);
  notices.push("notices/" + file);
}
await writeFile(
  "dist/test.html",
  '<!doctype html><html lang="en"><meta charset="utf-8"><title>Export pipeline test runner</title><body><p>Internal pipeline test runner.</p><script type="module" src="./probe.js"></script></body></html>',
);
const files = {};
for (const file of [
  "client.js",
  "worker.js",
  "probe.js",
  "editor.js",
  "batch-ui.js",
  "batch.html",
  "guide.html",
  "demo.json",
  "index.html",
  "editor.css",
  "mozjpeg_enc.wasm",
  "NotoSans-Bold.ttf",
]) {
  const b = await readFile("dist/" + file);
  files[file] = { bytes: b.length, sha256: hash(b) };
}
await writeFile(
  "build-inputs.json",
  JSON.stringify(
    { fontCommit: commit, lockSha256: hash(await readFile("package-lock.json")), files },
    null,
    2,
  ) + "\n",
);
// Keep fixtures, developer entry points and stale files out of the static copy.
const output = "dist/standalone";
await rm(output, { recursive: true, force: true });
await mkdir(output);
for (const file of [
  "index.html", "batch.html", "guide.html", "demo.json", "editor.css", "editor.js", "batch-ui.js",
  "worker.js", "mozjpeg_enc.wasm", "NotoSans-Bold.ttf",
  ...notices,
]) {
  const dest = output + "/" + file;
  await mkdir(dirname(dest), { recursive: true });
  await copyFile("dist/" + file, dest);
}
await copyFile("USING.md", output + "/USING.md");
await copyFile("tiny-inflate-LICENSE.txt", output + "/notices/tiny-inflate-LICENSE.txt");

// The package licenses and the individual decoder and wrapper source headers differ.
// Preserve those headers even when the bundler strips ordinary comments.
for (const [source, destination, pattern] of [
  ["jpeg-js/lib/decoder.js", "jpeg-js/decoder", /\/\*\s+Copyright 2011 notmasteryet[\s\S]*?\*\//],
  ["@jsquash/jpeg/utils.js", "@jsquash-jpeg/wrapper", /^\/\*\*[\s\S]*?Jamie Sinclair[\s\S]*?\*\//],
]) {
  const text = await readFile("node_modules/" + source, "utf8");
  const notice = text.match(pattern)?.[0];
  if (!notice) throw Error("Review changed source notice in " + source);
  await writeFile(output + "/notices/" + destination + ".txt", notice + "\n");
}
console.log("Built Photo markers in dist/standalone with local assets, guide and notices.");
