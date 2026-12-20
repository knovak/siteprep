import { readPhoto } from "./photo.mjs";
import { setupDateControls } from './date-controls.mjs';
import { readMarker, rememberMarker } from './marker-session.mjs';
import { prepareTools } from './preparation.mjs';
import { ExportError, ExportPipeline, captureRun, resolveSettings } from "./client.mjs";
import { defaults, friendlyColors, color } from "./settings.mjs";
import { filenameFor } from "./filenames.mjs";
const $ = (id) => document.getElementById(id);
const form = $("editor");
let ready = false, busy = false, revision = 0, generation = 0, result = null, frozen = null;
let readingPhoto = false;
let draftBusy = false, draftTimer, fontSequence = 0;
const pipeline = new ExportPipeline({ onProgress: ({ stage, runId }) => {
  if (busy && runId === frozen?.run.id) $("progress").textContent = `${stage[0].toUpperCase() + stage.slice(1)}…`;
} });
const colors = [["background_color", "Background"], ["shape_color", "Ring / star"], ["center_color", "Center"], ["text_color", "Title color"], ["outline_color", "Outline color"]];
for (const [key, label] of colors) {
  const wrap = document.createElement("div"); wrap.id = `${key}-group`;
  const name = document.createElement("label"); name.htmlFor = key; name.textContent = label;
  const pair = document.createElement("div"); pair.className = "color-pair";
  const swatch = document.createElement("input"); swatch.type = "color"; swatch.value = defaults[key]; swatch.setAttribute("aria-label", `${label} picker`);
  const input = document.createElement("input"); input.type = "text"; input.id = input.name = key; input.value = defaults[key]; input.setAttribute("list", "friendly-colors");
  swatch.addEventListener("input", (event) => { event.stopPropagation(); input.value = swatch.value; changed(); });
  input.addEventListener("input", () => { try { swatch.value = color(input.value, key); } catch {} });
  pair.append(swatch, input); wrap.append(name, pair); $("colors").append(wrap);
}
for (const value of Object.keys(friendlyColors)) $("friendly-colors").append(new Option(value, value));
const detected = captureRun(); $("timezone").value = detected.timezone;
$("zone-help").textContent = detected.fallback ? "Timezone detection failed. Using UTC; you can choose another zone." : `Detected ${detected.timezone}. You can choose another zone.`;
const saved = readMarker();
if (saved) {
  for (const [key, value] of Object.entries(saved)) {
    if (key === "occurrence") continue; // Options depend on the restored date, time and zone.
    if (key === "font" && value !== defaults.font) {
      $("advanced").open = true;
      $("font-help").textContent = "Load your local font again. The bundled font is selected until you do.";
      continue;
    }
    $(key).value = value;
    if (key.endsWith("_color")) {
      try { $(key).previousElementSibling.value = color(value, key); } catch { /* Keep the invalid text editable. */ }
    }
  }
  if (saved.occurrence) {
    describeTime();
    if (!$("repeated").hidden) $("occurrence").value = saved.occurrence;
  }
}
setupDateControls(detected.timezone);
function input() { return Object.fromEntries(new FormData(form)); }
function timestamp(s) { const t = s.timestamp; return `${t.local} ${t.offset} · ${t.timezone} · ${t.instant}${t.occurrence ? ` · ${t.occurrence} occurrence` : ""}`; }
function currentLabel() { if (result) $("result-state").textContent = result.revision === revision ? "Verified · current settings" : "Previous settings · still available"; }
function showError(error, field = error.details?.field ?? (error.stage === "font" ? "font" : undefined)) {
  clearError();
  const description = document.createElement("span");
  description.id = "error-message";
  description.textContent = `${error.stage ? error.stage + ": " : ""}${error.message}`;
  $("error").append(description);
  $("error").hidden = false;
  if (field && form.elements.namedItem(field)) {
    $(field).setAttribute("aria-invalid", "true");
    $(field).setAttribute("aria-errormessage", description.id);
    const action = document.createElement("button"); action.id = "error-action"; action.type = "button";
    action.className = "secondary"; action.textContent = "Review this setting";
    action.addEventListener("click", () => {
      if (field.endsWith("_color")) {
        // Invalid hidden colors still need a direct correction path.
        $(`${field}-group`).hidden = false;
      }
      if (["font", "local-font", "size", "outline_width"].includes(field)) $("advanced").open = true;
      $(field).focus();
    });
    $("error").append(document.createElement("br"), action);
    action.focus();
  } else $("error").focus();
}
function clearError() {
  for (const field of form.querySelectorAll('[aria-errormessage="error-message"]')) {
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-errormessage");
  }
  $("error").hidden = true;
  $("error").textContent = "";
}
function describeTime() {
  const data = input();
  // Resolve ambiguity without the previous choice so both offsets stay visible.
  try {
    const s = resolveSettings({ ...data, occurrence: "" });
    $("repeated").hidden = true; $("occurrence").value = "";
    $("effective").textContent = `${s.timestamp.source === "now" ? "Provisional now — captured again when you Generate. " : "Effective time: "}${timestamp(s)} · ${filenameFor(s)}`;
    return s;
  } catch (e) {
    if (e.details?.choices) {
      const choice = $("occurrence").value;
      $("occurrence").replaceChildren(new Option("Choose Earlier or Later", ""));
      for (const t of e.details.choices) $("occurrence").append(new Option(`${t.occurrence === "earlier" ? "Earlier" : "Later"} · ${t.offset} · ${t.instant}`, t.occurrence));
      $("occurrence").value = choice; $("repeated").hidden = false;
      if (choice) {
        const s = resolveSettings(input()); $("effective").textContent = `Effective time: ${timestamp(s)} · ${filenameFor(s)}`; return s;
      }
    } else { $("repeated").hidden = true; }
    $("effective").textContent = e.message;
    return null;
  }
}
function updateColorVisibility() {
  for (const [key, unused] of [["shape_color", $("shape").value === "solid"], ["center_color", $("shape").value !== "donut"]]) {
    const group = $(key + "-group");
    group.hidden = unused && !group.contains(document.activeElement);
  }
}
form.addEventListener("focusin", updateColorVisibility);
function changed(event) {
  if (["local-font", "photo"].includes(event?.target.id)) return;
  if (["date", "time", "timezone"].includes(event?.target.id)) $("occurrence").value = "";
  if (["date", "time", "timezone", "title"].includes(event?.target.id)) $("photo-status").textContent = "";
  revision++; clearError(); currentLabel();
  // A correction may have revealed a color unused by the current shape.
  // Preserve the field (and the caret) until the user leaves its controls.
  updateColorVisibility();
  $("draft").hidden = true; $("draft-status").textContent = "Updating draft…";
  describeTime();
  if (!rememberMarker(input())) {
    $("zone-help").textContent = "Browser storage is unavailable. Settings may be lost when you switch pages.";
  }
  scheduleDraft();
}
function scheduleDraft() { clearTimeout(draftTimer); draftTimer = setTimeout(drawDraft, 100); }
async function drawDraft() {
  if (!ready || busy || draftBusy) return;
  const version = revision, settings = describeTime();
  if (!settings) { $("draft-status").textContent = "Correct the settings to see a draft."; return; }
  draftBusy = true;
  try {
    const { image } = await pipeline.preview(settings);
    if (version !== revision || busy) return;
    $("draft").getContext("2d").putImageData(image, 0, 0); $("draft").hidden = false;
    $("draft").setAttribute("aria-label", `Draft ${settings.shape} marker${settings.title ? ": " + settings.title : " without a title"}`);
    $("draft-status").textContent = "Draft · current design, not a verified export";
  } catch (e) { if (version === revision && !busy) { $("draft").hidden = true; $("draft-status").textContent = e.message; } }
  finally { draftBusy = false; if (version !== revision && !busy) scheduleDraft(); }
}
function controls() {
  const focused = document.activeElement;
  $("photo").disabled = busy || readingPhoto;
  $("generate").disabled = !ready || busy || readingPhoto; $("cancel").hidden = !busy;
  $("retry").disabled = readingPhoto;
  $("retry").hidden = busy || !frozen || !frozen.failed;
  $("local-font").disabled = busy || !ready;
  if (busy && (focused === $("generate") || focused === $("retry"))) $("cancel").focus();
  else if (!busy && focused === $("cancel")) {
    if (frozen?.failed) $("retry").focus();
    else if (result) $("download").focus();
  }
}
function discard() {
  if (!result) return;
  URL.revokeObjectURL(result.url); result = null;
  $("result-image").width = $("result-image").height = 1;
  $("download").removeAttribute("href"); $("result").hidden = true;
}
async function generate(retry = false) {
  if (busy || !ready || readingPhoto) return;
  clearError();
  if (!retry) {
    try {
      const run = pipeline.createRun([input()]);
      frozen = { run, revision, filename: filenameFor(run.jobs[0].settings), failed: false };
    } catch (e) { describeTime(); showError(e); return; }
  }
  const attempt = ++generation, snapshot = frozen;
  snapshot.failed = false; busy = true; controls();
  $("frozen").textContent = `Frozen generation: ${snapshot.filename} · ${timestamp(snapshot.run.jobs[0].settings)}`;
  $("progress").textContent = retry ? "Retrying the same frozen settings…" : "Generating the frozen settings…";
  try {
    const exported = await pipeline.export(snapshot.run.jobs[0]);
    if (attempt !== generation) return;
    if (!exported.verified) throw Error("The file did not pass verification.");
    // Budget both retained bytes and the Blob allocation before replacing anything.
    if (exported.bytes.byteLength * 2 + (result?.size || 0) > 50 * 1024 * 1024) throw new ExportError("output", "This result exceeds the retained-output budget. Reduce the size or discard the previous result and retry.", { field: "size" });
    const blob = new Blob([exported.bytes], { type: "image/jpeg" });
    const url = URL.createObjectURL(blob);
    const replacement = { url, size: blob.size, revision: snapshot.revision };
    discard(); result = replacement;
    $("result").hidden = false;
    $("result-image").width = exported.preview.width; $("result-image").height = exported.preview.height;
    $("result-image").getContext("2d").putImageData(exported.preview, 0, 0);
    $("result-image").setAttribute("aria-label", `Verified ${exported.settings.shape} marker${exported.settings.title ? ": " + exported.settings.title : " without a title"}`);
    $("result-summary").textContent = `${exported.settings.size} × ${exported.settings.size} · ${exported.font.name} · ${timestamp(exported.settings)}`;
    $("result-name").textContent = snapshot.filename;
    $("result-details").textContent = `All six EXIF time/offset fields checked. SHA-256 ${exported.sha256}. ${(blob.size / 1024).toFixed(1)} KiB.`;
    $("download").href = url; $("download").download = snapshot.filename;
    currentLabel(); $("progress").textContent = snapshot.revision === revision ? "Verified. Your JPEG is ready to download." : "Verified previous settings. Current edits are shown in the draft.";
  } catch (e) {
    if (attempt === generation) { snapshot.failed = true; showError(e); $("progress").textContent = result ? "Generation did not finish. The previous JPEG is still available." : "Generation did not finish. Retry the frozen settings or edit them and generate again."; }
  } finally {
    if (attempt === generation) { busy = false; controls(); scheduleDraft(); }
  }
}
form.addEventListener("input", changed);
form.addEventListener("submit", (event) => { event.preventDefault(); generate(); });
$("cancel").addEventListener("click", () => {
  generation++; pipeline.cancel(); busy = false; if (frozen) frozen.failed = true;
  $("progress").textContent = "Cancelled. Retry keeps the frozen settings and timestamp."; controls(); $("retry").focus(); scheduleDraft();
});
$("retry").addEventListener("click", () => generate(true));
$("discard").addEventListener("click", () => {
  discard();
  if (busy) {
    $("cancel").focus();
  } else if (frozen?.failed) {
    $("progress").textContent = "Previous JPEG discarded. Retry keeps the frozen settings and timestamp.";
    $("retry").focus();
  } else {
    $("progress").textContent = "JPEG discarded. Generate a new one to download it.";
    $("frozen").textContent = "";
    $("generate").focus();
  }
});
$("photo").addEventListener("change", async ({ target }) => {
  const file = target.files[0];
  if (!file) return;
  target.value = ""; // Release the file selection and allow choosing it again.
  const status = $("photo-status");
  const before = revision;
  readingPhoto = true;
  controls();
  status.textContent = "Reading photo details…";
  try {
    const { fields, country } = await readPhoto(file);
    if (revision !== before) {
      status.textContent = "Kept your latest edits. Choose the photo again to use its details.";
      return;
    }
    if (!fields.date && !country) {
      status.textContent = "No capture time or country found. Your settings are unchanged.";
      return;
    }
    for (const [key, value] of Object.entries(fields)) $(key).value = value;
    // Use the same update as typing so calendar, repeated hour, draft, CSV
    // sample and any previously verified result all reflect one edit.
    $(fields.date ? "date" : "title").dispatchEvent(new Event("input", { bubbles: true }));
    const clock = !fields.date ? "No capture time found. Kept your date and time."
      : fields.timezone ? "Used the photo’s date, time and UTC offset."
      : "Used the photo’s date and time. Check the timezone because the photo has no offset.";
    const place = !country ? "No country found. Kept your title."
      : country === fields.title ? "Title set to " + country + "."
      : "Used " + fields.title + " for " + country + ".";
    status.textContent = clock + " " + place;
  } catch {
    status.textContent = "Couldn’t read this photo. Try an original JPEG or HEIC. Your settings are unchanged.";
  } finally {
    readingPhoto = false;
    controls();
  }
});
$("local-font").addEventListener("change", async (event) => {
  const file = event.target.files[0]; if (!file) return;
  clearError(); ready = false; controls(); $("runtime").textContent = "Checking local font…";
  try {
    if (file.size > 16 * 1024 * 1024) throw Error("Font must be no larger than 16 MiB.");
    const key = `local-${++fontSequence}`; const loaded = await pipeline.loadFont(key, await file.arrayBuffer());
    $("font").append(new Option(`${loaded.name} · local`, key)); $("font").value = key;
    $("runtime").textContent = "Ready · local font loaded in this tab";
    changed();
  } catch (e) { showError(e, "local-font"); $("runtime").textContent = "Local font was not loaded. Previous font is still selected."; }
  finally { event.target.value = ""; ready = true; controls(); scheduleDraft(); }
});
window.addEventListener("pagehide", (event) => { if (!event.persisted) { discard(); pipeline.close(); } });
changed();
controls();
prepareTools(pipeline, $("runtime"), $("prepare"), "Ready · local image tools and font loaded", () => {
  ready = true;
  controls();
  scheduleDraft();
});
