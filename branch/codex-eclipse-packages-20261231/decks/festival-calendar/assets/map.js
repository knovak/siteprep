import { cluster } from './model.mjs';

const get = id => document.getElementById(id);
const latLng = row => [row.lat, row.lon];

export function festivalMap(world, describe, restrict) {
  const L = window.L;
  const map = L.map('map', {
    crs: L.CRS.EPSG4326, minZoom: -2, maxZoom: 9, zoomSnap: 0, zoomDelta: 0.8,
    maxBounds: [[-92, -195], [95, 195]], maxBoundsViscosity: 0.9,
    preferCanvas: true, zoomAnimation: false, markerZoomAnimation: false
  });
  const globe = [[-58, -180], [81, 180]];
  const points = L.layerGroup().addTo(map);
  const labels = L.layerGroup().addTo(map);
  const panel = get('details');
  let rows = [], selected = [], wholeWorld = true, focused, pendingFit;
  fit([]);
  L.geoJSON(world, {
    interactive: false, smoothFactor: 0.45,
    style: { color: '#a3b8c3', weight: 0.8, fillColor: '#f9f8ee', fillOpacity: 1 }
  }).addTo(map);
  for (let lat = -60; lat <= 60; lat += 30) {
    grid([[lat, -180], [lat, 180]]);
  }
  for (let lon = -150; lon <= 150; lon += 30) {
    grid([[-90, lon], [90, lon]]);
  }
  function grid(pair) {
    L.polyline(pair, { color: '#58849a', weight: 0.6, opacity: 0.24, interactive: false }).addTo(map);
  }
  function close() {
    panel.hidden = true;
    selected = [];
    focused?.classList.remove('selected');
    focused = null;
  }
  function open(group, el) {
    close();
    focused = el;
    el?.classList.add('selected');
    selected = [...group.rows].sort((a, b) => a.order - b.order);
    const city = selected[0].anchor || selected[0].city;
    get('selection').textContent = group.sites > 1
      ? selected.length + ' festivals · ' + group.sites + ' places'
      : city + ' · ' + selected.length;
    get('zoom').hidden = group.sites === 1 || map.getZoom() >= map.getMaxZoom();
    get('panel-list').replaceChildren(...selected.map(describe));
    get('panel-list').scrollTop = 0;
    panel.classList.toggle('left', !!el && map.latLngToContainerPoint(latLng(group)).x > map.getSize().x * 0.58);
    panel.hidden = false;
    if (getComputedStyle(panel).position === 'static') panel.scrollIntoView({ block: 'nearest' });
  }
  function preview(group) {
    const tip = document.createElement('div');
    const first = group.rows[0];
    const title = document.createElement('strong');
    title.textContent = (first.anchor || first.city) + ', ' + first.country + (group.sites > 1 ? ' and nearby' : '');
    tip.append(title);
    for (const row of group.rows.slice(0, 2)) {
      const line = document.createElement('div');
      line.textContent = row.name + ' · ' + row.when + ' · ' + row.status;
      tip.append(line);
    }
    if (group.rows.length > 2) tip.append('+ ' + (group.rows.length - 2) + ' more');
    return tip;
  }

  // Reserve room around pins, then add names without covering the markers.
  const countries = world.features.map(f => f.properties).sort((a, b) => a.rank - b.rank);
  function addLabels(groups) {
    labels.clearLayers();
    const occupied = groups.map(({ point }) => [point.x, point.y, 17, 17]);
    function label(location, text, isCity = false) {
      const p = map.project(latLng(location));
      const x = p.x, y = p.y + (isCity ? 26 : 0), half = text.length * 3.6 + 4;
      if (occupied.some(([px, py, w, h]) => Math.abs(x - px) < w + half && Math.abs(y - py) < h + 8)) return;
      occupied.push([x, y, half, 8]);
      const span = document.createElement('span');
      span.textContent = text;
      const icon = L.divIcon({ className: 'place-name' + (isCity ? ' city' : ''),
        html: span, iconSize: [2 * half, 16], iconAnchor: [half, isCity ? -18 : 8] });
      L.marker(latLng(location), { icon, interactive: false, keyboard: false, pane: 'shadowPane' }).addTo(labels);
    }
    if (map.getZoom() > 3 || rows.length <= 12) {
      for (const g of groups) label(g, g.rows[0].anchor || g.rows[0].city, true);
    }
    for (const c of countries) if (c.rank <= map.getZoom() + 1.2) label(c, c.name);
  }
  function redraw() {
    points.clearLayers();
    const narrow = map.getSize().x < 600;
    const groups = cluster(rows, (lat, lon) => map.project([lat, lon]), narrow ? 32 : 37);
    addLabels(groups);
    for (const g of groups) {
      const n = g.rows.length;
      const size = n === 1 ? 22 : (narrow ? 29 : 33) - (n < 10 ? 5 : 0);
      const content = document.createElement('span');
      if (n > 1) content.textContent = n;
      const icon = L.divIcon({
        className: 'festival-marker ' + (n === 1 ? 'single' : n < 10 ? 'several' : 'many'),
        iconSize: [size, size], html: content
      });
      const marker = L.marker(latLng(g), { icon, riseOnHover: true }).addTo(points);
      const el = marker.getElement();
      el.dataset.count = n;
      el.setAttribute('aria-label', [g.rows[0].city, n === 1 ? g.rows[0].name : n + ' festivals'].join(', '));
      if (matchMedia('(hover: hover)').matches) {
        marker.bindTooltip(() => preview(g), { direction: 'auto', className: 'festival-tip', opacity: 1 });
        marker.on('tooltipopen', ({ tooltip }) => {
          const box = tooltip.getElement();
          const { top, bottom } = box.getBoundingClientRect();
          const frame = map.getContainer().getBoundingClientRect();
          box.style.marginTop = Math.max(frame.top + 4 - top, Math.min(0, frame.bottom - 4 - bottom)) + 'px';
        });
      }
      marker.on('click', () => {
        marker.closeTooltip();
        open(g, el);
      });
    }
  }

  function fit(list, maxZoom = 6) {
    const global = !list.length;
    const bounds = global ? globe : L.latLngBounds(list.map(latLng));
    const padding = global ? 16 : 36;
    map.fitBounds(bounds, { padding: [padding, padding], maxZoom, animate: false });
    wholeWorld = global;
  }
  function resize() {
    if (!get('map').clientWidth) return;
    const wasWorld = wholeWorld;
    map.invalidateSize({ animate: false });
    map.setMinZoom(-2);
    map.setMinZoom(map.getBoundsZoom(globe, false, L.point(32, 32)));
    if (pendingFit) {
      fit(pendingFit);
      pendingFit = null;
    } else if (wasWorld) fit([]);
    redraw();
  }
  function toggleExpand() {
    const active = get('geography').classList.toggle('expanded');
    document.body.classList.toggle('map-open', active);
    get('expand').setAttribute('aria-pressed', String(active));
    const title = active ? 'Exit expanded map' : 'Expand map';
    get('expand').setAttribute('aria-label', title);
    get('expand').title = title;
    resize();
  }
  get('expand').onclick = toggleExpand;
  get('map-heading').addEventListener('collapsible-topics:toggle', e => {
    if (!e.detail.expanded && document.body.classList.contains('map-open')) toggleExpand();
  });
  get('fit').onclick = () => { close(); fit(rows); };
  get('world').onclick = () => { close(); fit([]); };
  get('close').onclick = close;
  get('zoom').onclick = () => {
    const subset = selected;
    close();
    fit(subset, map.getMaxZoom());
  };
  get('show-list').onclick = () => {
    const subset = selected;
    close();
    if (document.body.classList.contains('map-open')) toggleExpand();
    restrict(subset);
  };
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (!panel.hidden) close();
    else if (document.body.classList.contains('map-open')) toggleExpand();
  });
  map.on('click', close);
  map.on('zoomstart dragstart', () => { wholeWorld = false; });
  map.on('zoomend', redraw);
  new ResizeObserver(resize).observe(get('map'));
  return {
    refresh(filtered, all) {
      close();
      rows = filtered;
      const msg = get('map-message');
      msg.textContent = 'No festivals match these filters.';
      msg.hidden = rows.length > 0;
      get('fit').disabled = !rows.length;
      const target = all ? [] : rows;
      if (!get('map').clientWidth) {
        pendingFit = target;
        return;
      }
      const previous = map.getZoom();
      fit(target);
      // A zoom change redraws the layer via zoomend.
      if (map.getZoom() === previous) redraw();
    },
    locate(row) {
      map.invalidateSize();
      pendingFit = null;
      fit([row]);
      open({ rows: [row], sites: 1 });
      if (map.getSize().x > 720) map.panBy([145, 0], { animate: false });
    }
  };
}
