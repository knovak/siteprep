const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
export const compare = collator.compare;
export const normalize = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function filterRows(rows, { query, region, country, kind, status, duration, month, selection }) {
  const words = normalize(query).split(' ');
  const [min, max] = duration.split(',').map(Number);
  return rows.filter(r => (!selection || selection.has(r.id))
    && (!month || r.months.includes(month))
    && (!region || region === r.region)
    && (!country || country === r.country)
    && (!kind || (kind === 'both' ? ['Multi-arts', 'Fringe'].includes(r.kind) : kind === r.kind))
    && (!status || (status === 'days' ? r.days : status === r.status))
    && (!duration || (duration === 'unknown' ? !r.days : r.days >= min && r.days <= max))
    && words.every(word => r.search.includes(word)));
}

export function sortRows(rows, key, ascending) {
  const dateKey = r => r.start || r.months[0] + '-32';
  return rows.sort((a, b) => {
    if (key === 'days' && !!a.days !== !!b.days) return a.days ? -1 : 1;
    const byDate = compare(dateKey(a), dateKey(b));
    const order = key === 'timing' ? byDate : key === 'days' ? a.days - b.days : compare(a[key], b[key]);
    return (ascending ? order : -order) || byDate || compare(a.city, b.city) || compare(a.name, b.name);
  });
}

export function toCsv(rows) {
  const header = ['Festival', 'City or area', 'Country or territory', 'Region', 'Art form',
    'Timing', 'Date status', 'Start', 'End', 'Days', 'Months', 'Note', 'Source URL', 'ID', 'Checked'];
  const lines = rows.map(r => [r.name, r.city, r.country, r.region, r.kind, r.timing, r.status,
    r.start, r.end, r.days, r.months.join(', '), r.note, r.url, r.id, r.checked]);
  const quote = v => '"' + String(v ?? '').replaceAll('"', '""') + '"';
  return '\ufeff' + [header, ...lines].map(line => line.map(quote).join(',')).join('\r\n') + '\r\n';
}

// Work in world pixels, independent of the viewport. Start with the busiest
// places, so a cluster stays on a real location and never moves when panning.
export function cluster(rows, project, gap) {
  const places = new Map();
  for (const row of rows) {
    const key = row.lat + ',' + row.lon;
    if (!places.has(key)) places.set(key, { lat: row.lat, lon: row.lon, rows: [] });
    places.get(key).rows.push(row);
  }
  const sites = [...places.values()].sort((a, b) =>
    b.rows.length - a.rows.length || a.lat - b.lat || a.lon - b.lon);
  const groups = [];
  for (const site of sites) {
    const point = project(site.lat, site.lon);
    let nearest, distance = gap;
    for (const g of groups) {
      const d = Math.hypot(point.x - g.point.x, point.y - g.point.y);
      if (d < distance) {
        nearest = g;
        distance = d;
      }
    }
    if (nearest) {
      nearest.rows.push(...site.rows);
      nearest.sites++;
    } else {
      groups.push({ ...site, point, sites: 1 });
    }
  }
  return groups;
}
