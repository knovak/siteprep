import {initializeJsonDataset} from '../../phase-10/src/json-dataset.mjs';
import {
  ACTIVE_REGISTRY_KEY,
  initializeProviderRegistry,
  loadActiveProviderRegistry,
} from '../../phase-10/src/provider-registry.mjs';
import {australiaAnnualReleases} from '../../phase-11/fixtures/australia-annual-releases.mjs';
import {loadAustraliaPreparedOfficial} from '../../phase-11/fixtures/australia-prepared-official.mjs';
import {australiaShardedDatasetBundle} from '../../phase-11/src/australia-importer.mjs';
import {fesSourceOfficial} from '../fixtures/fes-source-official.mjs';
import {stageFourProviderRegistry} from '../fixtures/provider-registry.mjs';
import {fesDatasetBundle, prepareFesDataset} from './fes-preparer.mjs';

const fesPreparedOfficial = await prepareFesDataset(fesSourceOfficial);

export async function initializeStageFour(store, {
  now = () => new Date(),
  annualReleases = australiaAnnualReleases,
} = {}) {
  const existingRegistry = await loadActiveProviderRegistry(store);
  const australiaPreparedOfficial = await loadAustraliaPreparedOfficial();
  const australia = await initializeJsonDataset(store, australiaShardedDatasetBundle(australiaPreparedOfficial), {now});
  const fes = await initializeJsonDataset(store, await fesDatasetBundle(fesPreparedOfficial), {now});
  const annualDataRefs = {};
  const archiveVersions = [];
  const baseIds = australiaPreparedOfficial.stations.map(station => station.id).sort().join(',');
  const preparedReleases = await Promise.all(annualReleases.map(load => load()));
  for (const prepared of preparedReleases.sort((a, b) => a.dataset.year - b.dataset.year)) {
    const year = prepared.dataset.year;
    if (year <= australiaPreparedOfficial.dataset.year || annualDataRefs[year]) {
      throw new Error(`Unexpected or duplicated supplemental Australian year: ${year}`);
    }
    if (prepared.stations.map(station => station.id).sort().join(',') !== baseIds) {
      throw new Error(`Australian ${year} station inventory differs from the current catalogue`);
    }
    const bundle = australiaShardedDatasetBundle(prepared);
    await initializeJsonDataset(store, bundle, {now});
    annualDataRefs[year] = {
      id: bundle.dataset.id,
      version: bundle.dataset.version,
      verification: 'manifest-and-selected-objects',
    };
    archiveVersions.push(bundle.dataset.version);
  }
  const existingFes = existingRegistry.ready
    ? existingRegistry.registry.providers.find(provider => provider.id === 'fes2022')
    : null;
  const globalFes = existingFes?.dataRef?.id?.startsWith('fes2022b-global-coast');
  const baseAustralia = stageFourProviderRegistry.providers.find(provider => provider.id === 'australia-standard-ports');
  const hasAnnualReleases = archiveVersions.length > 0;
  const australiaDescriptor = hasAnnualReleases ? {...baseAustralia, annualDataRefs} : baseAustralia;
  const australiaVersionSuffix = hasAnnualReleases ? `-au-years-${archiveVersions.join('-')}` : '';
  const withAustralia = registry => ({
    ...registry,
    version: registry.version.replace(/-au-years-.*$/, '') + australiaVersionSuffix,
    providers: registry.providers.map(provider => provider.id === australiaDescriptor.id ? australiaDescriptor : provider),
  });
  const existingAustralia = existingRegistry.ready
    ? existingRegistry.registry.providers.find(provider => provider.id === 'australia-standard-ports')
    : null;
  const alreadyMigrated = globalFes
    && JSON.stringify(existingAustralia?.dataRef) === JSON.stringify(australiaDescriptor.dataRef)
    && JSON.stringify(existingAustralia?.annualDataRefs) === JSON.stringify(australiaDescriptor.annualDataRefs);
  const registryDefinition = alreadyMigrated ? existingRegistry.registry : withAustralia(globalFes ? {
    ...existingRegistry.registry,
    version: `${existingRegistry.registry.version.replace(/-au-years-.*$/, '').replace(/-au-ports-r[12]$/, '')}-au-ports-r2`,
  } : stageFourProviderRegistry);
  const registry = alreadyMigrated ? {
    created: [],
    updated: [],
    unchanged: [ACTIVE_REGISTRY_KEY],
    registry: {id: registryDefinition.id, version: registryDefinition.version},
    activeRegistryKey: ACTIVE_REGISTRY_KEY,
    preserved: true,
  } : await initializeProviderRegistry(store, registryDefinition, {now, verifyObjectsFor: ['australia-standard-ports']});
  return {stage: 4, australia, fes, registry};
}
