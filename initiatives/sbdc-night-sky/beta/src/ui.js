// SBDC Night-Sky Simulator — UI layer. Developed by Ken Novak and David Sandalow, draft for review 2026-07-20
/**
 * sbdc ui — controls, interaction, and readouts over the tested model
 * and renderer. Reads embedded JSON blocks (#sbdc-data, #bsc-catalog).
 * All state lives in App.state; recomputes are staged:
 *   config change  -> regenerate constellation (debounced, busy flag)
 *   observer/time  -> re-evaluate satellites + stars (throttled)
 *   pan/zoom       -> redraw only (cached evaluation)
 */

/* global MODEL, RENDER, SETTINGS, FORMAT — injected by the build (same module scope) */

const App = {
  data: null, catalog: null,
  cons: null, ev: null, stars: null, starVis: null, summary: null,
  evCons: null,                            // the constellation App.ev was evaluated from
  renderer: null,
  playing: null, playTimer: null,          // null | "rt" | "ff"
  timeLock: false, timeAnchor: null,       // twilight-locked time (v3)
  shimmer: true,                           // along-track motion in fast-forward
  state: {
    latDeg: 40, doy: 172, solarTimeHours: 20.7,
    brightnessRefMag: 0.5, phaseLaw: "lambert", userLimitingMag: 6.0, propagationSec: 0,
    ambientBortle: 1, nakedEyeThreshold: "table",
    moon: "date", year: 2026, moonAgeDays: 14.8,
  },
  cfg: {
    totalSats: 300000, ssoFraction: 0.7, shellPreset: "spread",
    planeLayout: "spread", planeSpreadDeg: 11.25, m0Sigma: 1.3,
    trains: 1, seed: 12345,
    clustering: { enabled: false, satsPerCluster: 100, memberSigma: 0.35,
                  clusterDiameterKm: 1.0, diameterSigma: 0.35 },
  },
};

const $ = (id) => document.getElementById(id);

/* ------------------------- i18n (EN / FR) ------------------------- */
/* The assumptions table stays in English: sbdc-data.json is the single
   English source of truth for the auditable physics. */

const LANG = { cur: "en" };
const TR = {
  tagline: ["what a constellation of space-based data centers does to the sky — physics-based, every assumption inspectable",
            "l'effet d'une constellation de centres de données spatiaux sur le ciel — fondé sur la physique, chaque hypothèse inspectable"],
  assumBtn: ["Assumptions & data", "Hypothèses et données"],
  saveBtn: ["Save PNG", "Enregistrer PNG"],
  grpObserver: ["Observer", "Observateur"],
  grpConstellation: ["Constellation", "Constellation"],
  grpSky: ["Sky & display", "Ciel et affichage"],
  lat: ["Latitude", "Latitude"], date: ["Date", "Date"],
  time: ["Solar time", "Heure solaire"],
  hintSolar: ["local solar time: the Sun is highest at 12:00, and a clock can differ by an hour or more",
              "heure solaire locale : le Soleil culmine à 12:00, et une horloge peut différer d\u2019une heure ou plus"],
  jumpSunset: ["Sunset", "Coucher"], jumpD30: ["+30 min", "+30 min"],
  jumpD60: ["+60 min", "+60 min"], jumpMid: ["Midnight", "Minuit"],
  jumpDawn: ["Dawn −30", "Aube −30"], jumpDawn60: ["Dawn −60", "Aube −60"],
  timelock: ["Hold time relative to sunset/dawn as latitude changes",
             "Garder l\u2019heure relative au coucher/à l\u2019aube quand la latitude change"],
  playRt: ["▶ Real time", "▶ Temps réel"], pauseRt: ["❚❚ Real time", "❚❚ Temps réel"],
  playFf: ["▶▶ Fast forward", "▶▶ Avance rapide"], pauseFf: ["❚❚ Fast forward", "❚❚ Avance rapide"],
  shimmer: ["Satellites move in fast forward (shimmer)", "Satellites en mouvement en avance rapide (scintillement)"],
  sats: ["Satellites", "Satellites"],
  fams: ["Orbit families", "Familles d'orbites"],
  shells: ["Shell altitudes", "Altitudes des coquilles"],
  shLow: ["Low (550–650 km)", "Basses (550–650 km)"],
  shMid: ["Mid (750–1,150 km)", "Moyennes (750–1 150 km)"],
  shSpread: ["Spread (550–1,800 km)", "Étalées (550–1 800 km)"],
  shFiled: ["Filed SSO levels (565–1,002 km, 54 levels)", "Niveaux SSO déposés (565–1 002 km, 54 niveaux)"],
  shCustom: ["Custom…", "Personnalisé…"],
  planes: ["Orbital planes", "Plans orbitaux"],
  plSpread: ["Spread (72 per shell, satellites at random)", "Étalés (72 par coquille, satellites au hasard)"],
  plFiled: ["As filed (2 per shell level, evenly spaced)", "Comme déposé (2 par niveau, espacés régulièrement)"],
  planeSpread: ["Plane spread", "Étalement des plans"],
  hintPlaneSpread: ["how far the Sun-synchronous planes spread to each side of the dawn-dusk line · the filing allows ±30°",
                    "étalement des plans héliosynchrones de part et d\u2019autre de la ligne aube-crépuscule · le dossier permet ±30°"],
  scatter: ["Brightness scatter", "Dispersion de luminosité"],
  hintScatter: ["how much satellites differ from each other · 0 = identical",
                "écart de luminosité entre satellites · 0 = identiques"],
  phaseLaw: ["Phase law", "Loi de phase"],
  phLambert: ["Lambertian sphere", "Sphère lambertienne"],
  phMini: ["Measured Starlink Gen2 Mini (mitigated)", "Starlink Gen2 Mini mesuré (atténué)"],
  hintPhase: ["how brightness changes with the Sun–satellite–observer angle",
              "variation de la luminosité avec l\u2019angle Soleil–satellite–observateur"],
  customFmt: ["format: altitude:share, e.g. 550:0.5, 1200:0.5",
              "format : altitude:part, ex. 550:0.5, 1200:0.5"],
  customKept: ["not read as altitude:share pairs; the shells in use are unchanged",
               "non lu comme des paires altitude:part ; les coquilles utilisées sont inchangées"],
  shellsWord: ["shells", "coquilles"],
  bright: ["SBDC brightness", "Luminosité des SBDC"],
  bUnmit: ["unmitigated", "sans atténuation"],
  bStrong: ["strong mitigation", "atténuation forte"],
  hintBright: ["Population median at 1,000 km and 90° phase. Apparent brightness varies with range, angle and design; this is not a compliance test.",
               "Médiane à 1 000 km et 90° de phase. La luminosité apparente dépend de la distance, de l’angle et de la conception ; ce réglage ne vérifie pas la conformité."],
  trains: ["Recent launch trains", "Trains de lancement récents"],
  seed: ["Seed (reproducibility)", "Graine (reproductibilité)"],
  grpAdvanced: ["Advanced", "Avancé"],
  clusterOn: ["Cluster into data-center groups", "Regrouper en grappes de centres de données"],
  cpc: ["Satellites per cluster", "Satellites par grappe"],
  cdia: ["Cluster diameter", "Diamètre de grappe"],
  cvar: ["Cluster membership variation", "Variation d\u2019effectif des grappes"],
  cdvar: ["Cluster diameter variation", "Variation du diamètre des grappes"],
  clDerived: ["clusters", "grappes"],
  rVisObjects: ["naked-eye VISIBLE objects", "OBJETS VISIBLES à l\u2019œil nu"],
  rSatsIn: ["satellites within", "satellites inclus"],
  ttCluster: ["SBDC cluster (compact knot)", "Grappe de SBDC (nœud compact)"],
  ttMembers: ["satellites", "satellites"],
  ttExtent: ["across", "d\u2019étendue"],
  ttCombined: ["combined mag", "mag combinée"],
  reseed: ["Randomize", "Aléatoire"],
  view: ["View", "Vue"],
  viewHorizon: ["Horizon (drag to look around)", "Horizon (glisser pour regarder)"],
  viewPersp: ["Perspective (as a camera sees it)", "Perspective (comme la voit une caméra)"],
  viewFish: ["All-sky fisheye (zenith at center)", "Ciel entier (zénith au centre)"],
  aim: ["Aim at densest sky", "Viser le ciel le plus dense"],
  grpNight: ["Night & year", "Nuit et année"],
  hintNight: ["Estimates. Night: 5-minute steps, about 100k satellites or fewer. Year: 15-minute steps, about 30k or fewer, 24 equally weighted nights. Counts and flux are scaled; rare clusters can change the result. Model calendar skips Feb 29.",
              "Estimations. Nuit : pas de 5 min, environ 100 000 satellites ou moins. Année : pas de 15 min, environ 30 000 ou moins, 24 nuits de même poids. Comptages et flux extrapolés ; les grappes rares influent sur le résultat. Le calendrier saute le 29 février."],
  cancel: ["Cancel", "Annuler"], cancelled: ["Calculation cancelled.", "Calcul annulé."],
  analysisError: ["Calculation unavailable. Try again in a browser that supports background workers.", "Calcul indisponible. Réessayez dans un navigateur prenant en charge les calculs en arrière-plan."],
  chartTime: ["Explore chart time", "Explorer l’heure du graphique"], details: ["Sky measurements", "Mesures du ciel"],
  objects: ["visible objects", "objets visibles"], skyTotal: ["across the sky", "dans tout le ciel"],
  lightNote: ["Satellite light is summed over the visible hemisphere. It is neither diffuse skyglow nor illuminance on the ground.", "La lumière des satellites est intégrée sur l’hémisphère visible. Elle ne mesure ni le halo diffus ni l’éclairement au sol."],
  nightRun: ["Compute this night", "Calculer cette nuit"], yearRun: ["Compute the year", "Calculer l\u2019année"],
  nightCol: ["this night", "cette nuit"], yearCol: ["a year", "une année"],
  nightRows: {
    night: ["night (Sun below the horizon)", "nuit (Soleil sous l\u2019horizon)"],
    atLeast100: ["at least 100 visible SBDC objects", "au moins 100 objets SBDC visibles"],
    outnumberStars: ["visible SBDC objects outnumber visible stars", "objets SBDC visibles plus nombreux que les étoiles visibles"],
    exceedsSky: ["SBDC light exceeds the sky\u2019s own light", "la lumière des SBDC dépasse celle du ciel"],
  },
  nightStale: ["settings have changed since this was computed", "les réglages ont changé depuis ce calcul"],
  nightDone: ["computed for", "calculé pour"],
  nightYearOf: ["dates", "dates"],
  nightLegend: ["Gold: visible objects (an unresolved group counts once). Blue: visible stars. Bars follow the table order. Click or use the time slider.",
                "Or : objets visibles (une grappe non résolue compte une fois). Bleu : étoiles visibles. Barres dans l’ordre du tableau. Cliquer ou utiliser le curseur horaire."],
  nightHours: ["h", "h"],
  eyelim: ["Eye limit", "Limite de l\u2019œil"],
  ambient: ["Ambient light", "Lumière ambiante"],
  hintAmbient: ["artificial skyglow by Bortle class · it brightens the sky, which hides faint satellites and stars",
                "halo artificiel par classe de Bortle · il éclaircit le ciel, ce qui cache les satellites et étoiles faibles"],
  bortle: [
    ["no artificial light", "dark site", "rural", "rural to suburban", "suburban",
     "bright suburban", "suburban to urban", "city", "inner city"],
    ["aucune lumière artificielle", "site sombre", "rural", "rural à périurbain", "périurbain",
     "périurbain lumineux", "périurbain à urbain", "ville", "centre-ville"],
  ],
  eyeModel: ["Naked-eye threshold", "Seuil à l\u2019œil nu"],
  emTable: ["Table (stars as they appear in twilight)", "Table (étoiles telles qu\u2019elles apparaissent au crépuscule)"],
  emSchaefer: ["Schaefer formula (stricter under a bright sky)", "Formule de Schaefer (plus stricte sous un ciel clair)"],
  hintEyeModel: ["how the sky\u2019s brightness sets the faintest magnitude seen",
                 "comment la luminosité du ciel fixe la magnitude la plus faible visible"],
  rSky: ["zenith sky", "ciel au zénith"], rLimit: ["naked-eye limit", "limite à l\u2019œil nu"],
  moon: ["Moon", "Lune"],
  moOff: ["Off (no Moon)", "Sans Lune"], moDate: ["As on this date", "Comme à cette date"],
  moPhase: ["Set the phase", "Choisir la phase"],
  year: ["Year", "Année"],
  hintYear: ["Approximate Moon position. The model uses solar time as universal time; it does not use your longitude.",
             "Position approximative de la Lune. Le modèle assimile l’heure solaire au temps universel et ne tient pas compte de votre longitude."],
  moonAge: ["Days since new Moon", "Jours depuis la nouvelle Lune"],
  hintMoon: ["moonlight brightens the sky, which hides faint satellites and stars",
             "le clair de Lune éclaircit le ciel, ce qui cache les satellites et étoiles faibles"],
  phases: [
    ["new", "waxing crescent", "first quarter", "waxing gibbous", "full", "waning gibbous", "last quarter", "waning crescent"],
    ["nouvelle", "premier croissant", "premier quartier", "gibbeuse croissante", "pleine", "gibbeuse décroissante", "dernier quartier", "dernier croissant"],
  ],
  mLit: ["lit", "éclairée"], mUp: ["up", "de hauteur"], mDown: ["below the horizon", "sous l\u2019horizon"],
  lSbdc: ["Summed SBDC light over the whole sky", "Lumière des SBDC intégrée sur tout le ciel"], lTotal: ["mag in total", "mag au total"],
  lNone: ["none: no sunlit SBDC is above the horizon", "aucune : aucun SBDC éclairé au-dessus de l\u2019horizon"],
  // each comparison in two forms: after a multiple ("10× a full Moon") and
  // after a fraction ("1/22 of a full Moon")
  lFullMoon: ["a full Moon", "une pleine Lune"],
  lFullMoonOf: ["of a full Moon", "d\u2019une pleine Lune"],
  lNight: ["a moonless natural night sky", "un ciel nocturne naturel sans Lune"],
  lNightOf: ["of a moonless natural night sky", "d\u2019un ciel nocturne naturel sans Lune"],
  lThisMoon: ["this Moon\u2019s light", "la lumière de cette Lune"],
  lThisMoonOf: ["of this Moon\u2019s light", "de la lumière de cette Lune"],
  ttMoon: ["Moon", "Lune"],
  showStars: ["Show stars (Yale Bright Star Catalog)", "Afficher les étoiles (catalogue Yale)"],
  tint: ["Tint by orbit family (analysis aid)", "Colorer par famille d'orbite (aide à l'analyse)"],
  longexp: ["Long-exposure camera (30 s) — the astronomy view", "Pose longue (30 s) — la vue astronomique"],
  hintFcc: ["FCC filing envelope: up to 1,000,000", "enveloppe du dossier FCC : jusqu'à 1 000 000"],
  markPole: ["Mark celestial pole (sky\u2019s rotation center)", "Marquer le pôle céleste (centre de rotation du ciel)"],
  poleN: ["north celestial pole", "pôle céleste nord"],
  poleS: ["south celestial pole", "pôle céleste sud"],
  hintStarlim: ["the faintest magnitude this observer sees under a dark sky · twilight and ambient light lower it further",
                "la magnitude la plus faible vue par cet observateur sous un ciel sombre · le crépuscule et la lumière ambiante l\u2019abaissent"],
  hintDrag: ["Drag to pan; scroll to zoom. With the sky focused: arrows pan, +/− zoom, Space plays or pauses.",
             "Glisser pour déplacer la vue ; molette pour zoomer. Avec le focus sur le ciel : flèches pour déplacer, +/− pour zoomer, espace pour lire ou suspendre."],
  hintLongexp: ["30 s trails for sunlit members starting above the horizon at magnitude 9 or brighter. Very faint trails are omitted; length depends on motion and viewing geometry.",
                "Traînées de 30 s pour les satellites éclairés initialement au-dessus de l’horizon, de magnitude 9 ou plus brillants. Les traînées très faibles sont omises ; la longueur dépend du mouvement et de la géométrie."],
  busy: ["computing…", "calcul…"],
  facing: ["facing", "cap"],
  rSun: ["SUN", "SOLEIL"], rAbove: ["SBDCs above horizon", "SBDC au-dessus de l'horizon"],
  rSunlit: ["sunlit", "éclairés"], rVisible: ["naked-eye VISIBLE", "VISIBLES à l'œil nu"],
  rStars: ["visible stars", "étoiles visibles"], rBrightest: ["brightest mag", "mag la plus brillante"],
  rTime: ["solar time", "heure solaire"], rSeed: ["seed", "graine"],
  rInView: ["in view", "dans le champ"],
  rAfter: ["min after", "min après le"], rBefore: ["min before", "min avant le"],
  rAt: ["at", "au"],
  rDef: ["visible = sunlit + above horizon + brighter than the naked-eye limit of the sky where it is",
         "visibles = éclairés + au-dessus de l'horizon + plus brillants que la limite à l'œil nu du ciel à cet endroit"],
  rCam: ["camera mode: streaks = one 30 s exposure, stars to catalog limit",
         "mode caméra : traînées = une pose de 30 s, étoiles jusqu'à la limite du catalogue"],
  sunsetLbl: ["sunset", "coucher"], sunriseLbl: ["sunrise", "lever"],
  polarDay: ["polar day — no sunset", "jour polaire — pas de coucher"],
  polarNight: ["polar night — no sunrise", "nuit polaire — pas de lever"],
  aVenus: ["Venus-class", "classe Vénus"],
  aSirius: ["brighter than Sirius", "plus brillant que Sirius"],
  aJupiter: ["like Jupiter", "comme Jupiter"],
  aBright: ["like a bright star", "comme une étoile brillante"],
  aStar: ["star-like", "comme une étoile"],
  famSso: ["Sun-synchronous", "héliosynchrone"],
  fam30: ["30° shell", "coquille 30°"],
  famTrain: ["launch train", "train de lancement"],
  ttRange: ["range", "distance"], ttShell: ["shell", "coquille"],
  ttSunlit: ["sunlit", "éclairé"], ttShadow: ["in Earth's shadow", "dans l'ombre de la Terre"],
  ttStar: ["star", "étoile"],
  // settings panel (beta). Messages about the contents of a settings file stay
  // in English, like the file itself, and so do the presets' names and
  // descriptions.
  grpSettings: ["Presets & settings", "Préréglages et réglages"],
  presetNoneName: ["No preset", "Aucun préréglage"],
  presetNoneDesc: ["Browse the presets for prepared views, each with a short description of what it shows.",
                   "Parcourez les préréglages pour des vues préparées, chacune avec une courte description de ce qu\u2019elle montre."],
  presetMore: ["more", "plus"], presetLess: ["less", "moins"],
  presetChanged: ["Settings changed since this preset was loaded:", "Réglages modifiés depuis le chargement de ce préréglage :"],
  presetBrowse: ["Browse presets", "Parcourir les préréglages"],
  presetPrev: ["Previous preset", "Préréglage précédent"], presetNext: ["Next preset", "Préréglage suivant"],
  presetsTitle: ["Presets", "Préréglages"],
  presetsLede: ["Each preset sets every control and chooses which controls each group shows. Choose one to load it; the list closes and the sky redraws.",
                "Chaque préréglage fixe toutes les commandes et choisit celles que chaque groupe affiche. Choisissez-en un pour le charger ; la liste se ferme et le ciel est redessiné."],
  presetsSearch: ["Filter by name or description", "Filtrer par nom ou description"],
  presetsAll: ["All", "Tous"],
  presetsOther: ["Other", "Autres"],
  presetsCount: ["presets", "préréglages"], presetsOne: ["preset", "préréglage"],
  presetsOf: ["of", "sur"], presetsMatch: ["match", "correspondent"],
  presetsNone: ["No preset matches. Clear the filter to see them all.", "Aucun préréglage ne correspond. Effacez le filtre pour les voir tous."],
  presetsCurrent: ["loaded", "chargé"],
  close: ["Close", "Fermer"],
  detailsWord: ["Details", "Détails"],
  detailsHidden: ["Under Details:", "Sous Détails :"],
  // the short name of each control, listed under a group's Details; the keys
  // are the control names of SETTINGS_PANEL
  controlNames: {
    latitude: ["Latitude", "Latitude"], date: ["Date", "Date"], time: ["Solar time", "Heure solaire"],
    time_jumps: ["Time jumps", "Raccourcis horaires"],
    hold_time_to_twilight: ["Hold time to twilight", "Heure liée au crépuscule"],
    playback: ["Playback", "Lecture"],
    satellites: ["Satellites", "Satellites"], sso_percent: ["Orbit families", "Familles d\u2019orbites"],
    shells: ["Shell altitudes", "Altitudes des coquilles"], plane_layout: ["Orbital planes", "Plans orbitaux"],
    plane_spread_deg: ["Plane spread", "Étalement des plans"], brightness_mag: ["SBDC brightness", "Luminosité des SBDC"],
    brightness_scatter_mag: ["Brightness scatter", "Dispersion de luminosité"], phase_law: ["Phase law", "Loi de phase"],
    launch_trains: ["Launch trains", "Trains de lancement"], clustering: ["Clusters", "Grappes"],
    view: ["View", "Vue"], sky_limit_mag: ["Eye limit", "Limite de l\u2019œil"],
    ambient_light: ["Ambient light", "Lumière ambiante"], moon: ["Moon", "Lune"],
    show_stars: ["Stars", "Étoiles"], long_exposure: ["Long exposure", "Pose longue"],
    compute: ["Compute", "Calcul"], hours: ["Table of hours", "Tableau des heures"], chart: ["Chart", "Graphique"],
    seed: ["Seed", "Graine"], naked_eye_threshold: ["Naked-eye threshold", "Seuil à l\u2019œil nu"],
    tint_by_orbit_family: ["Orbit-family tint", "Couleur par famille"],
    mark_celestial_pole: ["Celestial pole", "Pôle céleste"],
    satellites_move_in_fast_forward: ["Shimmer", "Scintillement"],
    cluster_membership_variation: ["Cluster membership variation", "Variation d\u2019effectif des grappes"],
    cluster_diameter_variation: ["Cluster diameter variation", "Variation du diamètre des grappes"],
    // the Presets & settings group
    link: ["Copy link", "Copier le lien"], export: ["Export settings", "Exporter les réglages"],
    import: ["Import settings", "Importer des réglages"],
  },
  exportBtn: ["Export settings", "Exporter les réglages"],
  importBtn: ["Import settings…", "Importer des réglages…"],
  linkBtn: ["Copy link", "Copier le lien"],
  hintSettings: ["Export saves every setting as a text file that can be edited and imported again. Copy link puts the settings in the page address",
                 "L\u2019export enregistre tous les réglages dans un fichier texte, modifiable puis réimportable. Copier le lien place les réglages dans l\u2019adresse de la page"],
  stLinkCopied: ["Link copied. The page address now holds these settings.",
                 "Lien copié. L\u2019adresse de la page contient maintenant ces réglages."],
  stLinkAddress: ["The page address now holds these settings. Copy it from the address bar.",
                  "L\u2019adresse de la page contient maintenant ces réglages. Copiez-la depuis la barre d\u2019adresse."],
  stLinkLoaded: ["Loaded from the link", "Chargé depuis le lien"],
  stLinkBad: ["The link's settings were not loaded:", "Les réglages du lien n\u2019ont pas été chargés :"],
  stSaved: ["Saved", "Enregistré :"],
  stLoaded: ["Loaded", "Chargé :"],
  stNotLoaded: ["Not loaded:", "Non chargé :"],
  stUnreadable: ["the file could not be read as text", "le fichier n\u2019a pas pu être lu comme du texte"],
  stAdjusted: ["Set to the nearest value the controls allow:", "Ajusté à la valeur la plus proche permise par les commandes :"],
  // cloud presets (beta): presets read from a shared folder while the page
  // starts. {label} is the source's name from cloud-presets.json.
  metaBy: ["by", "par"], metaSource: ["source:", "source :"], metaFrom: ["from", "depuis"],
  cloudBadge: ["cloud", "en ligne"],
  cloudTitle: ["Cloud presets", "Préréglages en ligne"],
  cloudLoading: ["Loading cloud presets from {label}… The built-in presets above can be used meanwhile.",
                 "Chargement des préréglages en ligne depuis {label}… Les préréglages intégrés ci-dessus restent utilisables."],
  cloudLoadedOne: ["1 cloud preset from {label}, listed above with the mark “cloud”.",
                   "1 préréglage en ligne depuis {label}, listé ci-dessus avec la mention « en ligne »."],
  cloudLoaded: ["{n} cloud presets from {label}, listed above with the mark “cloud”.",
                "{n} préréglages en ligne depuis {label}, listés ci-dessus avec la mention « en ligne »."],
  cloudEmpty: ["{label} has no preset files. The folder may be empty, or not shared with “Anyone with the link”.",
               "{label} ne contient aucun fichier de préréglage. Le dossier est peut-être vide, ou non partagé avec « Tous les utilisateurs disposant du lien »."],
  cloudNoneRead: ["No cloud preset from {label} could be loaded.", "Aucun préréglage en ligne de {label} n’a pu être chargé."],
  cloudUnavailable: ["Cloud presets from {label} are unavailable: {reason}. The built-in presets are all here.",
                     "Les préréglages en ligne de {label} ne sont pas disponibles : {reason}. Tous les préréglages intégrés sont là."],
  cloudSkipped: ["Files not loaded", "Fichiers non chargés"],
  cloudWarned: ["Loaded, with notes", "Chargés, avec des remarques"],
  cloudWhy: {
    unreachable: ["the page could not reach it; it may be offline, or the network may not allow it",
                  "la page n’a pas pu l’atteindre ; elle est peut-être hors ligne, ou le réseau ne le permet pas"],
    timeout: ["it did not answer within {s} seconds", "il n’a pas répondu en {s} secondes"],
    refused: ["it refused the request", "il a refusé la demande"],
    unreadable: ["its answer was not a list of presets", "sa réponse n’était pas une liste de préréglages"],
  },
};
const T = (k) => TR[k][LANG.cur === "fr" ? 1 : 0];
const MONTHS = {
  en: ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"],
  fr: ["janv","févr","mars","avr","mai","juin","juil","août","sept","oct","nov","déc"],
};

function applyLang(lang) {
  LANG.cur = lang;
  $("lang-toggle").textContent = lang === "en" ? "FR" : "EN";
  document.documentElement.lang = lang;
  const txt = (sel, k) => { const el = document.querySelector(sel); if (el) el.textContent = T(k); };
  const lbl = (sel, k) => {
    const el = document.querySelector(sel);
    if (el && el.firstChild && el.firstChild.nodeType === 3) el.firstChild.nodeValue = T(k) + " ";
  };
  txt("header .sub", "tagline");
  txt("#open-assumptions", "assumBtn"); txt("#snapshot", "saveBtn");
  txt("#assump-title", "assumBtn"); txt("#close-assumptions", "close");
  txt("#headline-aim", "aim"); txt("#detail-label", "details"); txt("#light-note", "lightNote");
  txt("#analysis-stop", "cancel"); txt("#night-picker", "chartTime");
  $("night-chart").setAttribute("aria-label", T("nightLegend"));
  for (const [id, k] of [["settings-title", "grpSettings"], ["observer-title", "grpObserver"],
    ["constellation-title", "grpConstellation"], ["display-title", "grpSky"], ["night-title", "grpNight"],
    ["advanced-title", "grpAdvanced"]]) txt("#" + id, k);
  document.querySelectorAll("details.more .more-word").forEach((el) => { el.textContent = T("detailsWord"); });
  updatePanelLists();
  lbl('label[for="lat"]', "lat"); lbl('label[for="date"]', "date");
  lbl('label[for="time"]', "time"); lbl('label[for="nsats"]', "sats");
  lbl('label[for="sso"]', "fams"); lbl('label[for="brightness"]', "bright");
  lbl('label[for="trains"]', "trains"); lbl('label[for="starlim"]', "eyelim");
  lbl('label[for="planespread"]', "planeSpread"); lbl('label[for="scatter"]', "scatter");
  txt('label[for="planes"]', "planes"); txt('label[for="phaselaw"]', "phaseLaw");
  txt('#planes option[value="spread"]', "plSpread"); txt('#planes option[value="filed"]', "plFiled");
  txt('#phaselaw option[value="lambert"]', "phLambert"); txt('#phaselaw option[value="mini"]', "phMini");
  txt("#hint-planespread", "hintPlaneSpread"); txt("#hint-scatter", "hintScatter"); txt("#hint-phase", "hintPhase");
  txt('#shells option[value="filed-sso"]', "shFiled");
  lbl('label[for="cpc"]', "cpc"); lbl('label[for="cdia"]', "cdia");
  lbl('label[for="cvar"]', "cvar"); lbl('label[for="cdvar"]', "cdvar");
  txt('label[for="clusteron"]', "clusterOn"); txt('label[for="timelock"]', "timelock");
  txt('label[for="shimmer"]', "shimmer"); txt("#jump-dawn60", "jumpDawn60");
  txt("#hint-bright", "hintBright"); txt("#hint-solar", "hintSolar");
  $("play-rt").textContent = App.playing === "rt" ? T("pauseRt") : T("playRt");
  $("play-ff").textContent = App.playing === "ff" ? T("pauseFf") : T("playFf");
  if ($("bright-label") && App.state) $("bright-label").textContent = brightLabel(App.state.brightnessRefMag);
  txt('label[for="shells"]', "shells"); txt('label[for="seed"]', "seed");
  txt('label[for="view"], label[for="viewmode"]', "view");
  txt("#jump-sunset", "jumpSunset"); txt("#jump-dusk30", "jumpD30");
  txt("#jump-dusk60", "jumpD60"); txt("#jump-midnight", "jumpMid");
  txt("#jump-dawn30", "jumpDawn"); txt("#reseed", "reseed");
  txt('#shells option[value="low"]', "shLow"); txt('#shells option[value="mid"]', "shMid");
  txt('#shells option[value="spread"]', "shSpread"); txt('#shells option[value="custom"]', "shCustom");
  txt('#viewmode option[value="horizon"]', "viewHorizon");
  txt('#viewmode option[value="fisheye"]', "viewFish");
  txt('#viewmode option[value="perspective"]', "viewPersp"); txt("#aim", "aim");
  txt("#hint-night", "hintNight"); txt("#night-run", "nightRun"); txt("#year-run", "yearRun");
  txt("#night-col", "nightCol"); txt("#year-col", "yearCol"); txt("#night-legend", "nightLegend");
  for (const key of Object.keys(TR.nightRows)) {
    const cell = $("night-row-" + key);
    if (cell) cell.textContent = TR.nightRows[key][LANG.cur === "fr" ? 1 : 0];
  }
  if (typeof Night !== "undefined") Night.render();
  txt('label[for="show-stars"]', "showStars"); txt('label[for="tint"]', "tint");
  txt('label[for="longexp"]', "longexp"); txt('label[for="markpole"]', "markPole");
  if (App.renderer) {
    App.renderer.poleLabels = [T("poleN"), T("poleS")];
    redraw();
  }
  txt("#hint-fcc", "hintFcc");
  txt("#hint-starlim", "hintStarlim"); txt("#hint-drag", "hintDrag");
  lbl('label[for="ambient"]', "ambient"); txt("#hint-ambient", "hintAmbient");
  txt('label[for="eyemodel"]', "eyeModel"); txt("#hint-eyemodel", "hintEyeModel");
  txt('#eyemodel option[value="table"]', "emTable"); txt('#eyemodel option[value="schaefer"]', "emSchaefer");
  if ($("ambient-label") && App.state) $("ambient-label").textContent = bortleLabel(App.state.ambientBortle);
  lbl('label[for="moon"]', "moon"); lbl('label[for="moonage"]', "moonAge"); txt('label[for="year"]', "year");
  txt('#moon option[value="off"]', "moOff"); txt('#moon option[value="date"]', "moDate");
  txt('#moon option[value="phase"]', "moPhase"); txt("#hint-year", "hintYear"); txt("#hint-moon", "hintMoon");
  if ($("moonage-label") && App.state) $("moonage-label").textContent = moonAgeLabel(App.state.moonAgeDays);
  txt("#hint-longexp", "hintLongexp"); txt("#busy", "busy");
  for (const [id, k] of [["preset-prev", "presetPrev"], ["preset-next", "presetNext"]]) {
    $(id).setAttribute("aria-label", T(k)); $(id).title = T(k);
  }
  txt("#presets-title", "presetsTitle"); txt("#presets-lede", "presetsLede"); txt("#close-presets", "close");
  $("preset-search").placeholder = T("presetsSearch");
  $("preset-search").setAttribute("aria-label", T("presetsSearch"));
  renderPresetList(); showPresetCard();
  txt("#settings-export", "exportBtn"); txt("#settings-import", "importBtn");
  txt("#settings-link", "linkBtn");
  txt("#hint-settings", "hintSettings");
  if (App.summary) { updateReadout(); updateDateLabels(); }
}
const fmtTime = (h) => FORMAT.formatClock(h);
const MONTH_DAYS = [31,28,31,30,31,30,31,31,30,31,30,31];
function fmtDoy(doy) {
  const names = MONTHS[LANG.cur] || MONTHS.en;
  let d = doy;
  for (let i = 0; i < 12; i++) { if (d <= MONTH_DAYS[i]) return `${names[i]} ${d}`; d -= MONTH_DAYS[i]; }
  return `${names[11]} 31`;
}

/* ------------------------- recompute pipeline ------------------------- */

let rebuildTimer = null;
function rebuildConstellation() {
  if (Settings.applying) return;   // applySettings rebuilds once, when it is done
  setBusy(true);
  $("night-run").disabled = $("year-run").disabled = true;
  clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(() => {
    rebuildTimer = null;
    const d = App.data;
    const cfg = MODEL.defaultConfig(d, {
      totalSats: App.cfg.totalSats,
      ssoFraction: App.cfg.ssoFraction,
      shells: App.cfg.shellPreset === "custom" && App.cfg.customShells
        ? App.cfg.customShells
        : d.scenario.shellPresets.value[App.cfg.shellPreset === "custom" ? "spread" : App.cfg.shellPreset],
      planeLayout: App.cfg.planeLayout,
      ltanSpreadMinutes: App.cfg.planeSpreadDeg * 4,   // 1 degree of node is 4 minutes of LTAN
      m0Sigma: App.cfg.m0Sigma,
      trains: App.cfg.trains,
      clustering: { ...App.cfg.clustering },
      seed: App.cfg.seed,
    });
    App.state.propagationSec = 0;   // fresh constellation, fresh clock
    App.cons = MODEL.generateConstellation(cfg, d);
    $("night-run").disabled = $("year-run").disabled = false;
    reevaluate();
  }, 10);
}

let evalPending = false;
function reevaluate() {
  // nothing to evaluate until the first constellation exists; building it
  // ends with a call here
  if (evalPending || !App.cons) return;
  evalPending = true;
  requestAnimationFrame(() => {
    evalPending = false;
    const { data, catalog, cons, state } = App;
    App.ev = MODEL.evaluate(cons, state, data);
    // The picture and the tooltips read the evaluation together with the
    // constellation it came from. App.cons is replaced a frame before its
    // first evaluation exists, so anything drawn in between has to use this.
    App.evCons = cons;
    const st = MODEL.starAltAz(catalog, state.latDeg, state.doy, state.solarTimeHours, data);
    App.stars = st;
    const starResult = MODEL.starVisibility(
      catalog, st, state.latDeg, App.ev.sunDir, App.ev.sunAltDeg,
      state.userLimitingMag, data, App.ev.sky);
    App.starVis = starResult.vis;
    // camera mode: a 30 s exposure records the whole catalog, and each
    // satellite needs its end-of-exposure sky position
    if (App.renderer.longExposure) {
      App.streaks = MODEL.streakEndpoints(cons, state, data,
        data.photometry.cameraMode.value.exposureSec);
      const all = new Uint8Array(catalog.count);
      for (let i = 0; i < catalog.count; i++) all[i] = st.altDeg[i] > 0 ? 1 : 0;
      App.starVisCam = all;
    } else {
      App.streaks = null;
    }
    App.summary = MODEL.summarize(cons, state, data, catalog, App.ev, starResult.count);
    redraw();                       // also writes the readout
    updateDateLabels();
    Night.render();                 // its results may be out of date now, and its time cursor has moved
    setBusy(false);
  });
}

function redraw() {
  updateCompass();
  if (!App.ev) return;
  const cam = App.renderer.longExposure;
  App.renderer.draw(App.state, App.ev, App.evCons, App.stars,
    cam ? App.starVisCam : App.starVis, cam ? App.streaks : null);
  // what is inside the picture changes with every pan and zoom
  App.inView = App.renderer.countInView(App.ev, App.stars, App.starVis);
  if (App.summary) updateReadout();
}

/** The direction the horizon view faces, in the current language. */
function updateCompass() {
  if (!App.renderer) return;
  $("compass").textContent = `${T("facing")} ${Math.round(App.renderer.view.centerAz)}°`;
}

/* ------------------------- readouts ------------------------- */


function brightLabel(m) {
  const s = (m >= 0 ? "+" : "\u2212") + Math.abs(m).toFixed(1);
  if (Math.abs(m - 0.5) < 0.26) return `${s} \u2014 ${T("bUnmit")}`;
  if (Math.abs(m - 5.5) < 0.26) return `${s} \u2014 ${T("bStrong")}`;
  return `${s} mag`;
}

/** "Bortle 5 — suburban" in the current language. */
function bortleLabel(n) {
  return `Bortle ${n} \u2014 ${TR.bortle[LANG.cur === "fr" ? 1 : 0][n - 1]}`;
}

/** The name of the phase a Moon of this age is nearest to. */
function phaseName(ageDays) {
  const eighth = Math.round(ageDays / MODEL.SYNODIC_MONTH_DAYS * 8) % 8;
  return TR.phases[LANG.cur === "fr" ? 1 : 0][eighth];
}
const moonAgeLabel = (ageDays) => `${ageDays.toFixed(1)} \u2014 ${phaseName(ageDays)}`;

/** "98% lit, 25° up" or "43% lit, below the horizon" for the Moon of a summary. */
function moonText(moon) {
  const lit = `${Math.round(moon.illuminated * 100)}% ${T("mLit")}`;
  return moon.altDeg > 0 ? `${lit}, ${Math.round(moon.altDeg)}° ${T("mUp")}` : `${lit}, ${T("mDown")}`;
}

/** The light line of the readout: the satellites' summed light against a
 *  full Moon, a natural night sky, and the Moon as set. */
function lightLine(light) {
  if (light.sbdcMag == null) return `${T("lSbdc")}: ${T("lNone")}`;
  const mag = (light.sbdcMag < 0 ? "\u2212" : "+") + Math.abs(light.sbdcMag).toFixed(1);
  // "10× a full Moon" or "1/22 of a full Moon"
  const against = (ratio, key) => {
    const text = FORMAT.formatRatio(ratio);
    return `${text} ${T(text.startsWith("1/") ? key + "Of" : key)}`;
  };
  const parts = [
    `${T("lSbdc")} ${mag} ${T("lTotal")}`,
    against(light.toFullMoon, "lFullMoon"),
    against(light.toNaturalNight, "lNight"),
  ];
  if (light.moon) {
    parts.push(`${T("moon")} ${moonText(light.moon)}` +
      (light.toMoon != null ? `: ${against(light.toMoon, "lThisMoon")}` : ""));
  }
  return parts.join("  ·  ");
}

function brightAnchor(m) {
  if (m == null) return "";
  if (m < -3.3) return T("aVenus");
  if (m < -1.2) return T("aSirius");
  if (m < 0.3) return T("aJupiter");
  if (m < 1.6) return T("aBright");
  return T("aStar");
}

/** "82 min after sunset", "80 min before sunrise", "at sunset", or "" on a
 *  day when the Sun neither sets nor rises. */
function twilightOffsetText() {
  const r = twilightRefs();
  const off = FORMAT.formatTwilightOffset(App.state.solarTimeHours, r.sunset, r.dawn);
  if (!off) return "";
  const event = T(off.ref === "sunset" ? "sunsetLbl" : "sunriseLbl");
  if (off.minutes === 0) return `${T("rAt")} ${event}`;
  return `${Math.abs(off.minutes)} ${T(off.minutes > 0 ? "rAfter" : "rBefore")} ${event}`;
}

function updateReadout() {
  const s = App.summary;
  // The totals are for the whole sky. The horizon view shows part of it, so
  // the count inside the picture is given beside each total.
  const framed = App.inView && App.renderer.view.mode !== "fisheye";
  const format = count => count.toLocaleString(LANG.cur);
  $("headline").textContent = `${T("objects")} · ${format(framed ? App.inView.sats : s.visibleObjects)} ${T("rInView")} / ${format(s.visibleObjects)} ${T("skyTotal")} · ${T("rStars")} ${format(framed ? App.inView.stars : s.visibleStars)} / ${format(s.visibleStars)}`;
  $("headline-aim").disabled = !framed || !s.visibleObjects;
  const inView = (n) => (framed ? ` (${n.toLocaleString()} ${T("rInView")})` : "");
  const line =
    `${T("rSun")} ${s.sunAltDeg > 0 ? "+" : ""}${s.sunAltDeg.toFixed(1)}°  ·  ` +
    `${T("rAbove")} ${s.aboveHorizon.toLocaleString()}  ·  ${T("rSunlit")} ${s.sunlitAbove.toLocaleString()}  ·  ` +
    (App.cfg.clustering && App.cfg.clustering.enabled
      ? `${T("rVisObjects")} ${s.visibleObjects.toLocaleString()} (${s.visible.toLocaleString()} ${T("rSatsIn")})`
      : `${T("rVisible")} ${s.visible.toLocaleString()}`) +
    (framed ? inView(App.inView.sats) : "") +
    `  ·  ${T("rStars")} ${s.visibleStars.toLocaleString()}` + (framed ? inView(App.inView.stars) : "") +
    (s.brightestObjectMag != null
      ? `  ·  ${T("rBrightest")} ${s.brightestObjectMag.toFixed(1)} (${brightAnchor(s.brightestObjectMag)})` : "");
  $("readout").textContent = line;
  $("readout-light").textContent = lightLine(s.light);
  $("moon-label").textContent = s.light.moon ? moonText(s.light.moon) : "";
  const rel = twilightOffsetText();
  const bortle = App.state.ambientBortle > 1 ? ` (Bortle ${App.state.ambientBortle})` : "";
  $("readout-sub").textContent =
    `lat ${App.state.latDeg}°  ·  ${fmtDoy(App.state.doy)}  ·  ${fmtTime(App.state.solarTimeHours)} ${T("rTime")}` +
    (rel ? ` (${rel})` : "") +
    `  ·  ${T("rSky")} ${s.zenithSkyMu.toFixed(1)} mag/arcsec²${bortle}, ${T("rLimit")} ${s.zenithLimitMag.toFixed(1)}` +
    `  ·  ${T("rSeed")} ${App.cfg.seed}  ·  ` +
    (App.renderer && App.renderer.longExposure ? T("rCam") : T("rDef"));
}

function updateDateLabels() {
  const tw = MODEL.twilightTimes(App.state.latDeg, App.state.doy, App.data);
  let txt;
  if (tw.sunset.alwaysAbove) txt = T("polarDay");
  else if (tw.sunset.alwaysBelow) txt = T("polarNight");
  else txt = `${T("sunsetLbl")} ${fmtTime(tw.sunset.sets[0])} · ${T("sunriseLbl")} ${fmtTime(tw.sunset.rises[0])}`;
  $("sun-events").textContent = txt;
  $("date-label").textContent = fmtDoy(App.state.doy);
  $("time-label").textContent = fmtTime(App.state.solarTimeHours);
  $("lat-label").textContent = `${Math.abs(App.state.latDeg)}°${App.state.latDeg >= 0 ? "N" : "S"}`;
}

function setBusy(b) { $("busy").style.visibility = b ? "visible" : "hidden"; }

/* ------------------------- quick time jumps ------------------------- */

function jumpTo(kind) {
  const tw = MODEL.twilightTimes(App.state.latDeg, App.state.doy, App.data);
  const set = tw.sunset.sets[0], rise = tw.sunset.rises[0];
  let t = App.state.solarTimeHours;
  if (kind === "sunset" && set != null) t = set;
  else if (kind === "dusk30" && set != null) t = set + 0.5;
  else if (kind === "dusk60" && set != null) t = set + 1.0;
  else if (kind === "midnight") t = 0;
  else if (kind === "dawn30" && rise != null) t = rise - 0.5;
  else if (kind === "dawn60" && rise != null) t = rise - 1.0;
  App.state.solarTimeHours = ((t % 24) + 24) % 24;
  $("time").value = Math.round(App.state.solarTimeHours * 60);
  reevaluate();
}

/* ------------------------- play ------------------------- */

/* Twilight-locked time (v3): keep the chosen sunset/dawn-relative offset
   when latitude or date changes. Falls back to absolute time under polar
   day/night (no reference event exists). */
function setAnchorFromJump(k) {
  const map = { sunset: ["sunset", 0], dusk30: ["sunset", 30], dusk60: ["sunset", 60],
                dawn30: ["dawn", -30], dawn60: ["dawn", -60], midnight: null };
  App.timeAnchor = map[k] ? { ref: map[k][0], offsetMin: map[k][1] } : null;
}
function twilightRefs() {
  const tw = MODEL.twilightTimes(App.state.latDeg, App.state.doy, App.data);
  return {
    sunset: tw.sunset.sets.length ? tw.sunset.sets[0] : null,
    dawn: tw.sunset.rises.length ? tw.sunset.rises[0] : null,
  };
}
function anchorFromCurrentTime() {
  const r = twilightRefs();
  if (r.sunset == null && r.dawn == null) { App.timeAnchor = null; return; }
  const t = App.state.solarTimeHours;
  const dSun = r.sunset == null ? 99 : Math.abs(((t - r.sunset + 36) % 24) - 12);
  const dDawn = r.dawn == null ? 99 : Math.abs(((t - r.dawn + 36) % 24) - 12);
  const ref = dSun <= dDawn ? "sunset" : "dawn";
  const base = ref === "sunset" ? r.sunset : r.dawn;
  App.timeAnchor = { ref, offsetMin: Math.round((((t - base + 36) % 24) - 12) * 60) };
}
function applyTimeLock() {
  if (!App.timeLock || !App.timeAnchor) return;
  const r = twilightRefs();
  const base = App.timeAnchor.ref === "sunset" ? r.sunset : r.dawn;
  if (base == null) return;                       // polar day/night: hold absolute
  App.state.solarTimeHours = ((base + App.timeAnchor.offsetMin / 60) % 24 + 24) % 24;
  $("time").value = Math.round(App.state.solarTimeHours * 60);
}

/* Dual playback (v3). "rt": simulated time advances at wall-clock speed and
   satellites propagate along their orbits — they visibly cross the sky at
   0.4-0.9 deg/s while the stars barely move. "ff": accelerated sweep;
   along-track motion follows the shimmer toggle (App.shimmer, default on). */
function setPlaying(p) {
  App.playing = p;
  $("play-rt").textContent = p === "rt" ? T("pauseRt") : T("playRt");
  $("play-ff").textContent = p === "ff" ? T("pauseFf") : T("playFf");
  if (App.playTimer) { clearInterval(App.playTimer); App.playTimer = null; }
  if (!p) return;
  const slow = typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (p === "rt") {
    let last = Date.now();
    App.playTimer = setInterval(() => {
      const now = Date.now(), dt = (now - last) / 1000; last = now;
      advanceClock(dt / 3600);
      App.state.propagationSec = (App.state.propagationSec || 0) + dt;
      $("time").value = Math.round(App.state.solarTimeHours * 60);
      reevaluate();
    }, slow ? 1000 : 330);
  } else {
    const stepMin = slow ? 20 : 6;       // simulated minutes per tick
    App.playTimer = setInterval(() => {
      advanceClock(stepMin / 60);
      if (App.shimmer) App.state.propagationSec = (App.state.propagationSec || 0) + stepMin * 60;
      $("time").value = Math.round(App.state.solarTimeHours * 60);
      reevaluate();
    }, slow ? 650 : 140);
  }
}

function advanceClock(hours) {
  Object.assign(App.state, MODEL.calendarAt(App.state, App.state.solarTimeHours + hours, App.data.geometryModel.yearAnchor.value));
  $("date").value = App.state.doy;
  $("year").value = App.state.year;
}

/* ------------------------- night and year ------------------------- */

/* The hours in which SBDC light is significant, for the night of the chosen
   date and for a year at the chosen latitude. The model does the sampling
   (nightSamples, significantHours, yearHours); this draws the result. A
   result belongs to the settings it was computed from: when they change it
   is shown dimmed until it is computed again. The time of day is not one of
   those settings, since a night's result covers every time. */
const Night = {
  night: null,       // { key, samples, hours, stepMinutes, label }
  year: null,        // { key, hours, label }
  worker: null,

  /** Everything a result depends on: the constellation and the observer,
   *  without the time of day and, for a year, without the date. */
  key(forYear) {
    const { solarTimeHours, propagationSec, doy, ...rest } = App.state;
    return JSON.stringify([forYear ? null : doy, rest, App.cfg, $("shells-custom-input").value]);
  },

  stop(message = "") {
    Night.worker?.terminate();
    Night.worker = null;
    Night.progress = message;
    $("analysis-stop").hidden = true;
    Night.render();
  },

  run(kind) {
    if (!App.cons || rebuildTimer !== null) return;
    Night.stop();
    const annual = kind === "year", key = Night.key(annual), state = { ...App.state };
    const url = URL.createObjectURL(new Blob([$("analysis-code").textContent], { type: "text/javascript" }));
    try {
      const worker = new Worker(url);
      Night.worker = worker;
      worker.onmessage = ({ data: result }) => {
        if (Night.worker !== worker) return;
        if (result.dates) {
          Night.progress = `${T("busy")} ${result.dates}/${MODEL.YEAR_SAMPLE_DAYS.length} ${T("nightYearOf")}`;
          Night.render();
        } else {
          Night[kind] = { ...result, key, state };
          Night.stop();
        }
      };
      worker.onerror = () => { if (Night.worker === worker) Night.stop(T("analysisError")); };
      const thin = MODEL.thinConstellation(App.cons, annual ? 30000 : 100000);
      worker.postMessage({ kind, thin, state, data: App.data, catalog: App.catalog });
      Night.progress = T("busy");
      $("analysis-stop").hidden = false;
      Night.render();
    } catch { Night.stop(T("analysisError")); }
    finally { URL.revokeObjectURL(url); }
  },

  /** Write the table, the status line and the chart. */
  render() {
    if (!$("night-table")) return;
    const fresh = (result, forYear) => result && result.key === Night.key(forYear);
    const hours = (v) => (v >= 99.5 ? Math.round(v).toLocaleString() : v.toFixed(1)) + " " + T("nightHours");
    for (const row of document.querySelectorAll("#night-table tbody tr")) {
      const key = row.dataset.key;
      row.children[1].textContent = Night.night ? hours(Night.night.hours[key]) : "\u2014";
      row.children[2].textContent = Night.year ? hours(Night.year.hours[key]) : "\u2014";
      row.children[1].classList.toggle("stale", !!Night.night && !fresh(Night.night, false));
      row.children[2].classList.toggle("stale", !!Night.year && !fresh(Night.year, true));
    }
    const stale = (Night.night && !fresh(Night.night, false)) || (Night.year && !fresh(Night.year, true));
    $("night-grp").classList.toggle("stale", !!stale);
    const lines = [];
    if (Night.progress) lines.push(Night.progress);
    for (const [kind, col] of [["night", "nightCol"], ["year", "yearCol"]]) {
      const result = Night[kind];
      if (!result) continue;
      const { latDeg, doy, year } = result.state;
      const label = `${Math.abs(latDeg)}°${latDeg >= 0 ? "N" : "S"}, ${kind === "year" ? "" : fmtDoy(doy) + " "}${year}`;
      lines.push(`${T(col)}: ${T("nightDone")} ${label}${fresh(result, kind === "year") ? "" : " — " + T("nightStale")}`);
    }
    const status = lines.join("\n");
    if ($("night-status").textContent !== status) $("night-status").textContent = status;
    $("night-time").disabled = !Night.night;
    if (Night.night) {
      const index = Math.round(+$("night-time").value / Night.night.stepMinutes);
      const sample = Night.night.samples[index];
      const description = `${fmtDoy(sample.doy)} ${fmtTime(sample.hours)} · ${sample.night ? `${sample.visibleObjects} ${T("objects")} (${sample.visibleMembers} ${T("rSatsIn")}) · ${sample.visibleStars} ${T("rStars")}` : (LANG.cur === "fr" ? "jour" : "daylight")}`;
      $("night-selection").textContent = description;
      $("night-time").setAttribute("aria-valuetext", description);
    }
    Night.drawChart();
  },

  /** The span of the chart: from half an hour before the first night sample
   *  to half an hour after the last, in minutes from noon. */
  span() {
    const night = Night.night.samples.filter((s) => s.night);
    if (!night.length) return null;
    return { from: Math.max(0, night[0].minutes - 30), to: Math.min(1440, night[night.length - 1].minutes + 30) };
  },

  drawChart() {
    const cv = $("night-chart"), g = cv.getContext("2d"), W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    if (!Night.night) return;
    const span = Night.span();
    g.font = "20px ui-monospace, monospace";
    g.fillStyle = "#8b8fa3";
    if (!span) { g.fillText(T("polarDay"), 12, 34); return; }
    const samples = Night.night.samples.filter((s) => s.minutes >= span.from && s.minutes <= span.to);
    const padL = 8, padR = 8, top = 28, bars = 3 * 12 + 6, base = H - bars - 26;
    const X = (minutes) => padL + (minutes - span.from) / (span.to - span.from) * (W - padL - padR);
    const most = Math.max(10, ...samples.map((s) => Math.max(s.visibleObjects, s.visibleStars)));
    const scale = Math.ceil(Math.log10(most * 1.05));
    const Y = (count) => base - Math.log10(Math.max(count, 1)) / scale * (base - top);
    // decades
    g.strokeStyle = "#1c2030"; g.lineWidth = 1;
    for (let e = 1; e <= scale; e++) {
      g.beginPath(); g.moveTo(padL, Y(10 ** e)); g.lineTo(W - padR, Y(10 ** e)); g.stroke();
      g.fillText((10 ** e).toLocaleString(), padL + 2, Y(10 ** e) - 4);
    }
    const line = (field, color) => {
      g.strokeStyle = color; g.lineWidth = 3; g.beginPath();
      let pen = false;
      for (const s of samples) {
        if (!s.night || s[field] < 1) { pen = false; continue; }
        if (pen) g.lineTo(X(s.minutes), Y(s[field])); else g.moveTo(X(s.minutes), Y(s[field]));
        pen = true;
      }
      g.stroke();
    };
    line("visibleStars", "#8fb4ff");
    line("visibleObjects", "#e0b060");
    // when each definition holds
    const colors = ["#e0b060", "#c9d2ee", "#d98a5a"];
    const width = Night.night.stepMinutes / (span.to - span.from) * (W - padL - padR);
    MODEL.SIGNIFICANCE.forEach((def, k) => {
      g.fillStyle = colors[k];
      for (const s of samples) if (s.night && def.test(s)) g.fillRect(X(s.minutes) - width / 2, base + 8 + k * 12, width + 0.5, 8);
    });
    // hours along the bottom, and the time now
    g.fillStyle = "#8b8fa3";
    for (let m = Math.ceil(span.from / 120) * 120; m <= span.to; m += 120) {
      g.fillText(String((12 + m / 60) % 24).padStart(2, "0"), X(m) - 10, H - 4);
    }
    const now = ((App.state.solarTimeHours - 12 + 24) % 24) * 60;
    if (now >= span.from && now <= span.to) {
      g.strokeStyle = "#e8e4d8"; g.lineWidth = 2;
      g.beginPath(); g.moveTo(X(now), top); g.lineTo(X(now), H - 26); g.stroke();
    }
  },

  /** A click on the chart moves the time to that moment. */
  clickChart(e) {
    if (!Night.night) return;
    const span = Night.span();
    if (!span) return;
    const cv = $("night-chart"), rect = cv.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * cv.width;
    const minutes = span.from + (x - 8) / (cv.width - 16) * (span.to - span.from);
    Night.goTo(Math.round(Math.max(span.from, Math.min(span.to, minutes))));
  },

  goTo(minutes) {
    if (!Night.night) return;
    const step = Night.night.stepMinutes;
    minutes = Math.min(1440 - step, Math.max(0, Math.round(minutes / step) * step));
    const date = MODEL.calendarAt(Night.night.state, 12 + minutes / 60, Night.night.state.year);
    Object.assign(App.state, date, { propagationSec: 0 });
    $("date").value = date.doy;
    $("year").value = date.year;
    $("night-time").value = minutes;
    $("time").value = Math.round(date.solarTimeHours * 60) % 1440;
    $("time").dispatchEvent(new Event("input", { bubbles: true }));
  },
};

/* ------------------------- assumptions panel ------------------------- */

function buildAssumptions() {
  const host = $("assump-body");
  host.innerHTML = "";
  const d = App.data;
  const conf = (c) => `<span class="chip chip-${c.split(" ")[0]}">${c}</span>`;
  for (const [section, entries] of Object.entries(d)) {
    if (section.startsWith("_")) continue;
    const h = document.createElement("h3");
    h.textContent = section;
    host.appendChild(h);
    if (entries._note) {
      const p = document.createElement("p");
      p.className = "assump-note"; p.textContent = entries._note;
      host.appendChild(p);
    }
    const tbl = document.createElement("table");
    tbl.innerHTML = "<thead><tr><th>parameter</th><th>value</th><th>units</th><th>source</th><th>confidence</th></tr></thead>";
    const tb = document.createElement("tbody");
    for (const [key, e] of Object.entries(entries)) {
      if (key.startsWith("_") || e == null || typeof e !== "object" || !("value" in e)) continue;
      const tr = document.createElement("tr");
      let val = JSON.stringify(e.value);
      if (val.length > 90) val = val.slice(0, 87) + "…";
      tr.innerHTML = `<td>${key}</td><td class="mono">${val}</td>` +
        `<td>${e.units || ""}</td><td>${e.source || ""}</td><td>${conf(e.confidence || "")}</td>`;
      tb.appendChild(tr);
    }
    tbl.appendChild(tb);
    host.appendChild(tbl);
  }
}

/* ------------------------- snapshot ------------------------- */

function snapshot() {
  if (evalPending || rebuildTimer !== null) { requestAnimationFrame(snapshot); return; }
  const src = App.renderer.canvas;
  const CAP = 144;
  const settings = readSettings();
  const yaml = SETTINGS.settingsToYaml(settings);
  const reference = settingsReferenceOf(settings);
  const build = document.querySelector('meta[name="sbdc-build"]').content;
  const channel = $("siteprep-channel-stamp")?.textContent.replace(/^[\s·]+/, "").trim() || "standalone";
  const provenance = `${channel} · build ${build} · settings ${reference}`;
  const metadata = `# ${provenance}\n# Solar hours: ${App.state.solarTimeHours}; orbit propagation seconds: ${App.state.propagationSec}\n${yaml}`;
  const file = `sbdc-sky_${build}_${reference}.png`;
  const out = document.createElement("canvas");
  out.width = src.width; out.height = src.height + CAP;
  const g = out.getContext("2d");
  g.drawImage(src, 0, 0);
  g.fillStyle = "#0d0f16"; g.fillRect(0, src.height, out.width, CAP);
  // each caption line is one line of the image: a long one is set smaller
  const fitted = (text) => Math.max(8, Math.min(Math.max(12, out.width / 105),
    (out.width - 28) / (0.61 * Math.max(1, text.length))));
  const caption = (text, y, color) => {
    g.fillStyle = color;
    g.font = `${fitted(text)}px ui-monospace, monospace`;
    g.fillText(text, 14, y);
  };
  caption($("readout").textContent, src.height + 30, "#e8e4d8");
  caption($("readout-light").textContent, src.height + 56, "#d9c9a3");
  caption($("readout-sub").textContent, src.height + 82, "#8b8fa3");
  caption("Ken Novak · David Sandalow", src.height + 105, "#a5aec3");
  caption(provenance, src.height + 130, "#d9c9a3");
  out.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(PROVENANCE.embedSettings(blob, metadata));
    a.download = file;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
}

/* ------------------------- interaction ------------------------- */

function bindCanvas() {
  const cv = App.renderer.canvas;
  const pointers = new Map();   // pointerId -> {x, y}
  let drag = null;              // single-pointer pan anchor
  let pinch = null;             // { dist0, fov0 }

  const pinchDist = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };

  cv.addEventListener("pointerdown", (e) => {
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cv.setPointerCapture(e.pointerId);
    if (pointers.size === 1) {
      drag = { x: e.clientX, y: e.clientY,
               az: App.renderer.view.centerAz, alt: App.renderer.view.centerAlt };
      pinch = null;
    } else if (pointers.size === 2 && App.renderer.view.mode !== "fisheye") {
      drag = null;
      pinch = { dist0: pinchDist(), fov0: App.renderer.view.fovDeg };
    }
  });
  cv.addEventListener("pointermove", (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const v = App.renderer.view;
    if (pinch && pointers.size === 2) {
      const d = pinchDist();
      if (d > 10) {
        v.fovDeg = Math.max(20, Math.min(140, pinch.fov0 * pinch.dist0 / d));
        redraw();
      }
    } else if (drag && v.mode !== "fisheye") {
      const degPerPx = v.fovDeg / cv.getBoundingClientRect().width;
      v.centerAz = ((drag.az - (e.clientX - drag.x) * degPerPx) % 360 + 360) % 360;
      v.centerAlt = Math.max(-5, Math.min(80,
        drag.alt + (e.clientY - drag.y) * degPerPx));
      redraw();
    } else if (!drag && !pinch) {
      hover(e);
    }
  });
  const lift = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) drag = null;
  };
  cv.addEventListener("pointerup", lift);
  cv.addEventListener("pointercancel", lift);
  cv.addEventListener("wheel", (e) => {
    e.preventDefault();
    const v = App.renderer.view;
    if (v.mode === "fisheye") return;
    v.fovDeg = Math.max(20, Math.min(140, v.fovDeg * (e.deltaY > 0 ? 1.1 : 0.9)));
    redraw();
  }, { passive: false });
}

function hover(e) {
  const rect = App.renderer.canvas.getBoundingClientRect();
  const scale = App.renderer.canvas.width / rect.width;
  const x = (e.clientX - rect.left) * scale, y = (e.clientY - rect.top) * scale;
  const hit = App.renderer.pick(x, y);
  const tip = $("tooltip");
  if (!hit) { tip.style.display = "none"; return; }
  let html;
  if (hit.kind === "sat") {
    const i = hit.i, ev = App.ev, fam = [T("famSso"), T("fam30"), T("famTrain")][App.evCons.family[i]];
    const ci = ev.clusterInfo && ev.clusterInfo.get(App.evCons.clusterId[i]);
    if (ci && ci.compact) {
      html = `<b>${T("ttCluster")}</b><br>` +
        `${ci.count} ${T("ttMembers")} · ${(ci.extentDeg * 60).toFixed(0)}\u2032 ${T("ttExtent")}<br>` +
        `${T("ttCombined")} ${ci.combinedMag != null ? ci.combinedMag.toFixed(1) : "—"} · ${T("ttRange")} ${Math.round(ev.range[i]).toLocaleString()} km<br>` +
        `alt ${ev.alt[i].toFixed(1)}° · az ${ev.az[i].toFixed(0)}° · ${fam}`;
    } else {
      html = `<b>SBDC — ${fam}</b><br>` +
        `alt ${ev.alt[i].toFixed(1)}° · az ${ev.az[i].toFixed(0)}°<br>` +
        `${T("ttRange")} ${Math.round(ev.range[i]).toLocaleString()} km · ${T("ttShell")} ${Math.round(App.evCons.shellAlt[i])} km<br>` +
        `mag ${ev.mag[i].toFixed(1)} · ${ev.sunlit[i] ? T("ttSunlit") : T("ttShadow")}`;
    }
  } else if (hit.kind === "moon") {
    const moon = App.summary.light.moon;
    html = `<b>${T("ttMoon")}</b> \u2014 ${phaseName(moon.ageDays)}<br>${moonText(moon)}` +
      (moon.magnitude != null ? `<br>mag ${moon.magnitude.toFixed(1)}` : "");
  } else {
    const i = hit.i, name = App.catalog.names[String(i)] || T("ttStar");
    html = `<b>${name}</b><br>V mag ${(App.catalog.v[i] / 10).toFixed(1)}`;
  }
  tip.innerHTML = html;
  tip.style.display = "block";
  tip.style.left = Math.min(rect.width - 190, e.clientX - rect.left + 14) + "px";
  tip.style.top = (e.clientY - rect.top + 14) + "px";
}

/* ------------------------- controls binding ------------------------- */

/* The three sliders whose position is not the value itself. The handlers
   below read a value through these, and applySettings uses the same functions
   to find the position for a value from a settings file. */
const SLIDER_SCALES = {
  // log slider 0..100 -> 10k..1M, landing on round totals such as 500,000
  nsats: (pos) => FORMAT.formatSatelliteCount(pos),
  cpc: (pos) => Math.round(10 * Math.pow(100, pos / 100)),
  cdia: (pos) => Math.round(0.2 * Math.pow(50, pos / 100) * 10) / 10,
};

function bindControls() {
  const on = (id, evt, fn) => $(id).addEventListener(evt, fn);

  // Latitude: the slider moves in whole degrees, the box beside it takes tenths.
  const setLatitude = (deg) => {
    App.state.latDeg = Math.max(-90, Math.min(90, Math.round(deg * 10) / 10));
    $("lat").value = Math.round(App.state.latDeg);
    $("lat-num").value = App.state.latDeg;
    applyTimeLock();
    reevaluate();
  };
  on("lat", "input", (e) => setLatitude(+e.target.value));
  on("lat-num", "change", (e) => {
    const v = parseFloat(e.target.value);
    setLatitude(Number.isFinite(v) ? v : App.state.latDeg);   // unreadable text puts the latitude back
  });
  on("date", "input", (e) => { App.state.doy = +e.target.value; applyTimeLock(); reevaluate(); });
  on("time", "input", (e) => {
    App.state.solarTimeHours = +e.target.value / 60;
    if (App.timeLock) anchorFromCurrentTime();
    reevaluate();
  });

  for (const k of ["sunset", "dusk30", "dusk60", "midnight", "dawn30", "dawn60"])
    on("jump-" + k, "click", () => { jumpTo(k); setAnchorFromJump(k); });
  on("timelock", "change", (e) => {
    App.timeLock = e.target.checked;
    if (App.timeLock && !App.timeAnchor) anchorFromCurrentTime();
  });
  on("play-rt", "click", () => setPlaying(App.playing === "rt" ? null : "rt"));
  on("play-ff", "click", () => setPlaying(App.playing === "ff" ? null : "ff"));
  on("shimmer", "change", (e) => { App.shimmer = e.target.checked; });

  on("nsats", "input", (e) => {
    App.cfg.totalSats = SLIDER_SCALES.nsats(+e.target.value);
    $("nsats-label").textContent = App.cfg.totalSats.toLocaleString();
  });
  on("nsats", "change", rebuildConstellation);
  on("sso", "input", (e) => {
    App.cfg.ssoFraction = +e.target.value / 100;
    $("sso-label").textContent = `${e.target.value}% SSO / ${100 - e.target.value}% 30°`;
  });
  on("sso", "change", rebuildConstellation);
  // Custom shells are in use only once the box holds a spec that can be read.
  // Until then the shells already in use stay, and the hint says so. Both
  // handlers go through here, so choosing "Custom…" first and typing the spec
  // second works the same as the other order.
  const useCustomShells = () => {
    const text = $("shells-custom-input").value;
    const parsed = MODEL.parseShellSpec(text);
    $("shells-custom-hint").textContent = parsed
      ? FORMAT.formatShellSummary(parsed).replace("shells", T("shellsWord"))
      : (text.trim() ? T("customKept") : T("customFmt"));
    if (!parsed) return;
    App.cfg.customShells = parsed;
    App.cfg.shellPreset = "custom";
    rebuildConstellation();
  };
  on("shells", "change", (e) => {
    const custom = e.target.value === "custom";
    $("shells-custom").style.display = custom ? "" : "none";
    if (custom) { useCustomShells(); return; }
    App.cfg.shellPreset = e.target.value;
    rebuildConstellation();
  });
  on("shells-custom-input", "change", () => {
    if ($("shells").value === "custom") useCustomShells();
  });
  on("planes", "change", (e) => { App.cfg.planeLayout = e.target.value; rebuildConstellation(); });
  on("planespread", "input", (e) => {
    App.cfg.planeSpreadDeg = +e.target.value / 4;
    $("planespread-label").textContent = `±${App.cfg.planeSpreadDeg}°`;
  });
  on("planespread", "change", rebuildConstellation);
  on("scatter", "input", (e) => {
    App.cfg.m0Sigma = +e.target.value / 10;
    $("scatter-label").textContent = `${App.cfg.m0Sigma.toFixed(1)} mag`;
  });
  on("scatter", "change", rebuildConstellation);
  on("phaselaw", "change", (e) => { App.state.phaseLaw = e.target.value; reevaluate(); });
  on("longexp", "change", (e) => {
    App.renderer.longExposure = e.target.checked;
    reevaluate();
  });
  on("markpole", "change", (e) => {
    App.renderer.markPole = e.target.checked;
    redraw();
  });
  on("brightness", "input", (e) => {
    App.state.brightnessRefMag = +e.target.value / 10;
    $("bright-label").textContent = brightLabel(App.state.brightnessRefMag);
    reevaluate();
  });
  const clusterDerived = () => {
    const n = Math.round(App.cfg.totalSats / App.cfg.clustering.satsPerCluster);
    $("cluster-derived").textContent = `\u2248 ${n.toLocaleString()} ${T("clDerived")}`;
  };
  on("clusteron", "change", (e) => {
    App.cfg.clustering.enabled = e.target.checked;
    $("cluster-ctls").style.display = e.target.checked ? "" : "none";
    clusterDerived();
    rebuildConstellation();
  });
  on("cpc", "input", (e) => {
    App.cfg.clustering.satsPerCluster = SLIDER_SCALES.cpc(+e.target.value);
    $("cpc-label").textContent = App.cfg.clustering.satsPerCluster.toLocaleString();
    clusterDerived();
  });
  on("cpc", "change", () => { if (App.cfg.clustering.enabled) rebuildConstellation(); });
  on("cdia", "input", (e) => {
    App.cfg.clustering.clusterDiameterKm = SLIDER_SCALES.cdia(+e.target.value);
    $("cdia-label").textContent = App.cfg.clustering.clusterDiameterKm.toFixed(1) + " km";
  });
  on("cdia", "change", () => { if (App.cfg.clustering.enabled) rebuildConstellation(); });
  on("cvar", "input", (e) => {
    App.cfg.clustering.memberSigma = +e.target.value / 100;
    $("cvar-label").textContent = App.cfg.clustering.memberSigma.toFixed(2);
  });
  on("cvar", "change", () => { if (App.cfg.clustering.enabled) rebuildConstellation(); });
  on("cdvar", "input", (e) => {
    App.cfg.clustering.diameterSigma = +e.target.value / 100;
    $("cdvar-label").textContent = App.cfg.clustering.diameterSigma.toFixed(2);
  });
  on("cdvar", "change", () => { if (App.cfg.clustering.enabled) rebuildConstellation(); });

  on("trains", "input", (e) => { $("trains-label").textContent = e.target.value; });
  on("trains", "change", (e) => { App.cfg.trains = +e.target.value; rebuildConstellation(); });
  on("seed", "change", (e) => { App.cfg.seed = (+e.target.value | 0); rebuildConstellation(); });
  on("reseed", "click", () => {
    App.cfg.seed = (Math.random() * 1e9) | 0;
    $("seed").value = App.cfg.seed;
    rebuildConstellation();
  });

  on("starlim", "input", (e) => {
    App.state.userLimitingMag = +e.target.value / 10;
    $("starlim-label").textContent = `mag ${App.state.userLimitingMag.toFixed(1)}`;
    reevaluate();
  });
  on("ambient", "input", (e) => {
    App.state.ambientBortle = +e.target.value;
    $("ambient-label").textContent = bortleLabel(App.state.ambientBortle);
    reevaluate();
  });
  on("eyemodel", "change", (e) => { App.state.nakedEyeThreshold = e.target.value; reevaluate(); });
  on("moon", "change", (e) => {
    App.state.moon = e.target.value;
    $("moon-date").style.display = e.target.value === "date" ? "" : "none";
    $("moon-phase").style.display = e.target.value === "phase" ? "" : "none";
    reevaluate();
  });
  on("year", "change", (e) => {
    const y = Math.round(+e.target.value);
    App.state.year = Number.isFinite(y) ? Math.max(1900, Math.min(2100, y)) : App.state.year;
    e.target.value = App.state.year;
    reevaluate();
  });
  on("moonage", "input", (e) => {
    App.state.moonAgeDays = +e.target.value / 10;
    $("moonage-label").textContent = moonAgeLabel(App.state.moonAgeDays);
    reevaluate();
  });
  on("show-stars", "change", (e) => { App.renderer.showStars = e.target.checked; redraw(); });
  on("tint", "change", (e) => { App.renderer.tintFamilies = e.target.checked; redraw(); });
  on("viewmode", "change", (e) => {
    App.renderer.view.mode = e.target.value;
    $("compass").style.display = e.target.value === "fisheye" ? "none" : "";
    $("aim").disabled = e.target.value === "fisheye";
    redraw();
  });

  on("aim", "click", () => {
    // face the direction that takes in the most visible SBDCs
    if (!App.ev || App.renderer.view.mode === "fisheye") return;
    const azimuths = [];
    if (App.ev.objects) for (const object of App.ev.objects.values()) azimuths.push(object.az);
    else for (const i of App.ev.above) if (App.ev.visible[i]) azimuths.push(App.ev.az[i]);
    const az = RENDER.densestAzimuth(azimuths, App.renderer.view.fovDeg);
    if (az == null) return;
    App.renderer.view.centerAz = Math.round(az);
    redraw();
  });
  on("headline-aim", "click", () => $("aim").click());
  on("night-run", "click", () => Night.run("night"));
  on("year-run", "click", () => Night.run("year"));
  on("analysis-stop", "click", () => Night.stop(T("cancelled")));
  on("night-time", "input", e => Night.goTo(+e.target.value));
  on("night-chart", "click", (e) => Night.clickChart(e));
  on("open-assumptions", "click", () => $("assump").showModal());
  on("close-assumptions", "click", () => $("assump").close());
  on("snapshot", "click", snapshot);

  on("sky", "keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) e.preventDefault();
    const v = App.renderer.view;
    if (e.key === "ArrowLeft") { v.centerAz = (v.centerAz - 5 + 360) % 360; redraw(); }
    else if (e.key === "ArrowRight") { v.centerAz = (v.centerAz + 5) % 360; redraw(); }
    else if (e.key === "ArrowUp") { v.centerAlt = Math.min(80, v.centerAlt + 3); redraw(); }
    else if (e.key === "ArrowDown") { v.centerAlt = Math.max(-5, v.centerAlt - 3); redraw(); }
    else if (e.key === "+" || e.key === "=") { v.fovDeg = Math.max(20, v.fovDeg * 0.9); redraw(); }
    else if (e.key === "-") { v.fovDeg = Math.min(140, v.fovDeg * 1.1); redraw(); }
    else if (e.key === " ") { e.preventDefault(); setPlaying(App.playing ? null : "ff"); }
  });
}

/* ------------------------- the control panel (beta) ------------------------- */

/* Each group shows up to three of its controls and keeps the rest under a
   "Details" section, which starts closed and lists their names while it is
   closed. SETTINGS_PANEL in settings.js names the groups and controls, and a
   settings file's panel section, read and written here, says which controls
   each group shows and whether its Details are open. A control is a .unit
   element named by data-control: arranging a group moves those elements,
   with the handlers bound to them, between its shown area and its Details.
   Nothing here changes the sky. */

const Panel = { groups: [] };

const controlName = (name) => TR.controlNames[name][LANG.cur === "fr" ? 1 : 0];

function bindPanel() {
  for (const g of SETTINGS.SETTINGS_PANEL) {
    const el = document.querySelector(`.grp[data-group="${g.group}"]`);
    const units = new Map(g.controls.map((name) => [name, el && el.querySelector(`.unit[data-control="${name}"]`)]));
    const missing = g.controls.filter((name) => !units.get(name));
    if (!el || missing.length) throw new Error(`the ${g.group} group has no control ${missing.join(", ")}`);
    const details = el.querySelector("details.more");
    Panel.groups.push({
      group: g.group, controls: g.controls, el, units, details,
      shown: el.querySelector(".shown"),
      body: details.querySelector(".more-body"),
      notes: details.querySelector(".more-notes"),
    });
  }
  applyPanel(SETTINGS.defaultSettings().panel);
}

/** The panel as a settings section: the controls each group shows, in
 *  order, and whether its Details section is open. */
function readPanel() {
  const out = {};
  for (const g of Panel.groups) {
    out[g.group] = [...g.shown.querySelectorAll(":scope > .unit")].map((u) => u.dataset.control);
    out[`${g.group}_details`] = g.details.open ? "open" : "closed";
  }
  return out;
}

/** Arrange the panel from a settings section. The shown controls appear in
 *  the order given; the rest keep the group's own order under Details. */
function applyPanel(panel) {
  for (const g of Panel.groups) {
    const shown = panel[g.group];
    for (const name of shown) g.shown.appendChild(g.units.get(name));
    for (const name of g.controls) {
      if (!shown.includes(name)) g.body.insertBefore(g.units.get(name), g.notes);
    }
    g.details.open = panel[`${g.group}_details`] === "open";
  }
  updatePanelLists();
}

/** Write, beside each "Details", the names of the controls it holds; the
 *  full list is also the summary's tooltip. */
function updatePanelLists() {
  const write = (details, names) => {
    details.querySelector(".more-list").textContent = names.join(" · ");
    details.querySelector("summary").title = names.length ? `${T("detailsHidden")} ${names.join(", ")}` : "";
  };
  for (const g of Panel.groups) {
    const names = [...g.body.querySelectorAll(":scope > .unit")].map((u) => controlName(u.dataset.control));
    write(g.details, names);
    g.details.hidden = names.length === 0 && !g.notes;
  }
  write($("settings-more"), ["link", "export", "import"].map(controlName));
}

/* ------------------------- settings: export, import, presets (beta) ------------------------- */

/* Every user setting travels as one settings object (see settings.js for its
   shape and its YAML file). Nothing here computes anything about the sky:
   readSettings() copies the current state out, and applySettings() puts a
   settings object in by setting each control and firing that control's own
   events, so the handlers above do the work exactly as they do for a person. */

const Settings = {
  // [{ name, category, description, author, created, source, settings, origin }]:
  // the presets the build embeds, then the cloud presets as they arrive.
  // `origin` is null for a built-in preset, { label, file } for a cloud one.
  presets: [],
  // cloud presets: the checked configuration, and one status per source;
  // `results` is null while they are loading
  cloud: { config: { sources: [] }, results: [] },
  pendingLink: null,  // a link that named a preset this page did not have yet
  current: -1,        // the preset the settings are, or -1 once they have changed
  last: -1,           // the preset loaded last, which the card names after a change
  filter: { text: "", category: null },  // the preset browser's filter
  applying: false,    // true while applySettings is driving the controls
  ownHash: null,      // the "#..." this page wrote itself, which it need not load
};

/** The time as a settings value: twilight-relative when the current time is a
 *  whole number of minutes from sunset or sunrise (a jump button, a preset, or
 *  the opening view), otherwise the clock time. */
function currentTimeSetting() {
  const t = App.state.solarTimeHours, refs = twilightRefs();
  const order = App.timeAnchor && App.timeAnchor.ref === "dawn" ? ["dawn", "sunset"] : ["sunset", "dawn"];
  for (const ref of order) {
    if (refs[ref] == null) continue;
    const offset = (((t - refs[ref] + 36) % 24) - 12) * 60;
    const whole = Math.round(offset);
    if (Math.abs(offset - whole) < 1e-6 && Math.abs(whole) <= 180) return { ref, offsetMin: whole };
  }
  return { clock: Math.round(t * 60) % 1440 };
}

function readSettings() {
  const s = SETTINGS.defaultSettings();
  const view = App.renderer.view, cl = App.cfg.clustering;
  Object.assign(s.observer, {
    latitude: App.state.latDeg,
    date: App.state.doy,
    time: currentTimeSetting(),
    year: App.state.year,
    hold_time_to_twilight: App.timeLock,
  });
  Object.assign(s.constellation, {
    satellites: App.cfg.totalSats,
    sso_percent: Math.round(App.cfg.ssoFraction * 100),
    shells: App.cfg.shellPreset,
    custom_shells: $("shells-custom-input").value.trim(),
    plane_layout: App.cfg.planeLayout,
    plane_spread_deg: App.cfg.planeSpreadDeg,
    brightness_mag: App.state.brightnessRefMag,
    brightness_scatter_mag: App.cfg.m0Sigma,
    phase_law: App.state.phaseLaw,
    launch_trains: App.cfg.trains,
    clustering: cl.enabled,
    satellites_per_cluster: cl.satsPerCluster,
    cluster_diameter_km: cl.clusterDiameterKm,
  });
  Object.assign(s.display, {
    view: view.mode,
    facing: view.centerAz,
    look_altitude: view.centerAlt,
    field_of_view: view.fovDeg,
    sky_limit_mag: App.state.userLimitingMag,
    ambient_light: App.state.ambientBortle,
    moon: App.state.moon,
    moon_age_days: App.state.moonAgeDays,
    show_stars: App.renderer.showStars,
    long_exposure: App.renderer.longExposure,
  });
  Object.assign(s.advanced, {
    seed: App.cfg.seed,
    tint_by_orbit_family: App.renderer.tintFamilies,
    mark_celestial_pole: App.renderer.markPole,
    satellites_move_in_fast_forward: App.shimmer,
    naked_eye_threshold: App.state.nakedEyeThreshold,
    cluster_membership_variation: cl.memberSigma,
    cluster_diameter_variation: cl.diameterSigma,
  });
  Object.assign(s.panel, readPanel());
  return s;
}

/** Set a control and fire the events a person's change would fire. */
function setControl(id, value, ...events) {
  const el = $(id);
  if (el.type === "checkbox") el.checked = !!value;
  else el.value = String(value);
  for (const evt of events) el.dispatchEvent(new Event(evt, { bubbles: true }));
}

/** The slider position whose value is nearest the one asked for. */
function sliderFor(id, target) {
  const el = $(id), scale = SLIDER_SCALES[id];
  let best = +el.min, miss = Infinity;
  for (let pos = +el.min; pos <= +el.max; pos += +el.step || 1) {
    const d = Math.abs(scale(pos) - target);
    if (d < miss) { miss = d; best = pos; }
  }
  return best;
}

/**
 * Put a complete settings object into the simulator. Returns the settings
 * that ended up different from what was asked - a value between two slider
 * steps, or a sunset time on a date with no sunset - as "section.key value".
 */
function applySettings(s) {
  const o = s.observer, c = s.constellation, d = s.display, a = s.advanced;
  setPlaying(null);
  Settings.applying = true;
  try {
    setControl("timelock", false, "change");          // no lock while latitude and date move
    setControl("lat-num", o.latitude, "change");
    setControl("date", o.date, "input");
    if (o.time.ref) {
      const base = twilightRefs()[o.time.ref];
      if (base != null) {                              // polar day/night: the time stays as it was
        App.state.solarTimeHours = ((base + o.time.offsetMin / 60) % 24 + 24) % 24;
        $("time").value = Math.round(App.state.solarTimeHours * 60);
        App.timeAnchor = { ref: o.time.ref, offsetMin: o.time.offsetMin };
      }
    } else {
      setControl("time", o.time.clock, "input");
      App.timeAnchor = null;
    }
    setControl("timelock", o.hold_time_to_twilight, "change");

    setControl("nsats", sliderFor("nsats", c.satellites), "input");
    setControl("sso", c.sso_percent, "input");
    setControl("shells-custom-input", c.custom_shells, "change");
    setControl("shells", c.shells, "change");
    setControl("planes", c.plane_layout, "change");
    setControl("planespread", Math.round(c.plane_spread_deg * 4), "input");
    setControl("brightness", Math.round(c.brightness_mag * 10), "input");
    setControl("scatter", Math.round(c.brightness_scatter_mag * 10), "input");
    setControl("phaselaw", c.phase_law, "change");
    setControl("trains", c.launch_trains, "input", "change");
    setControl("cpc", sliderFor("cpc", c.satellites_per_cluster), "input");
    setControl("cdia", sliderFor("cdia", c.cluster_diameter_km), "input");
    setControl("cvar", Math.round(a.cluster_membership_variation * 100), "input");
    setControl("cdvar", Math.round(a.cluster_diameter_variation * 100), "input");
    setControl("clusteron", c.clustering, "change");
    setControl("seed", a.seed, "change");

    setControl("viewmode", d.view, "change");
    const view = App.renderer.view;
    view.centerAz = ((d.facing % 360) + 360) % 360;
    view.centerAlt = d.look_altitude;
    view.fovDeg = d.field_of_view;
    updateCompass();
    setControl("starlim", Math.round(d.sky_limit_mag * 10), "input");
    setControl("ambient", d.ambient_light, "input");
    setControl("year", o.year, "change");
    setControl("moonage", Math.round(d.moon_age_days * 10), "input");
    setControl("moon", d.moon, "change");
    setControl("eyemodel", a.naked_eye_threshold, "change");
    setControl("show-stars", d.show_stars, "change");
    setControl("longexp", d.long_exposure, "change");
    setControl("tint", a.tint_by_orbit_family, "change");
    setControl("markpole", a.mark_celestial_pole, "change");
    setControl("shimmer", a.satellites_move_in_fast_forward, "change");
    applyPanel(s.panel);
  } finally {
    Settings.applying = false;
  }
  rebuildConstellation();

  const now = readSettings(), changed = [];
  for (const f of SETTINGS.SETTINGS_FIELDS) {
    const got = SETTINGS.settingsFormatValue(f, now[f.section][f.key]);
    if (got !== SETTINGS.settingsFormatValue(f, s[f.section][f.key])) changed.push(`${f.section}.${f.key} ${got}`);
  }
  return changed;
}

function setSettingsStatus(kind, text) {
  const el = $("settings-status");
  el.className = "hint" + (kind ? " " + kind : "");
  el.textContent = text;
}

/** The settings no longer match the preset shown, so stop showing it. */
function settingsTouched() {
  if (Settings.applying) return;
  Settings.pendingLink = null;
  setSettingsStatus("", "");
  if (Settings.current < 0) return;
  Settings.current = -1;
  showPresetCard();
}

/** Load a preset by its place in the list. */
function loadPreset(index) {
  const preset = Settings.presets[index];
  if (!preset) return;
  const changed = applySettings(preset.settings);
  Settings.current = Settings.last = index;
  Settings.pendingLink = null;
  showPresetCard();
  setSettingsStatus(changed.length ? "ok" : "", changed.length ? `${T("stAdjusted")} ${changed.join(", ")}` : "");
}

/** The previous or next preset in the order of the preset browser, from
 *  the one loaded last. */
function stepPreset(step) {
  const order = presetOrder(), n = order.length;
  const from = order.indexOf(Settings.current >= 0 ? Settings.current : Settings.last);
  if (!n) return;
  loadPreset(order[from < 0 ? (step > 0 ? 0 : n - 1) : (from + step + n) % n]);
}

/** Who made a preset, when, from what, and where it was read from, as one
 *  line: "by Ken Novak · 2026-12-09 · source: … · from Google Drive". */
function presetMeta(preset) {
  const parts = [];
  if (preset.author) parts.push(`${T("metaBy")} ${preset.author}`);
  if (preset.created) parts.push(preset.created);
  if (preset.source) parts.push(`${T("metaSource")} ${preset.source}`);
  if (preset.origin) parts.push(`${T("metaFrom")} ${preset.origin.label}`);
  return parts.join(" · ");
}

/** The card above the preset buttons: the preset in use and its description. */
function showPresetCard() {
  const preset = Settings.presets[Settings.current], last = Settings.presets[Settings.last];
  $("preset-card").dataset.preset = preset ? String(Settings.current) : "";
  $("preset-category").textContent = preset && preset.category ? preset.category : "";
  $("preset-name").textContent = preset ? preset.name : T("presetNoneName");
  $("preset-desc").textContent = preset ? preset.description
    : last ? `${T("presetChanged")} ${last.name}` : T("presetNoneDesc");
  $("preset-meta").textContent = preset ? presetMeta(preset) : "";
  $("preset-card").classList.toggle("cloud", !!(preset && preset.origin));
  $("preset-browse").textContent = `${T("presetBrowse")} (${Settings.presets.length})`;
  // a long description shows three lines, and "more" shows the rest
  $("preset-card").classList.remove("expanded");
  const more = $("preset-more");
  more.hidden = $("preset-desc").scrollHeight <= $("preset-desc").clientHeight + 1;
  more.textContent = T("presetMore");
  more.setAttribute("aria-expanded", "false");
  for (const item of $("preset-list").querySelectorAll(".preset-item")) {
    const current = +item.dataset.index === Settings.current;
    if (current) item.setAttribute("aria-current", "true"); else item.removeAttribute("aria-current");
    const tag = item.querySelector(".preset-item-current");
    if (tag) tag.hidden = !current;
  }
}

/* ---- the preset browser: every preset with its description, under its
   category, with a filter by words and by category ---- */

/** The categories in the order their first preset appears; "" for none. */
function presetCategories() {
  return [...new Set(Settings.presets.map((p) => p.category || ""))];
}

/** Every preset's place in the list, in the order the browser shows them:
 *  by category, in the order of each category's first preset. */
function presetOrder() {
  return presetCategories().flatMap((category) => Settings.presets.map((p, index) => ({ p, index }))
    .filter(({ p }) => (p.category || "") === category).map(({ index }) => index));
}

function presetMatches(preset) {
  const { text, category } = Settings.filter;
  if (category != null && (preset.category || "") !== category) return false;
  const hay = [preset.name, preset.description, preset.category, preset.author, preset.created, preset.source,
    preset.origin ? `${T("cloudBadge")} ${preset.origin.label}` : ""].filter(Boolean).join(" ").toLowerCase();
  return text.toLowerCase().split(/\s+/).filter(Boolean).every((word) => hay.includes(word));
}

function renderPresetList() {
  const list = $("preset-list"), chips = $("preset-cats");
  const categories = presetCategories(), total = Settings.presets.length;
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  const focusedChip = document.activeElement && document.activeElement.parentNode === chips
    ? document.activeElement.dataset.category : undefined;
  // the list is drawn again when cloud presets arrive, perhaps while it is
  // open: the item that has the focus keeps it, and the list keeps its place
  const focusedItem = document.activeElement && document.activeElement.parentNode === list
    ? document.activeElement.dataset.index : undefined;
  const scrolled = list.scrollTop;
  chips.textContent = "";
  if (categories.length > 1) {
    for (const category of [null, ...categories]) {
      const chip = make("button", "", category == null ? T("presetsAll") : category || T("presetsOther"));
      chip.type = "button";
      chip.dataset.category = category == null ? "*" : category;
      chip.setAttribute("aria-pressed", String(Settings.filter.category === category));
      chip.addEventListener("click", () => { Settings.filter.category = category; renderPresetList(); });
      chips.appendChild(chip);
      if (focusedChip === chip.dataset.category) chip.focus();
    }
  }
  list.textContent = "";
  let shown = 0;
  for (const category of categories) {
    const items = Settings.presets.map((p, index) => ({ p, index }))
      .filter(({ p }) => (p.category || "") === category && presetMatches(p));
    if (!items.length) continue;
    if (categories.length > 1 || category) list.appendChild(make("h3", "preset-cat", category || T("presetsOther")));
    for (const { p, index } of items) {
      const item = make("button", "preset-item");
      item.type = "button";
      item.dataset.index = String(index);
      const name = make("span", "preset-item-name", p.name);
      if (p.origin) name.appendChild(make("span", "preset-item-cloud", T("cloudBadge")));
      const tag = make("span", "preset-item-current", T("presetsCurrent"));
      tag.hidden = index !== Settings.current;
      name.appendChild(tag);
      item.append(name, make("span", "preset-item-desc", p.description));
      const meta = presetMeta(p);
      if (meta) item.appendChild(make("span", "preset-item-meta", meta));
      if (p.origin) item.classList.add("cloud");
      if (index === Settings.current) item.setAttribute("aria-current", "true");
      item.addEventListener("click", () => choosePreset(index));
      list.appendChild(item);
      if (focusedItem === item.dataset.index) item.focus();
    }
    shown += items.length;
  }
  if (!shown) list.appendChild(make("p", "preset-empty", T("presetsNone")));
  renderCloudStatus(list, make);
  list.scrollTop = scrolled;
  const word = total === 1 ? T("presetsOne") : T("presetsCount");
  $("preset-count").textContent = shown === total ? `${total} ${word}`
    : `${shown} ${T("presetsOf")} ${total} ${word} ${T("presetsMatch")}`;
}

/* ---- cloud presets: read from the shared folders in cloud-presets.json
   while the page starts. Nothing waits for them: the built-in presets are
   there from the start, the cloud ones join the list when they arrive, and a
   folder that cannot be reached is one entry at the end of the list. ---- */

/** The entry at the end of the preset list that says how each cloud source
 *  stands: loading, how many presets it gave, or why it is unavailable. */
function renderCloudStatus(list, make) {
  const { config, results } = Settings.cloud;
  if (!config.sources.length) return;
  const box = make("div", "preset-cloud");
  box.id = "preset-cloud";
  box.setAttribute("role", "status");
  box.appendChild(make("h3", "preset-cat", T("cloudTitle")));
  const say = (key, source, extra = {}) => {
    let text = T(key).replace("{label}", source.label);
    for (const [k, v] of Object.entries(extra)) text = text.replace(`{${k}}`, v);
    return text;
  };
  const listOf = (title, lines) => {
    const more = make("details", "preset-cloud-list");
    more.appendChild(make("summary", "", `${title} (${lines.length})`));
    for (const line of lines.slice(0, 20)) more.appendChild(make("div", "", line));
    if (lines.length > 20) more.appendChild(make("div", "", `… +${lines.length - 20}`));
    return more;
  };
  if (results === null) {
    box.dataset.state = "loading";
    for (const source of config.sources) box.appendChild(make("p", "", say("cloudLoading", source)));
  } else {
    box.dataset.state = results.every((r) => r.ok) ? "loaded" : results.some((r) => r.ok) ? "partial" : "unavailable";
    for (const r of results) {
      const entry = make("div", "preset-cloud-source");
      entry.dataset.state = r.ok ? "loaded" : "unavailable";
      if (!r.ok) {
        const why = TR.cloudWhy[r.error.code] ? TR.cloudWhy[r.error.code][LANG.cur === "fr" ? 1 : 0]
          : TR.cloudWhy.unreachable[LANG.cur === "fr" ? 1 : 0];
        const reason = why.replace("{s}", String(config.timeout_seconds));
        entry.appendChild(make("p", "", say("cloudUnavailable", r.source, { reason })));
        if (r.error.detail) entry.appendChild(make("p", "preset-cloud-detail", r.error.detail));
      } else if (r.loaded) {
        entry.appendChild(make("p", "", say(r.loaded === 1 ? "cloudLoadedOne" : "cloudLoaded", r.source,
          { n: String(r.loaded) })));
      } else {
        entry.appendChild(make("p", "", say(r.problems.length ? "cloudNoneRead" : "cloudEmpty", r.source)));
      }
      if (r.problems.length) entry.appendChild(listOf(T("cloudSkipped"), r.problems));
      if (r.warnings.length) entry.appendChild(listOf(T("cloudWarned"), r.warnings));
      box.appendChild(entry);
    }
  }
  list.appendChild(box);
}

/** The cloud configuration: the one the build embedded, or one a page that
 *  embeds the simulator (or a test) set as window.sbdcCloudPresets before
 *  the simulator's script ran. */
function cloudConfig() {
  let raw = typeof window !== "undefined" ? window.sbdcCloudPresets : undefined;
  if (raw === undefined) {
    try { raw = JSON.parse($("sbdc-cloud").textContent); } catch (e) { raw = { sources: [] }; }
  }
  const { config, errors } = CLOUD.cloudCheckConfig(raw);
  if (errors.length) console.warn("SBDC cloud presets:", errors.join("; "));
  return config;
}

/** Start reading the cloud presets. Called first thing at boot, so the
 *  requests travel while the page builds the sky; it returns at once. */
function startCloudPresets() {
  const config = cloudConfig();
  Settings.cloud = { config, results: config.sources.length ? null : [] };
  if (!config.sources.length) return;                   // no source: no request at all
  CLOUD.cloudLoadAll(config)
    .then(addCloudPresets)
    // cloudLoadAll never rejects; this keeps any fault here off the page's
    // error banner, which is for faults in the sky
    .catch((e) => console.error("SBDC cloud presets:", e));
}

/** The cloud presets have arrived: check each file by the rules of a
 *  built-in preset, add those that pass, and say what happened. */
function addCloudPresets(results) {
  const names = new Set(Settings.presets.map((p) => p.name));
  Settings.cloud.results = results.map((r) => {
    const out = { source: r.source, ok: r.ok, error: r.error, loaded: 0, problems: [...r.skipped], warnings: [] };
    for (const f of r.files) {
      const got = SETTINGS.settingsFromText(f.text);
      const { errors, notes } = SETTINGS.settingsPresetCheck(got, names);
      if (errors.length) {
        out.problems.push(`${f.file}: ${errors.slice(0, 3).join("; ")}${errors.length > 3 ? " …" : ""}`);
        continue;
      }
      if (notes.length) out.warnings.push(`${f.file}: ${notes.join("; ")}`);
      names.add(got.name);
      Settings.presets.push(presetFrom(got, { label: r.source.label, file: f.file }));
      out.loaded++;
    }
    return out;
  });
  // a link that named one of these presets now finds it
  const link = Settings.pendingLink;
  let found = false;
  if (link && Settings.current < 0) {
    const named = Settings.presets.findIndex((p) => p.name === link.name);
    if (named >= 0 && SETTINGS.settingsToQuery(Settings.presets[named].settings, { panel: false }) === link.query) {
      Settings.current = Settings.last = named;
      Settings.pendingLink = null;
      found = true;
    }
  }
  renderPresetList();
  // the card is drawn again only when it names another preset, so a
  // description someone has opened with "more" stays open
  if (found) showPresetCard();
  else $("preset-browse").textContent = `${T("presetBrowse")} (${Settings.presets.length})`;
}

/** A preset as the page keeps it, from a read settings file. */
function presetFrom(got, origin) {
  return {
    name: got.name, category: got.category, description: got.description || "",
    author: got.author, created: got.created, source: got.source, settings: got.settings, origin,
  };
}

function openPresetBrowser() {
  renderPresetList();
  const dialog = $("presets");
  dialog.showModal();
  const items = [...$("preset-list").querySelectorAll(".preset-item")];
  const current = items.find((item) => +item.dataset.index === Settings.current);
  // With a mouse, typing filters at once; on a touch screen the keyboard
  // would cover the list, so the preset in use takes the focus instead.
  const fine = typeof window.matchMedia === "function" && window.matchMedia("(pointer: fine)").matches;
  if (fine || !items.length) $("preset-search").focus();
  else (current || items[0]).focus();
  if (current) current.scrollIntoView({ block: "nearest" });
}

function choosePreset(index) {
  $("presets").close();
  loadPreset(index);
}

function exportSettings() {
  const s = readSettings();
  const preset = Settings.presets[Settings.current];
  const d = new Date(), two = (n) => String(n).padStart(2, "0");
  const text = SETTINGS.settingsToYaml(s, {
    ...Object.fromEntries(SETTINGS.SETTINGS_PRESET_TEXT.map((key) => [key, preset ? preset[key] : null])),
    date: `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`,
  });
  const file = `sbdc-settings_lat${s.observer.latitude}_` +
    `${SETTINGS.settingsFormatDate(s.observer.date).replace(" ", "")}_` +
    `${fmtTime(App.state.solarTimeHours).replace(":", "")}_${settingsReferenceOf(s)}.yaml`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/yaml;charset=utf-8" }));
  a.download = file;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  setSettingsStatus("ok", `${T("stSaved")} ${file}`);
}

/** The reference that names a picture's settings in a file name and a PNG.
 *  It leaves out the panel section: opening a Details section, or a preset
 *  that shows other controls, does not change the sky. */
function settingsReferenceOf(s) {
  return PROVENANCE.settingsReference(SETTINGS.settingsToYaml(s, { panel: false }));
}

function importSettings(file) {
  const fail = (lines) => setSettingsStatus("err", `${T("stNotLoaded")} ${file.name}\n${lines.join("\n")}`);
  const reader = new FileReader();
  reader.onerror = () => fail([T("stUnreadable")]);
  reader.onload = () => {
    const got = SETTINGS.settingsFromText(String(reader.result));
    if (got.errors.length) {
      const shown = got.errors.slice(0, 5);
      if (got.errors.length > shown.length) shown.push(`… +${got.errors.length - shown.length}`);
      fail(shown);
      return;                                          // nothing is changed by a file with an error
    }
    const changed = applySettings(got.settings);
    Settings.current = Settings.last = -1;
    Settings.pendingLink = null;
    showPresetCard();
    const lines = [`${T("stLoaded")} ${got.name ? `${got.name} (${file.name})` : file.name}`, ...got.notes];
    if (changed.length) lines.push(`${T("stAdjusted")} ${changed.join(", ")}`);
    setSettingsStatus("ok", lines.join("\n"));
  };
  reader.readAsText(file);
}

/** The address of this page with the current settings after "#". */
function settingsLink() {
  const preset = Settings.presets[Settings.current];
  const query = SETTINGS.settingsToQuery(readSettings(), { name: preset ? preset.name : null });
  return location.href.replace(/#.*$/, "") + (query ? "#" + query : "");
}

/** Put the settings in the page address, and on the clipboard where the
 *  browser allows it (a page opened from a file may not be allowed to). */
function copySettingsLink() {
  const link = settingsLink();
  Settings.ownHash = link.includes("#") ? link.slice(link.indexOf("#")) : "";
  try { history.replaceState(null, "", link); } catch (e) { location.hash = Settings.ownHash; }
  const done = (copied) => setSettingsStatus("ok", T(copied ? "stLinkCopied" : "stLinkAddress"));
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(link).then(() => done(true), () => done(false));
  } else done(false);
}

/** Apply the settings in the page address, if it has any. Returns true when
 *  settings were applied. */
function loadSettingsLink() {
  const hash = location.hash;
  if (hash.length < 2 || hash === Settings.ownHash) return false;
  const got = SETTINGS.settingsFromQuery(hash);
  if (got.errors.length) {
    setSettingsStatus("err", `${T("stLinkBad")}\n${got.errors.slice(0, 5).join("\n")}`);
    return false;
  }
  const changed = applySettings(got.settings);
  // show the preset the link names, when this page has it and the link has
  // its settings; how the link arranges the panel does not matter
  const named = Settings.presets.findIndex((preset) => preset.name === got.name);
  const same = named >= 0 && SETTINGS.settingsToQuery(Settings.presets[named].settings, { panel: false }) ===
    SETTINGS.settingsToQuery(got.settings, { panel: false });
  Settings.current = Settings.last = same ? named : -1;
  // a cloud preset may not have arrived yet; when it does, it is matched then
  Settings.pendingLink = !same && got.name && Settings.cloud.results === null
    ? { name: got.name, query: SETTINGS.settingsToQuery(got.settings, { panel: false }) } : null;
  showPresetCard();
  const lines = [got.name ? `${T("stLinkLoaded")}: ${got.name}` : T("stLinkLoaded"), ...got.notes];
  if (changed.length) lines.push(`${T("stAdjusted")} ${changed.join(", ")}`);
  setSettingsStatus("ok", lines.join("\n"));
  return true;
}

function bindSettings() {
  // presets: the build embeds each presets/*.yaml or *.json file as text
  for (const { text } of JSON.parse($("sbdc-presets").textContent)) {
    const got = SETTINGS.settingsFromText(text);
    if (got.errors.length || !got.name) continue;      // the build refuses these; never show a broken one
    Settings.presets.push(presetFrom(got, null));
  }
  $("preset-browse").addEventListener("click", openPresetBrowser);
  $("preset-more").addEventListener("click", () => {
    const open = $("preset-card").classList.toggle("expanded");
    $("preset-more").textContent = T(open ? "presetLess" : "presetMore");
    $("preset-more").setAttribute("aria-expanded", String(open));
  });
  $("preset-prev").addEventListener("click", () => stepPreset(-1));
  $("preset-next").addEventListener("click", () => stepPreset(1));
  $("close-presets").addEventListener("click", () => $("presets").close());
  // a click on the dimmed page around the list closes it
  $("presets").addEventListener("click", (e) => {
    if (e.target !== $("presets")) return;
    const r = $("presets").getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $("presets").close();
  });
  const search = $("preset-search");
  search.addEventListener("input", () => { Settings.filter.text = search.value.trim(); renderPresetList(); });
  search.addEventListener("keydown", (e) => {
    const first = $("preset-list").querySelector(".preset-item");
    if (!first) return;
    if (e.key === "ArrowDown") { e.preventDefault(); first.focus(); }
    else if (e.key === "Enter") { e.preventDefault(); choosePreset(+first.dataset.index); }
  });
  // arrow keys move through the list; Enter and Space choose, as on any button
  $("preset-list").addEventListener("keydown", (e) => {
    const items = [...$("preset-list").querySelectorAll(".preset-item")];
    const at = items.indexOf(document.activeElement);
    if (at < 0) return;
    const to = { ArrowDown: Math.min(items.length - 1, at + 1), ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    (to < 0 ? search : items[to]).focus();
  });

  $("settings-export").addEventListener("click", exportSettings);
  $("settings-link").addEventListener("click", copySettingsLink);
  window.addEventListener("hashchange", loadSettingsLink);
  $("settings-import").addEventListener("click", () => $("settings-file").click());
  $("settings-file").addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";                               // so the same file can be chosen again
    if (file) importSettings(file);
  });

  // Any change a person makes outside this group means the preset shown no
  // longer describes the settings. Opening or closing a Details section is
  // not such a change.
  const aside = document.querySelector("aside");
  const outside = (e) => { if (!e.target.closest("#settings-grp")) settingsTouched(); };
  aside.addEventListener("input", outside);
  aside.addEventListener("change", outside);
  aside.addEventListener("click", (e) => { if (e.target.tagName === "BUTTON") outside(e); });
  App.renderer.canvas.addEventListener("pointerdown", settingsTouched);
  App.renderer.canvas.addEventListener("wheel", settingsTouched, { passive: true });
  App.renderer.canvas.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "+", "=", "-", " "].includes(e.key)) settingsTouched();
  });
}

/* ------------------------- boot ------------------------- */

// Surface any runtime failure on the page itself — webview consoles often
// reduce errors to an unactionable "Script error."
function installErrorBanner() {
  const show = (msg) => {
    let el = document.getElementById("errbar");
    if (!el) {
      el = document.createElement("div");
      el.id = "errbar";
      el.innerHTML = '<span></span><button aria-label="Dismiss">×</button>';
      el.lastChild.onclick = () => el.remove();
      document.body.appendChild(el);
    }
    el.firstChild.textContent = "Simulator error — please report: " + msg;
  };
  window.addEventListener("error", (e) =>
    show(`${e.message} (${(e.filename || "inline").split("/").pop()}:${e.lineno})`));
  window.addEventListener("unhandledrejection", (e) =>
    show(String(e.reason && e.reason.message || e.reason)));
}

function resizeCanvas() {
  const wrap = $("sky-area");
  const cv = App.renderer.canvas;
  const dpr = Math.min(1.5, window.devicePixelRatio || 1);
  // Never let a collapsed layout produce a zero-size canvas (iOS Safari
  // throws on zero-dimension canvas operations).
  const wCss = wrap.clientWidth || document.documentElement.clientWidth || 640;
  const hCss = wrap.clientHeight ||
    Math.round((window.innerHeight || 700) * 0.5) || 360;
  cv.width = Math.max(64, Math.round(wCss * dpr));
  cv.height = Math.max(64, Math.round(hCss * dpr));
  redraw();
}

function boot() {
  installErrorBanner();
  // first, so the cloud presets load while the sky is built; nothing waits
  startCloudPresets();
  App.data = JSON.parse(document.getElementById("sbdc-data").textContent);
  App.catalog = JSON.parse(document.getElementById("bsc-catalog").textContent);
  App.renderer = new RENDER.SkyRenderer($("sky"), MODEL, App.data);

  // initial time: 30 min after sunset for the defaults
  const tw = MODEL.twilightTimes(App.state.latDeg, App.state.doy, App.data);
  if (tw.sunset.sets.length) App.state.solarTimeHours = tw.sunset.sets[0] + 0.5;
  $("time").value = Math.round(App.state.solarTimeHours * 60);
  updateCompass();

  buildAssumptions();
  bindControls();
  bindCanvas();
  bindPanel();
  bindSettings();
  $("lang-toggle").addEventListener("click", () =>
    applyLang(LANG.cur === "en" ? "fr" : "en"));
  const narrow = typeof window.matchMedia === "function" &&
    window.matchMedia("(max-width: 900px)").matches;
  $("readout-details").open = !narrow;
  applyLang("en");
  window.addEventListener("resize", resizeCanvas);
  window.addEventListener("orientationchange", () => setTimeout(resizeCanvas, 250));
  // The readout strip below the sky changes height when its lines wrap, and
  // the sky takes up the difference.
  if (typeof ResizeObserver === "function") {
    let queued = false;
    new ResizeObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => { queued = false; resizeCanvas(); });
    }).observe($("sky-area"));
  }
  resizeCanvas();
  // A page opened with settings in its address starts from them; applying
  // them builds the constellation.
  if (!loadSettingsLink()) rebuildConstellation();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else boot();
}
