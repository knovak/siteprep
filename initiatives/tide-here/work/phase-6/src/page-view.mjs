import { localDateForInstant } from '../../phase-1/src/day-model.mjs';
import { calculateMoonPhase, eventDisplayState } from '../../phase-4/src/astronomy.mjs';
import { FAILURE_MESSAGES } from '../../phase-5/src/resolve-forecast.mjs';
import { EXTREMITY_CAVEAT, extremityHeadline, extremitySentence, quantileAt, rankTide } from '../../phase-15/src/extremity.mjs';

const STATE_ACTIONS = Object.freeze({
  'invalid-input': 'Edit the entry',
  'place-not-found': 'Edit and try again',
  'geocoder-unavailable': 'Retry place lookup',
  'coverage-unavailable': 'Try another supported coast',
  'coast-choice-required': 'Review alternative coasts',
  'tides-unavailable': 'Retry tide predictions',
  'astronomy-unavailable': 'Retry sun and moon',
  'no-event': 'No retry needed',
  'fixture-data': 'Test data only',
  'approximate-fallback': 'Use as an estimate only',
  'location-permission-denied': 'Try location again',
  'location-unavailable': 'Try location again'
});

const PAGE_FAILURE_MESSAGES = Object.freeze({
  ...FAILURE_MESSAGES,
  'fixture-data': 'Australian test-port results use synthetic fixture data, not official tide predictions.',
  'approximate-fallback': 'FES2022 is an approximate harmonic model; weather and storm surge are not included.',
  'location-permission-denied': 'Location access was not allowed. Allow location for this Site, then choose Show here again.',
  'location-unavailable': 'Your browser could not provide a location. Try Show here again, or enter a place or coordinates.'
});

const PROVIDER_LABELS = Object.freeze({
  noaa: 'NOAA',
  chs: 'CHS',
  'australia-standard-ports': 'Australian test port',
  fes2022: 'FES2022 approximate model'
});

export function providerLabel(provider, {official = false} = {}) {
  if (provider === 'australia-standard-ports') return official ? 'Bureau of Meteorology' : 'Australian test port';
  return PROVIDER_LABELS[provider] || String(provider || '').toUpperCase();
}

export function statePresentation(code) {
  if (!PAGE_FAILURE_MESSAGES[code] || !STATE_ACTIONS[code]) throw new RangeError(`Unknown page state: ${code}`);
  return Object.freeze({ code, message: PAGE_FAILURE_MESSAGES[code], action: STATE_ACTIONS[code] });
}

export function formatCoastTime(instant, timeZone) {
  if (!timeZone) throw new TypeError('A coast time zone is required');
  const date = new Date(instant);
  if (!Number.isFinite(date.getTime())) throw new RangeError(`Invalid event instant: ${instant}`);
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h12'
  }).format(date);
}

export function coastDateLabel(localDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) throw new RangeError(`Invalid local date: ${localDate}`);
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  }).format(new Date(`${localDate}T12:00:00Z`));
}

function astronomyEvent(day, name, timeZone) {
  const state = eventDisplayState(day, name);
  if (state) return Object.freeze({ label: state.message, code: state.code });
  return Object.freeze({
    label: day[name].map((instant) => formatCoastTime(instant, timeZone)).join(', '),
    code: null
  });
}

// This is progress between predicted extrema, not a measured water height.
export function tideProgress(events, currentInstant = new Date()) {
  const currentTime = new Date(currentInstant).getTime();
  if (!Number.isFinite(currentTime)) throw new RangeError(`Invalid current instant: ${currentInstant}`);
  const ordered = events.filter((event) => event && ['high', 'low'].includes(event.type) && Number.isFinite(Date.parse(event.at)))
    .sort((left, right) => Date.parse(left.at) - Date.parse(right.at));
  const next = ordered.find((event) => Date.parse(event.at) > currentTime);
  if (!next) return null;
  const previous = ordered.findLast((event) => Date.parse(event.at) <= currentTime);
  const bounded = previous && previous.type !== next.type && Date.parse(previous.at) < Date.parse(next.at);
  const elapsed = bounded ? (currentTime - Date.parse(previous.at)) / (Date.parse(next.at) - Date.parse(previous.at)) : null;
  return Object.freeze({
    direction: next.type === 'high' ? 'up' : 'down',
    label: next.type === 'high' ? 'Rising' : 'Falling',
    nextType: next.type,
    nextAt: next.at,
    fill: elapsed === null ? null : next.type === 'high' ? elapsed : 1 - elapsed,
    description: elapsed === null
      ? 'Previous tide unavailable; fill cannot be estimated.'
      : 'Fill shows time-based progress between predicted high and low tides, not measured water height.'
  });
}

export function moonPhaseIcon(phase, southernHemisphere = false) {
  if (!Number.isFinite(phase?.phase)) return null;
  return Object.freeze({
    // The lit half faces the opposite way in the southern hemisphere.
    phase: ((phase.phase % 1) + 1) % 1,
    southernHemisphere,
    label: phase.name
  });
}

export function formatHeight(height, unit) {
  const primary = `${height.toFixed(2)} ${unit}`;
  if (unit !== 'm') return primary;
  const feet = (height / 0.3048).toFixed(1);
  return `${primary}, ${feet === '-0.0' ? '0.0' : feet}ft`;
}

// Distances from the top of the annual scale, as fractions of its height.
function dayRange(day, record) {
  if (!record || Number(day.date.slice(0, 4)) !== record.year) return null;
  const upper = quantileAt(record, 'high', 0.90);
  const lower = quantileAt(record, 'low', 0.10);
  if (!Number.isFinite(upper) || !Number.isFinite(lower) || upper <= lower) return null;
  let high = -Infinity;
  let low = Infinity;
  for (const event of day.tides) {
    if (event.unit !== record.unit || !Number.isFinite(event.height)) return null;
    if (event.type === 'high') high = Math.max(high, event.height);
    if (event.type === 'low') low = Math.min(low, event.height);
  }
  if (high <= low) return null;
  const position = (height) => Math.min(1, Math.max(0, (upper - height) / (upper - lower)));
  return {
    top: position(high),
    bottom: position(low),
    description: `For ${record.year}, the top edge marks the highest 10% of high tides (${formatHeight(upper, record.unit)} and above). The bottom edge marks the lowest 10% of low tides (${formatHeight(lower, record.unit)} and below). Today's high is ${formatHeight(high, record.unit)} and low is ${formatHeight(low, record.unit)}.`
  };
}

// A marked height carries its level and the explanation shown on click or tap.
export function tideExtremity(event, record, { modelPoint = false, height } = {}) {
  const rank = rankTide(record, event);
  if (!rank) return null;
  return Object.freeze({
    level: rank.level,
    top: rank.top,
    headline: extremityHeadline(rank, height ?? formatHeight(event.height, event.unit)),
    sentence: extremitySentence(rank, { modelPoint }),
    caveat: EXTREMITY_CAVEAT
  });
}

export function dayViewModel(day, timeZone, currentInstant = new Date(), { latitude = 0, progress = null, extremity = null, modelPoint = false } = {}) {
  const currentTime = new Date(currentInstant).getTime();
  if (!Number.isFinite(currentTime)) throw new RangeError(`Invalid current instant: ${currentInstant}`);
  const isToday = day.date === localDateForInstant(currentInstant, timeZone);
  const phase = isToday && day.moonPhase && day.astronomyState !== 'unavailable'
    ? calculateMoonPhase(currentInstant) : day.moonPhase;
  return Object.freeze({
    date: day.date,
    isToday,
    tideProgress: isToday && progress ? { ...progress, range: dayRange(day, extremity) } : null,
    label: coastDateLabel(day.date),
    tides: Object.freeze(day.tides.map((event) => {
      const height = formatHeight(event.height, event.unit);
      return Object.freeze({
        type: event.type === 'high' ? 'High tide' : 'Low tide',
        kind: event.type,
        extremity: tideExtremity(event, extremity, { modelPoint, height }),
        time: formatCoastTime(event.at, timeZone),
        height,
        isPast: new Date(event.at).getTime() < currentTime
      });
    })),
    sunrise: astronomyEvent(day, 'sunrise', timeZone),
    sunset: astronomyEvent(day, 'sunset', timeZone),
    moonrise: astronomyEvent(day, 'moonrise', timeZone),
    moonset: astronomyEvent(day, 'moonset', timeZone),
    moonPhase: phase?.name || 'Unavailable',
    moonIcon: moonPhaseIcon(phase, latitude < 0)
  });
}

export function forecastViewModel(forecast, currentInstant = new Date(), { extremity = null } = {}) {
  if (!forecast?.input?.display || !forecast?.place?.name || !forecast?.coast?.name || !forecast?.station?.name || !forecast?.timeZone) {
    throw new TypeError('A complete normalized forecast is required');
  }
  const progress = tideProgress([forecast.previousTide, ...forecast.days.flatMap((day) => day.tides)], currentInstant);
  const predictionSource = forecast.sources?.find((source) => source.provider === forecast.station.provider) ?? null;
  return Object.freeze({
    entered: forecast.input.display,
    resolved: forecast.place.name,
    coast: forecast.coast.name,
    station: forecast.station.name,
    stationKind: forecast.station.kind,
    provider: providerLabel(forecast.station.provider, {official: predictionSource?.official === true}),
    providerId: forecast.station.provider,
    datum: forecast.station.datum,
    source: predictionSource ? Object.freeze({...predictionSource}) : null,
    timeZone: forecast.timeZone,
    warnings: Object.freeze(forecast.warnings.map((warning) => statePresentation(warning.code))),
    extremityYear: extremity?.year ?? null,
    days: Object.freeze(forecast.days.map((day) => dayViewModel(day, forecast.timeZone, currentInstant, {
      latitude: forecast.place.lat,
      progress,
      extremity,
      modelPoint: forecast.station.kind === 'model-point'
    })))
  });
}
