import { compare, normalize, filterRows, sortRows, toCsv } from './model.mjs';
import { festivalMap } from './map.js';

const get = id => document.getElementById(id);
const all = selector => document.querySelectorAll(selector);
const plural = n => n.toLocaleString('en') + (n === 1 ? ' festival' : ' festivals');
const unique = (items, key) => [...new Set(items.map(x => x[key]))].sort(compare);
function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  if (className) element.className = className;
  return element;
}
function source(row) {
  const link = node('a', 'Source ↗');
  link.href = row.url;
  link.title = new URL(row.url).hostname + ' · ' + row.name;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}
function badge(status) {
  const kind = status.endsWith(' window') ? 'window' : status.split(' ')[0].toLowerCase();
  return node('span', status, 'status ' + kind);
}
function describe(row) {
  const detail = node('article', '', 'festival-detail');
  detail.append(node('strong', row.name), node('div', row.city === row.country ? row.city : row.city + ', ' + row.country),
    node('div', row.when + ' · ' + row.kind), badge(row.status));
  if (row.days) detail.append(' · ' + row.days + (row.days === 1 ? ' day' : ' days'));
  if (row.note) detail.append(node('p', row.note));
  if (row.anchor) detail.append(node('p', 'Map point in ' + row.anchor + '.'));
  const links = node('div');
  const places = node('a', 'Google Maps ↗');
  places.href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent((row.anchor || row.city) + ', ' + row.country);
  places.target = '_blank';
  places.rel = 'noopener noreferrer';
  links.append(source(row), ' · ', places);
  detail.append(links);
  return detail;
}
function reveal(id) {
  const section = get(id);
  section.querySelector('h2.is-collapsed button')?.click();
  section.scrollIntoView({ block: 'start' });
}
function tableRow(row, locate) {
  const tr = node('tr');
  tr.dataset.id = row.id;
  const add = (...children) => {
    const cell = node('td');
    cell.append(...children);
    tr.append(cell);
  };
  const city = node('button', row.city, 'locate');
  city.title = 'Show ' + row.name + ' on the map';
  city.onclick = () => locate(row);
  const name = node('strong', row.name);
  add(row.when);
  if (row.note) add(name, node('small', row.note));
  else add(name);
  add(city, node('small', row.country));
  add(row.kind);
  add(badge(row.status));
  add(String(row.days ?? '—'));
  add(source(row));
  return tr;
}

function monthName(key, full = false) {
  return new Date(key + '-01T12:00Z').toLocaleString('en', {
    month: full ? 'long' : 'short', timeZone: 'UTC'
  });
}
function when(row) {
  const first = row.months[0].slice(0, 4);
  const last = row.months.at(-1).slice(0, 4);
  if (first === last) return row.timing + ' ' + first;
  if (!row.start) return row.months.map(m => monthName(m) + ' ' + m.slice(0, 4)).join(', ');
  return row.timing.includes(first) ? row.timing + ' ' + last :
    row.timing + ' (' + first + '–' + last + ')';
}

async function load(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(url + ' HTTP ' + response.status);
  return response.json();
}

function start({ festivals, months, updated }) {
  let map, shown, month = '', selection, key = 'timing', ascending = true;
  const controls = ['search', 'region', 'country', 'kind', 'status', 'duration'];
  const countries = unique(festivals, 'country');
  const labelMonth = m => monthName(m) + ' ' + m.slice(0, 4);
  get('period').textContent = labelMonth(months[0]) + ' – ' + labelMonth(months.at(-1));
  get('summary').textContent = plural(festivals.length) + ' across ' + countries.length +
    ' countries and territories · Updated ' + new Date(updated + 'T12:00Z').toLocaleDateString('en-GB', {
      year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'
    });
  get('coverage').textContent = 'This selection favors multi-day arts festivals and includes some shorter, longer and biennial events. Each festival has one primary art form.' +
    (updated.startsWith('2026-12') ? ' The original survey covered 2027. December 2026 includes only festivals that continue into January.' : '');
  for (const row of festivals) {
    row.when = when(row);
    row.search = normalize([row.name, row.city, row.country, row.region, row.kind, row.note, row.when, row.id].join(' '));
    row.element = tableRow(row, r => {
      reveal('geography');
      map?.locate(r);
    });
  }
  for (const id of ['region', 'kind', 'status']) {
    for (const value of unique(festivals, id)) get(id).add(new Option(value, value));
  }
  function updateCountries() {
    const region = get('region').value;
    const available = region ? unique(festivals.filter(r => r.region === region), 'country') : countries;
    const old = get('country').value;
    get('country').replaceChildren(new Option('All countries', ''), ...available.map(c => new Option(c, c)));
    if (available.includes(old)) get('country').value = old;
  }
  for (const m of ['', ...months]) {
    const button = node('button', m ? monthName(m) : 'All months');
    if (m) {
      button.title = monthName(m, true) + ' ' + m.slice(0, 4);
      button.setAttribute('aria-label', button.title);
      if (m === months[0] || m.endsWith('-01') || m === months.at(-1)) {
        button.append(node('span', ' ’' + m.slice(2, 4)));
      }
    }
    button.dataset.month = m;
    button.onclick = () => { month = m; update(); };
    get('months').append(button);
  }
  function renderList() {
    sortRows(shown, key, ascending);
    shown.forEach((r, i) => { r.order = i; });
    document.querySelector('#listing tbody').replaceChildren(...shown.map(r => r.element));
    document.querySelector('.sheet').scrollTop = 0;
    for (const button of all('[data-sort]')) {
      const th = button.parentElement;
      if (button.dataset.sort === key) th.setAttribute('aria-sort', ascending ? 'ascending' : 'descending');
      else th.removeAttribute('aria-sort');
    }
  }
  function updateToggle() {
    const extra = controls.slice(1).filter(id => get(id).value).length;
    const toggle = get('toggle-filters');
    toggle.textContent = get('filters').classList.contains('show-all') ? 'Fewer filters' :
      extra ? 'More filters (' + extra + ')' : 'More filters';
  }
  function update() {
    const { value: query } = get('search');
    shown = filterRows(festivals, { query, region: get('region').value, country: get('country').value,
      kind: get('kind').value, duration: get('duration').value, status: get('status').value, month, selection });
    for (const button of all('[data-month]')) button.setAttribute('aria-pressed', button.dataset.month === month);
    get('unrestrict').hidden = get('clear-area').hidden = !selection;
    updateToggle();
    get('reset-compact').disabled = get('reset').disabled = !selection && !month && controls.every(id => !get(id).value) && key === 'timing' && ascending;
    get('download').disabled = !shown.length;
    get('empty').hidden = !!shown.length;
    const count = unique(shown, 'country').length;
    get('counts').textContent = plural(shown.length) + ' · ' + count + (count === 1 ? ' country' : ' countries');
    get('result').textContent = plural(shown.length) + ' · ' + shown.filter(r => r.status === 'Published').length + ' with published dates';
    renderList();
    map?.refresh(shown, shown.length === festivals.length);
  }
  function reset(preset = {}) {
    selection = null;
    key = 'timing';
    ascending = true;
    month = preset.when ? months.find(m => m.endsWith('-' + preset.when)) : '';
    for (const id of controls) get(id).value = '';
    updateCountries();
    get('kind').value = preset.kind || '';
    get('country').value = preset.country || '';
    get('search').value = preset.query || '';
    update();
  }
  get('toggle-filters').onclick = () => {
    const expanded = get('filters').classList.toggle('show-all');
    get('toggle-filters').setAttribute('aria-expanded', expanded);
    updateToggle();
  };
  get('skip-map').onclick = () => reveal('results');
  get('reset-compact').onclick = get('reset').onclick = get('clear-empty').onclick = () => reset();
  get('clear-area').onclick = get('unrestrict').onclick = () => { selection = null; update(); };
  for (const preset of all('.examples button[data-query], .examples button[data-country], .examples button[data-kind]')) {
    preset.onclick = () => reset(preset.dataset);
  }
  for (const id of controls) {
    get(id).addEventListener(id === 'search' ? 'input' : 'change', () => {
      if (id === 'region') updateCountries();
      update();
    });
  }
  for (const button of all('[data-sort]')) {
    button.onclick = () => {
      ascending = button.dataset.sort !== key || !ascending;
      key = button.dataset.sort;
      get('reset-compact').disabled = get('reset').disabled = false;
      renderList();
    };
  }
  get('download').onclick = () => {
    const blob = new Blob([toCsv(shown)], { type: 'text/csv;charset=utf-8' });
    const link = node('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'Festival-Calendar-' + (month || updated) + '-' + shown.length + '.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  };

  reset();
  get('filters').hidden = get('calendar').hidden = false;
  load('./assets/world.json').then(world => {
    map = festivalMap(world, describe, group => {
      selection = new Set(group.map(row => row.id));
      update();
      reveal('results');
    });
    map.refresh(shown, shown.length === festivals.length);
  }).catch(error => {
    console.error(error);
    get('map-message').textContent = 'Map unavailable. Use the festival list below, or reload to try again.';
    get('map-message').hidden = false;
    document.querySelector('.map-actions').hidden = true;
    for (const button of all('.locate')) button.disabled = true;
  });
}

load('./calendar.json').then(start).catch(error => {
  console.error(error);
  get('summary').textContent = 'Could not load the calendar. Reload this page or download the full CSV.';
});
