// Build: inline CSS, data, catalog, and JS (model -> render -> settings ->
// cloud -> format -> ui, one module scope) into dist/sbdc-sky-simulator.html. Asserts: size budget,
// no external network references, data block present.
//
// Beta line: `node build.js <directory>` writes the same page to
// <directory>/index.html instead, which is how publish.mjs hands the beta to
// the site build. See README.md in this folder.
//
// Beta line: every presets/*.yaml and presets/*.json file is embedded as a
// preset, in the order of the numbers that start their file names. A preset
// that does not read cleanly, or has no name or description, fails the build.
//
// Beta line: cloud-presets.json names the shared folders the page reads more
// presets from while it starts (src/cloud.js). It is checked and embedded
// here; a mistake in it fails the build. With no sources the page makes no
// network request at all.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { createHash } from "node:crypto";
import { settingsFromText, settingsPresetCheck } from "./src/settings.js";
import { cloudCheckConfig } from "./src/cloud.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");

/** Strip ES module syntax so files share one <script type=module> scope:
 *  remove import lines, drop `export ` keywords. */
function inlineModule(src, exportsAs) {
  let out = src
    .replace(/^import .*$/gm, "")
    .replace(/^export default /gm, "")
    .replace(/^export /gm, "");
  if (exportsAs) {
    // collect top-level declared names to expose on a namespace object
    const names = [...src.matchAll(/^export (?:function|const|class|let) ([A-Za-z0-9_]+)/gm)]
      .map((m) => m[1]);
    out += `\nconst ${exportsAs} = { ${names.join(", ")} };\n`;
  }
  return out;
}

const html = read("src/index.html");
const css = read("src/app.css");
const data = JSON.stringify(JSON.parse(read("data/sbdc-data.json")));
const catalog = JSON.stringify(JSON.parse(read("data/bsc-reduced.json")));

// ---- presets: one YAML or JSON settings file each, carried as text ----
// in the order of the number a file name starts with, so 100- follows 60-.
// The rules are settingsPresetCheck's, which the page also applies to cloud
// presets; here a note (a value moved into range, an unknown key) is a
// failure too, so a built-in preset is always exactly what its file says.
const presetFiles = readdirSync(new URL("presets/", import.meta.url))
  .filter((name) => /\.(ya?ml|json)$/.test(name))
  .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
const presetNames = new Set();
const presetList = presetFiles.map((file) => {
  const text = read(`presets/${file}`);
  const got = settingsFromText(text);
  const { errors, notes } = settingsPresetCheck(got, presetNames);
  const problems = [...errors, ...notes];
  if (problems.length) throw new Error(`presets/${file}: ${problems.join("; ")}`);
  presetNames.add(got.name);
  return { file, text };
});
// "<" is escaped so no preset text can end the script block it sits in
const presets = JSON.stringify(presetList).replace(/</g, "\\u003c");

// ---- cloud presets: the shared folders the page reads while it starts ----
const cloudChecked = cloudCheckConfig(JSON.parse(read("cloud-presets.json")));
if (cloudChecked.errors.length) throw new Error(`cloud-presets.json: ${cloudChecked.errors.join("; ")}`);
const cloud = JSON.stringify(cloudChecked.config).replace(/</g, "\\u003c");

const sources = [
  ["model.js (tested core)", "src/model.js", "MODEL"],
  ["render.js", "src/render.js", "RENDER"],
  ["settings.js", "src/settings.js", "SETTINGS"],
  ["cloud.js", "src/cloud.js", "CLOUD"],
  ["format.js", "src/format.js", "FORMAT"],
  ["provenance.js", "src/provenance.js", "PROVENANCE"],
  ["ui.js", "src/ui.js", null],
];
// The files share one scope in the page, so a name declared at the top level
// of two of them would stop the whole script from loading.
const declared = new Map();
for (const [, path] of sources) {
  for (const m of read(path).matchAll(/^(?:export )?(?:async )?(?:function\*?|const|let|class) ([A-Za-z0-9_$]+)/gm)) {
    if (declared.has(m[1])) throw new Error(`"${m[1]}" is declared in both ${declared.get(m[1])} and ${path}`);
    declared.set(m[1], path);
  }
}
const js = sources
  .map(([title, path, exportsAs]) => `// ==== ${title} ====\n` + inlineModule(read(path), exportsAs))
  .join("\n");

const template = html
  .replace("/*INJECT:CSS*/", () => css)
  .replace("/*INJECT:DATA*/", () => data)
  .replace("/*INJECT:CATALOG*/", () => catalog)
  .replace("/*INJECT:PRESETS*/", () => presets)
  .replace("/*INJECT:CLOUD*/", () => cloud)
  .replace("/*INJECT:WORKER*/", () => inlineModule(read("src/model.js")) + "\n" + read("src/analysis-worker.js"))
  .replace("/*INJECT:JS*/", () => js);
const out = template.replace("/*INJECT:BUILD*/", createHash("sha256").update(template).digest("hex").slice(0, 12));

// ---- assertions ----
const bytes = Buffer.byteLength(out, "utf8");
if (bytes > 600_000) throw new Error(`size budget exceeded: ${bytes} bytes`);
const external = out.match(/https?:\/\/[^"'\s)]+/g) || [];
// allow only inert mentions inside comments/data sources (no fetch/src/href).
// The page's one use of the network is src/cloud.js, which fetches only the
// sources in cloud-presets.json, and only when there are some.
const active = out.match(/(?:src|href)=["']https?:|fetch\(["']https?:/g);
if (active) throw new Error("external network reference found: " + active.join(", "));
if (!out.includes('id="sbdc-data"')) throw new Error("data block missing");
if (!out.includes('id="sbdc-cloud"')) throw new Error("cloud configuration block missing");
if (out.includes("/*INJECT:")) throw new Error("un-replaced injection marker");

let target = "dist/sbdc-sky-simulator.html";
if (process.argv[2]) {
  const outDir = resolve(process.argv[2]);
  mkdirSync(outDir, { recursive: true });
  target = join(outDir, "index.html");
  writeFileSync(target, out);
} else {
  mkdirSync(new URL("dist/", import.meta.url), { recursive: true });
  writeFileSync(new URL(target, import.meta.url), out);
}
console.log(`built ${target} — ${(bytes / 1024).toFixed(0)} KB, ${presetList.length} presets, ` +
  `${cloudChecked.config.sources.length} cloud preset sources, ` +
  `${external.length} inert URL mentions (sources), 0 active network refs`);
