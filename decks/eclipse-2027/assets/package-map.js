/* Regional orientation points, not promised observing positions. */
(() => {
  const locations = [
  {
    "name": "Torremolinos / BLUESEA Al Andalus",
    "country": "Spain",
    "lat": 36.6154502,
    "lng": -4.5039499,
    "description": "Candidate hotel for Wild Watching III; programme spelling/property assignment to confirm, not the eclipse site"
  },
  {
    "name": "Fuengirola / Sohail Castle surroundings",
    "country": "Spain",
    "lat": 36.5253818,
    "lng": -4.6287907,
    "description": "Wild Watching photography excursion area; not an allocated entry or eclipse site"
  },
  {
    "name": "Artola / Cabopino dunes",
    "country": "Spain",
    "lat": 36.48625,
    "lng": -4.74747,
    "description": "Coastal dune photo area, approximate orientation; not the eclipse site"
  },
  {
    "name": "Sotogrande viewing region",
    "country": "Spain",
    "lat": 36.29436,
    "lng": -5.32019,
    "description": "Regional orientation only; Wild Watching's exact observing coordinates and duration require confirmation"
  },
  {
    "name": "Siwa Oasis / واحة سيوة",
    "country": "Egypt",
    "lat": 29.203171,
    "lng": 25.519545,
    "description": "Oasis orientation only; META / Astro Trails hotel and exact eclipse sites are unpublished"
  },
  {
    "name": "Cádiz viewing region",
    "country": "Spain",
    "lat": 36.53,
    "lng": -6.29,
    "description": "Approximate city / Balmoral stay",
    "countryMarker": true
  },
  {
    "name": "Vejer / Tugasa Convento San Francisco",
    "country": "Spain",
    "lat": 36.25,
    "lng": -5.97,
    "description": "Approximate town / hotel orientation"
  },
  {
    "name": "Chiclana / Hotel Valentin Sancti Petri",
    "country": "Spain",
    "lat": 36.35771,
    "lng": -6.17082,
    "description": "Hotel orientation from OpenStreetMap; the rural eclipse site is elsewhere and unpublished"
  },
  {
    "name": "Jerez de la Frontera",
    "country": "Spain",
    "lat": 36.68167,
    "lng": -6.13778,
    "description": "Excursion city; not the eclipse site"
  },
  {
    "name": "Barcelona",
    "country": "Spain",
    "lat": 41.38278,
    "lng": 2.17694,
    "description": "Virgin embarkation city; not the eclipse site"
  },
  {
    "name": "Málaga",
    "country": "Spain",
    "lat": 36.72,
    "lng": -4.42,
    "description": "Airport and route hub"
  },
  {
    "name": "Granada",
    "country": "Spain",
    "lat": 37.18,
    "lng": -3.6,
    "description": "Itinerary city"
  },
  {
    "name": "Córdoba",
    "country": "Spain",
    "lat": 37.89,
    "lng": -4.78,
    "description": "Itinerary city"
  },
  {
    "name": "Seville",
    "country": "Spain",
    "lat": 37.39,
    "lng": -5.98,
    "description": "Itinerary city"
  },
  {
    "name": "Algeciras",
    "country": "Spain",
    "lat": 36.13,
    "lng": -5.45,
    "description": "Itinerary city"
  },
  {
    "name": "Strait of Gibraltar",
    "country": "Spain",
    "lat": 35.99,
    "lng": -5.57,
    "description": "Broad viewing region, exact site unpublished",
    "zoom": 7
  },
  {
    "name": "Tangier viewing region",
    "country": "Morocco",
    "lat": 35.76,
    "lng": -5.83,
    "description": "Approximate city / regional viewing hub",
    "countryMarker": true
  },
  {
    "name": "Chefchaouen / Rif trek region",
    "country": "Morocco",
    "lat": 35.17,
    "lng": -5.27,
    "description": "City and regional trek orientation"
  },
  {
    "name": "Oued Laou",
    "country": "Morocco",
    "lat": 35.45,
    "lng": -5.09,
    "description": "Coastal trek endpoint, not exact observing site"
  },
  {
    "name": "Marrakesh",
    "country": "Morocco",
    "lat": 31.63,
    "lng": -7.98,
    "description": "Itinerary city"
  },
  {
    "name": "Fes",
    "country": "Morocco",
    "lat": 34.03,
    "lng": -5.0,
    "description": "Itinerary city"
  },
  {
    "name": "Oran viewing region",
    "country": "Algeria",
    "lat": 35.7,
    "lng": -0.64,
    "description": "City orientation; observing site planned south of city",
    "countryMarker": true
  },
  {
    "name": "Algiers",
    "country": "Algeria",
    "lat": 36.75,
    "lng": 3.06,
    "description": "Airport and route hub"
  },
  {
    "name": "Timgad",
    "country": "Algeria",
    "lat": 35.48,
    "lng": 6.47,
    "description": "Published Dragoman viewing locality"
  },
  {
    "name": "Algerian Sahara",
    "country": "Algeria",
    "lat": 27.2,
    "lng": 2.8,
    "description": "Broad expedition region; not the eclipse site",
    "zoom": 5
  },
  {
    "name": "Tunis",
    "country": "Tunisia",
    "lat": 36.81,
    "lng": 10.18,
    "description": "Airport and route hub"
  },
  {
    "name": "Offshore Tunisia",
    "country": "Tunisia",
    "lat": 34.5,
    "lng": 11.3,
    "description": "Broad marine viewing region; not a promised ship position",
    "zoom": 6,
    "icon": "🚢",
    "countryMarker": true
  },
  {
    "name": "Luxor viewing region",
    "country": "Egypt",
    "lat": 25.69,
    "lng": 32.64,
    "description": "Approximate city / viewing hub and Orient Grand Sun boarding region; final berth unpublished",
    "countryMarker": true
  },
  {
    "name": "Winter Palace / Hamees area",
    "country": "Egypt",
    "lat": 25.696,
    "lng": 32.639,
    "description": "Approximate mooring-neighbourhood orientation"
  },
  {
    "name": "Jolie Ville / Nile Plaza area",
    "country": "Egypt",
    "lat": 25.65,
    "lng": 32.62,
    "description": "Approximate mooring-neighbourhood orientation"
  },
  {
    "name": "Luxor West Bank / Al Wadi / Villa Kamose / Villa Nile House",
    "country": "Egypt",
    "lat": 25.73,
    "lng": 32.61,
    "description": "Broad stay region; not exact property/rooftop coordinates"
  },
  {
    "name": "Pyramisa Luxor hotel area",
    "country": "Egypt",
    "lat": 25.68678,
    "lng": 32.63081,
    "description": "Approximate hotel grounds; Majestic Egypt viewing is planned in the pool garden, exact position to confirm"
  },
  {
    "name": "Cairo",
    "country": "Egypt",
    "lat": 30.04,
    "lng": 31.24,
    "description": "Airport and route hub"
  },
  {
    "name": "Alexandria",
    "country": "Egypt",
    "lat": 31.2,
    "lng": 29.92,
    "description": "Itinerary city"
  },
  {
    "name": "Minya / MG Nefertiti Hotel area",
    "country": "Egypt",
    "lat": 28.11,
    "lng": 30.75,
    "description": "Approximate city / hotel / viewing region"
  },
  {
    "name": "Assiut viewing region",
    "country": "Egypt",
    "lat": 27.18,
    "lng": 31.19,
    "description": "City orientation; camps need separate coordinates"
  },
  {
    "name": "Sohag",
    "country": "Egypt",
    "lat": 26.56,
    "lng": 31.7,
    "description": "Itinerary city"
  },
  {
    "name": "Abydos",
    "country": "Egypt",
    "lat": 26.18,
    "lng": 31.92,
    "description": "Temple area / published viewing locality"
  },
  {
    "name": "Dendera",
    "country": "Egypt",
    "lat": 26.14,
    "lng": 32.67,
    "description": "Itinerary temple area"
  },
  {
    "name": "Esna",
    "country": "Egypt",
    "lat": 25.29,
    "lng": 32.55,
    "description": "Nile itinerary town"
  },
  {
    "name": "Edfu",
    "country": "Egypt",
    "lat": 24.98,
    "lng": 32.87,
    "description": "Nile itinerary town"
  },
  {
    "name": "Aswan",
    "country": "Egypt",
    "lat": 24.09,
    "lng": 32.9,
    "description": "Route hub; a Nile stay is not itself proof of eclipse viewing"
  },
  {
    "name": "Gloria Aqua Park / New Aswan",
    "country": "Egypt",
    "lat": 24.18409,
    "lng": 32.85121,
    "description": "Indicative hotel orientation; substitution possible, not the Luxor eclipse site"
  },
  {
    "name": "Lake Nasser / Nubia",
    "country": "Egypt",
    "lat": 23.25,
    "lng": 32.65,
    "description": "Broad boat-travel region, separate from published viewing sites",
    "zoom": 6,
    "icon": "🚢"
  },
  {
    "name": "Abu Simbel",
    "country": "Egypt",
    "lat": 22.34,
    "lng": 31.63,
    "description": "Itinerary temple area"
  },
  {
    "name": "Hurghada / Steigenberger Aqua Magic",
    "country": "Egypt",
    "lat": 27.2,
    "lng": 33.83,
    "description": "Approximate resort-city orientation; viewing excursion is to Luxor"
  },
  {
    "name": "El Quseir / Mövenpick resort area",
    "country": "Egypt",
    "lat": 26.1,
    "lng": 34.28,
    "description": "Approximate resort-city orientation; viewing trip is to Assiut"
  },
  {
    "name": "Kharga / Western Desert",
    "country": "Egypt",
    "lat": 25.45,
    "lng": 30.55,
    "description": "Oasis / broad expedition region"
  },
  {
    "name": "Bahariya",
    "country": "Egypt",
    "lat": 28.35,
    "lng": 28.86,
    "description": "Oasis / broad viewing region"
  },
  {
    "name": "Black Desert",
    "country": "Egypt",
    "lat": 28.05,
    "lng": 28.75,
    "description": "Broad camp/viewing region; exact site unpublished",
    "zoom": 7
  },
  {
    "name": "White Desert / Star Camp region",
    "country": "Egypt",
    "lat": 27.3,
    "lng": 28.2,
    "description": "Broad desert/camp region; not a precise camp pin",
    "zoom": 7
  },
  {
    "name": "Abu Mohareq dunes",
    "country": "Egypt",
    "lat": 27.4,
    "lng": 29.6,
    "description": "Broad dune system; not final viewing coordinates",
    "zoom": 6
  },
  {
    "name": "Southampton",
    "country": "Transit",
    "lat": 50.91,
    "lng": -1.4,
    "description": "Balmoral embarkation / disembarkation"
  },
  {
    "name": "Athens",
    "country": "Transit",
    "lat": 37.98,
    "lng": 23.73,
    "description": "Oosterdam embarkation / disembarkation"
  },
  {
    "name": "Mövenpick Cairo Media City / موفنبيك مدينة الإنتاج الإعلامي",
    "country": "Egypt",
    "lat": 29.965727,
    "lng": 31.021363,
    "description": "Temple World indicative hotel; substitution possible, not an eclipse site"
  },
  {
    "name": "El Gouna / Steigenberger Golf Resort / الجونة",
    "country": "Egypt",
    "lat": 27.390947,
    "lng": 33.677822,
    "description": "Temple World overnight region; exact hotel match to reconfirm, not totality"
  },
  {
    "name": "Helwan Observatory / مرصد حلوان",
    "country": "Egypt",
    "lat": 29.859,
    "lng": 31.3427,
    "description": "Temple World astronomy excursion; outside totality"
  },
  {
    "name": "Casablanca / الدار البيضاء",
    "country": "Morocco",
    "lat": 33.6,
    "lng": -7.633,
    "description": "Route hub / Radisson suggested-stay city; not an exact hotel or eclipse pin"
  },
  {
    "name": "Erfoud / أرفود",
    "country": "Morocco",
    "lat": 31.43611,
    "lng": -4.23278,
    "description": "Kasbah Chergui stay region, hotel substitution possible; not the eclipse site"
  },
  {
    "name": "Ouarzazate / ورزازات",
    "country": "Morocco",
    "lat": 30.917,
    "lng": -6.917,
    "description": "Karam stay city; Palace/Resort identity to confirm, not the eclipse site"
  },
{
    "name": "Gammarth / قمرت",
    "country": "Tunisia",
    "lat": 36.90972,
    "lng": 10.28667,
    "description": "Tunisia TWO base region; hotel unpublished, outside totality"
},
{
    "name": "Carthage / قرطاج",
    "country": "Tunisia",
    "lat": 36.8528,
    "lng": 10.3233,
    "description": "Tunisia TWO excursion region; not the eclipse site"
},
{
    "name": "Sidi Bou Said / سيدي بوسعيد",
    "country": "Tunisia",
    "lat": 36.87167,
    "lng": 10.34722,
    "description": "Tunisia TWO excursion village; not the eclipse site"
},
{
    "name": "Kairouan / القيروان",
    "country": "Tunisia",
    "lat": 35.67722,
    "lng": 10.10083,
    "description": "Tunisia TWO itinerary city, not an assigned hotel"
},
{
    "name": "Sfax / صفاقس",
    "country": "Tunisia",
    "lat": 34.74,
    "lng": 10.76,
    "description": "Tunisia TWO overnight region; eclipse excursion is to Chaffar"
},
{
    "name": "Chaffar / Astro Trails olive grove / الشفار",
    "country": "Tunisia",
    "lat": 34.542428,
    "lng": 10.562356,
    "description": "Operator-published private viewing coordinates; group access only, not public admission"
},
{
    "name": "El Djem / الجم",
    "country": "Tunisia",
    "lat": 35.29667,
    "lng": 10.71278,
    "description": "Tunisia TWO itinerary town; not its eclipse site"
},
{
    "name": "Monastir / المنستير",
    "country": "Tunisia",
    "lat": 35.76944,
    "lng": 10.81944,
    "description": "Tunisia TWO overnight region; hotel unpublished"
},
{
    "name": "Hammamet / الحمامات",
    "country": "Tunisia",
    "lat": 36.4,
    "lng": 10.617,
    "description": "Tunisia TWO itinerary town orientation; not an eclipse site"
},
{
    "name": "Rabat / الرباط",
    "country": "Morocco",
    "lat": 34.02111,
    "lng": -6.84139,
    "description": "Ediacara route city; hotel unpublished, not its eclipse site"
},
{
    "name": "Asilah / أصيلة",
    "country": "Morocco",
    "lat": 35.467,
    "lng": -6.033,
    "description": "Ediacara route city; not a promised observing site"
},
{
    "name": "Tetouan / تطوان",
    "country": "Morocco",
    "lat": 35.567,
    "lng": -5.367,
    "description": "Ediacara excursion city; eclipse is planned near Tangier"
},
{
    "name": "El Alamein / العلمين",
    "country": "Egypt",
    "lat": 30.833,
    "lng": 28.95,
    "description": "Astro Trails Siwa TWO route stop; not the eclipse site"
}
];
  const colors = { Spain:'#db7c19', Morocco:'#b63f66', Algeria:'#168268', Tunisia:'#774fc4', Egypt:'#2467bc', Transit:'#607080' };
  const selected = document.querySelector('meta[name="eclipse-map-scope"]')?.content === 'countries'
    ? locations.filter(location => location.countryMarker)
    : locations;
  StandardMap.render({
    locations: selected.map(location => ({
      ...location,
      color: colors[location.country], icon: location.icon || '📍', zoom: location.zoom || 9,
      type: `${location.country} · ${location.description} · <a href="https://www.openstreetmap.org/?mlat=${location.lat}&mlon=${location.lng}#map=10/${location.lat}/${location.lng}">Map reference</a>`
    })),
    osmMapId:'eclipse-map-osm', osmLegendId:'eclipse-legend-osm',
    topoMapId:'eclipse-map-topo', topoLegendId:'eclipse-legend-topo'
  });
})();
