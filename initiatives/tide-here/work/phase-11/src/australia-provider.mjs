import {localDateForInstant, localMidnightUtc, placeInstantInRow} from '../../phase-1/src/day-model.mjs';
import {loadVerifiedDatasetObject, verifyDatasetVersion} from '../../phase-10/src/json-dataset.mjs';
import {buildExtremityRecord} from '../../phase-15/src/extremity.mjs';

function emptyDays(rows) {
  return rows.map(row => ({
    date: row.date,
    tides: [],
    sunrise: [],
    sunset: [],
    moonrise: [],
    moonset: [],
    moonPhase: null,
  }));
}

function datasetError(message, code = 'stored-dataset-unavailable') {
  const error = new Error(message);
  error.code = code;
  return error;
}

async function loadAustralianDataset(store, descriptor, stationId = null) {
  const verified = await verifyDatasetVersion(store, descriptor.dataRef);
  if (!verified.ready) throw datasetError(`Australian dataset is unavailable: ${verified.reason}`);
  const schema = verified.manifest.dataset.schema;
  const embeddedPort = schema === 'tide-here/australia-standard-ports/v3' && stationId;
  const objectName = embeddedPort ? `predictions-${stationId}`
    : ['tide-here/australia-standard-ports/v2', 'tide-here/australia-standard-ports/v3'].includes(schema)
      ? 'catalogue' : 'predictions';
  if (embeddedPort && !verified.manifest.objects.some(object => object.name === objectName)) {
    throw datasetError('Australian standard port is not in the active dataset', 'coverage-unavailable');
  }
  const loaded = await loadVerifiedDatasetObject(store, verified, objectName);
  if (!loaded.ready) throw datasetError(`Australian dataset is unavailable: ${loaded.reason}`);
  if (embeddedPort) {
    const port = loaded.value;
    if (port.schema !== 'tide-here/australia-port-predictions/v2'
        || port.dataset?.id !== verified.manifest.dataset.id
        || port.dataset?.version !== verified.manifest.dataset.version
        || port.dataset?.schema !== schema
        || port.station?.id !== stationId || port.stationId !== stationId
        || !Array.isArray(port.events)
        || port.events.some(event => event.stationId !== stationId)) {
      throw datasetError('Australian port predictions are unavailable or invalid');
    }
    return {...loaded, value: {schema, dataset: port.dataset, stations: [port.station], events: port.events}};
  }
  if (![
    'tide-here/australia-standard-ports/v1',
    'tide-here/australia-standard-ports/v2',
    'tide-here/australia-standard-ports/v3',
  ].includes(loaded.value.schema)) {
    throw datasetError('Australian dataset schema does not match the provider', 'stored-dataset-version-mismatch');
  }
  return loaded;
}

function validateRequest(request) {
  if (!request?.context?.input?.display || !request.context.place || !request.context.coast) {
    throw new Error('Australian forecast requires input, place and coast context');
  }
  if (!request.station?.id || !request.timeZone || !Array.isArray(request.rows) || request.rows.length !== 5) {
    throw new Error('Australian forecast requires a station, time zone and five local-day rows');
  }
  if (request.rows.some(row => !/^\d{4}-\d{2}-\d{2}$/.test(row.date))) {
    throw new Error('Australian forecast rows need local dates');
  }
}

export async function australianStationCatalogue({store, descriptor}) {
  const {value: dataset} = await loadAustralianDataset(store, descriptor);
  return dataset.stations.map(station => ({...station}));
}

async function loadPortEvents(store, descriptor, stationId) {
  const loaded = await loadAustralianDataset(store, descriptor, stationId);
  const dataset = loaded.value;
  const station = dataset.stations.find(item => item.id === stationId);
  if (!station) {
    const error = new Error('Australian standard port is not in the active dataset');
    error.code = 'coverage-unavailable';
    throw error;
  }
  let events;
  if (dataset.schema === 'tide-here/australia-standard-ports/v2') {
    const port = await loadVerifiedDatasetObject(store, loaded, `predictions-${station.id}`);
    if (!port.ready
        || port.value.schema !== 'tide-here/australia-port-predictions/v1'
        || port.value.dataset?.id !== dataset.dataset.id
        || port.value.dataset?.version !== dataset.dataset.version
        || port.value.stationId !== station.id
        || !Array.isArray(port.value.events)
        || port.value.events.some(event => event.stationId !== station.id)) {
      const error = new Error('Australian port predictions are unavailable or invalid');
      error.code = 'stored-dataset-unavailable';
      throw error;
    }
    events = port.value.events;
  } else {
    events = dataset.events.filter(event => event.stationId === station.id);
  }
  return {dataset, station, events};
}

function annualDescriptor(descriptor, year) {
  const dataRef = descriptor.annualDataRefs?.[String(year)];
  return dataRef ? {...descriptor, dataRef} : descriptor;
}

async function loadPortYear(store, descriptor, stationId, year) {
  const result = await loadPortEvents(store, annualDescriptor(descriptor, year), stationId);
  if (result.dataset.dataset.year !== year) {
    throw datasetError(
      `Australian predictions are not loaded for ${year}`,
      'dataset-year-unavailable',
    );
  }
  return result;
}

// Ranks heights against the port's stored annual predictions (Phase 15).
export async function extremityAustralianStandardPort({store, request, descriptor, now = () => new Date()}) {
  const stationId = request?.station?.id;
  const year = request?.year;
  if (!stationId || !Number.isInteger(year)) throw new Error('Australian extremity requires a station and a year');
  const {station, events} = await loadPortYear(store, descriptor, stationId, year);
  const from = Date.parse(localMidnightUtc(`${year}-01-01`, station.timeZone));
  const to = Date.parse(localMidnightUtc(`${year + 1}-01-01`, station.timeZone));
  return buildExtremityRecord({
    provider: descriptor.id,
    stationId: station.id,
    datum: station.datum,
    unit: 'm',
    year,
    events: events
      .filter(event => event.unit === 'm' && Date.parse(event.at) >= from && Date.parse(event.at) < to)
      .map(event => ({type: event.type, height: event.height})),
    computedAt: now(),
  });
}

export async function forecastAustralianStandardPort({store, request, descriptor}) {
  validateRequest(request);
  const years = [...new Set(request.rows.map(row => Number(row.date.slice(0, 4))))];
  const archives = await Promise.all(years.map(year => loadPortYear(store, descriptor, request.station.id, year)));
  const {station} = archives[0];
  for (const {dataset, station: port} of archives) {
    if (request.timeZone !== port.timeZone) throw new Error('Forecast time zone does not match the Australian port');
    if (station.datum !== port.datum) {
      throw datasetError('Australian prediction datum differs between annual tables', 'dataset-date-unavailable');
    }
    if (request.rows.some(row => Number(row.date.slice(0, 4)) === dataset.dataset.year
        && (row.date < dataset.dataset.coverageStart || row.date > dataset.dataset.coverageEnd))) {
      throw datasetError(
        `Australian prediction coverage is ${dataset.dataset.coverageStart} through ${dataset.dataset.coverageEnd}`,
        'dataset-date-unavailable',
      );
    }
  }

  const days = emptyDays(request.rows);
  const start = Date.parse(request.rows[0].startUtc);
  const events = archives.flatMap(archive => archive.events);
  // The first arrow cycle on January 1 can start with the final December tide.
  // That lookback is optional; it cannot force a valid January forecast to fall back.
  const previousYear = Number(localDateForInstant(start - 1, station.timeZone).slice(0, 4));
  if (!years.includes(previousYear) && descriptor.annualDataRefs) {
    const previous = await loadPortYear(store, descriptor, station.id, previousYear).catch(error => {
      if (['dataset-year-unavailable', 'coverage-unavailable', 'stored-dataset-unavailable'].includes(error.code)) return null;
      throw error;
    });
    if (previous?.station.datum === station.datum && previous.station.timeZone === station.timeZone) {
      events.push(...previous.events);
    }
  }
  let previousTide = null;
  for (const event of events) {
    if (Date.parse(event.at) < start
        && (!previousTide || Date.parse(event.at) > Date.parse(previousTide.at))) {
      previousTide = {type: event.type, at: event.at, height: event.height, unit: event.unit};
    }
    const placement = placeInstantInRow(event.at, request.rows, station.timeZone);
    if (!placement) continue;
    days[placement.rowIndex].tides.push({
      type: event.type,
      at: placement.instantUtc,
      localTime: placement.localTime,
      offsetMinutes: placement.offsetMinutes,
      offset: placement.offset,
      height: event.height,
      unit: event.unit,
    });
  }
  const eventCount = days.reduce((sum, day) => sum + day.tides.length, 0);
  const warnings = [];
  if (eventCount === 0) warnings.push({
    code: 'tides-unavailable',
    message: `No stored Australian predictions are available for these dates.`,
  });
  if (archives.some(({dataset}) => !dataset.dataset.isOfficial)) warnings.push({
    code: 'fixture-data',
    message: 'Synthetic Stage 3 fixture only; no Bureau or Australian Hydrographic Office predictions are included.',
  });

  return {
    input: {display: request.context.input.display},
    place: {...request.context.place},
    coast: {...request.context.coast},
    station: {
      provider: descriptor.id,
      country: station.country,
      id: station.id,
      name: station.name,
      kind: station.kind,
      datum: station.datum,
      referenceStationId: station.referenceStationId,
    },
    timeZone: station.timeZone,
    days,
    previousTide,
    sources: archives.map(({station, dataset}) => ({
      provider: descriptor.id,
      country: station.country,
      stationId: station.id,
      stationName: station.name,
      stationKind: station.kind,
      referenceStationId: station.referenceStationId,
      datum: station.datum,
      sourceUrl: station.sourceUrl ?? dataset.dataset.sourceUrl,
      licenceUrl: dataset.dataset.licenceUrl ?? null,
      licenceReference: dataset.dataset.licenceReference,
      attribution: dataset.dataset.attribution,
      disclaimer: dataset.dataset.disclaimer ?? null,
      retrievedAt: dataset.dataset.preparedAt,
      datasetVersion: dataset.dataset.sourceVersion ?? dataset.dataset.version,
      dataClass: dataset.dataset.dataClass,
      approximate: !dataset.dataset.isOfficial,
      official: dataset.dataset.isOfficial,
    })),
    warnings,
  };
}
