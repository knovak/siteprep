'use strict';

// Both calculators use the slider IDs as YAML keys. Keep validation in sync
// with the min, max and step on the actual inputs.
function setupParameterFiles(calculator, sliders, refresh) {
  const picker = document.getElementById('parameter-file');
  const loadButton = document.getElementById('import-parameters');
  const status = document.getElementById('parameter-status');
  const keys = new Set(['calculator', ...sliders.map(input => input.id)]);

  function report(message, error = false) {
    status.textContent = message;
    status.classList.toggle('error', error);
  }

  for (const input of sliders) input.addEventListener('input', () => report(''));

  document.getElementById('export-parameters').addEventListener('click', () => {
    const values = { calculator };
    for (const input of sliders) values[input.id] = input.valueAsNumber;
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const date = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
    const file = new Blob([jsyaml.dump(values)], { type: 'application/yaml' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `RMD_parameters_${date}.yaml`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    report(`Download requested for ${link.download}.`);
  });

  function parseParameters(text) {
    const values = jsyaml.load(text, { schema: jsyaml.CORE_SCHEMA, maxDepth: 2 });
    if (!['basic', 'extended'].includes(values?.calculator)) {
      throw new Error('Choose a YAML file exported by the RMD calculator.');
    }
    if (values.calculator !== calculator) {
      throw new Error(`Open this file in the ${values.calculator} version.`);
    }
    for (const key of Object.keys(values)) {
      if (!keys.has(key)) throw new Error(`Unknown parameter “${key}”.`);
    }
    // Range inputs silently round or clamp invalid values. A detached number
    // input checks the same constraints without changing the live sliders.
    for (const input of sliders) {
      const value = values[input.id];
      if (!Number.isFinite(value)) throw new Error(`“${input.id}” needs a number.`);
      const check = input.cloneNode();
      check.type = 'number';
      check.valueAsNumber = value;
      if (!check.validity.valid) {
        throw new Error(`Use ${input.min} to ${input.max} in steps of ${input.step} for “${input.id}”.`);
      }
    }
    return values;
  }

  loadButton.addEventListener('click', () => picker.click());
  picker.addEventListener('change', async () => {
    const [file] = picker.files;
    if (!file) return;
    picker.value = ''; // Selecting the same file again should trigger another import.
    loadButton.disabled = true;
    try {
      if (file.size > 64 * 1024) throw new Error('Choose a parameter file under 64 KB.');
      const values = parseParameters(await file.text());
      for (const input of sliders) input.valueAsNumber = values[input.id];
      refresh();
      report(`Imported parameters from ${file.name}.`);
    } catch (error) {
      const reason = error instanceof jsyaml.YAMLException
        ? 'Check the YAML syntax and remove any duplicate keys.'
        : error.message;
      report(`Could not import. ${reason}`, true);
    } finally {
      loadButton.disabled = false;
    }
  });
}
