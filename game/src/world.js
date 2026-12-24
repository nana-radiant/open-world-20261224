'use strict';
/* Embervale — The Lantern Road: world data.
   One hand-laid valley, 4200 x 3200 units: Emberhollow village, Bramblewood
   forest, Lake Miren and the river Sarn, the Sunspill desert, Gullreach
   harbor, and the snow peak of Mount Cindrel. Everything is generated from a
   fixed seed so the world is identical on every visit. */
const EV = window.EV = {};
EV.WORLD_W = 4200;
EV.WORLD_H = 3200;

/* Deterministic random source (mulberry32) so scenery never reshuffles. */
EV.makeRng = function makeRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
EV.clamp = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
EV.dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
EV.lerp = (a, b, t) => a + (b - a) * t;

/* ---- geography ---------------------------------------------------------- */
EV.LAKE = { x: 2150, y: 620, rx: 450, ry: 265 };
EV.OASIS = { x: 3620, y: 1560, rx: 150, ry: 95 };
EV.RIVER = [
  [2150, 820], [2090, 1080], [2180, 1340], [2110, 1600], [2200, 1850],
  [2230, 2060], [2160, 2320], [2240, 2580], [2290, 2800], [2340, 3050], [2360, 3260],
];
EV.BRIDGES = [
  { x: 2035, y: 2008, w: 400, h: 104, name: 'Sarn Bridge' },
  { x: 2175, y: 2732, w: 250, h: 96, name: 'Low Bridge' },
];
EV.coastY = function coastY(x) {
  return 2885 + 55 * Math.sin(x / 520) - 130 * Math.exp(-Math.pow((x - 3780) / 330, 2));
};
EV.distToSegment = function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  const t = EV.clamp(((px - ax) * dx + (py - ay) * dy) / len2, 0, 1);
  return Math.hypot(px - (ax + dx * t), py - (ay + dy * t));
};
EV.distToRiver = function distToRiver(x, y) {
  let best = 1e9;
  for (let i = 0; i < EV.RIVER.length - 1; i++) {
    const a = EV.RIVER[i], b = EV.RIVER[i + 1];
    best = Math.min(best, EV.distToSegment(x, y, a[0], a[1], b[0], b[1]));
  }
  return best;
};
EV.onBridge = function onBridge(x, y) {
  return EV.BRIDGES.some(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
};
/* True where the ground is open water (bridges count as dry land). */
EV.isWater = function isWater(x, y) {
  if (EV.onBridge(x, y)) return false;
  const lake = Math.pow((x - EV.LAKE.x) / EV.LAKE.rx, 2) + Math.pow((y - EV.LAKE.y) / EV.LAKE.ry, 2);
  if (lake < 1) return true;
  const oasis = Math.pow((x - EV.OASIS.x) / EV.OASIS.rx, 2) + Math.pow((y - EV.OASIS.y) / EV.OASIS.ry, 2);
  if (oasis < 1) return true;
  if (EV.distToRiver(x, y) < 56) return true;
  if (y > EV.coastY(x)) return true;
  return false;
};
/* Biome name under a point — drives terrain colour, speed and ambience. */
EV.biomeAt = function biomeAt(x, y) {
  if (EV.isWater(x, y)) return 'water';
  if (y < 980 && x > 2620) return EV.dist(x, y, 3420, 520) < 560 ? 'snow' : 'mountain';
  if (x > 2920 && y > 1180 && y < 2280) return 'desert';
  if (x < 1180 && y < 1150) return 'forest';
  if (x < 1080 && y > 2380) return 'farmland';
  if (y > 2620 && x > 2900) return 'coast';
  if (EV.dist(x, y, 1080, 2050) < 430) return 'village';
  return 'meadow';
};

/* ---- the Lantern Road: a graph the route line follows ------------------- */
EV.ROAD_NODES = {
  shrine: [640, 730], forestGate: [560, 1080], windmill: [660, 1500],
  westFork: [790, 1900], village: [1080, 2050], farm: [660, 2520],
  coastWest: [1450, 2760], lowBridge: [2300, 2780], harborRoad: [2980, 2740],
  harbor: [3460, 2620], lighthouse: [3740, 2580], eastFork: [1560, 2050],
  bridgeWest: [2070, 2060], bridgeEast: [2400, 2060], desertFork: [2960, 2010],
  oasis: [3560, 1660], northFork: [2470, 1610], lakeEast: [2640, 1060],
  lakeSouth: [1920, 1160], villageNorth: [1280, 1620], pass: [3010, 860],
  summit: [3400, 590], desertTown: [3320, 2080],
};
EV.ROAD_EDGES = [
  ['shrine', 'forestGate'], ['forestGate', 'windmill'], ['windmill', 'westFork'],
  ['westFork', 'village'], ['village', 'farm'], ['farm', 'coastWest'],
  ['coastWest', 'lowBridge'], ['lowBridge', 'harborRoad'], ['harborRoad', 'harbor'],
  ['harbor', 'lighthouse'], ['village', 'eastFork'], ['eastFork', 'bridgeWest'],
  ['bridgeWest', 'bridgeEast'], ['bridgeEast', 'desertFork'],
  ['desertFork', 'desertTown'], ['desertTown', 'harbor'], ['desertFork', 'oasis'],
  ['bridgeEast', 'northFork'], ['northFork', 'lakeEast'], ['lakeEast', 'pass'],
  ['pass', 'summit'], ['village', 'villageNorth'], ['villageNorth', 'lakeSouth'],
  ['lakeSouth', 'lakeEast'], ['oasis', 'desertTown'],
];
EV.roadSegments = function roadSegments() {
  return EV.ROAD_EDGES.map(([a, b]) => [EV.ROAD_NODES[a], EV.ROAD_NODES[b]]);
};
EV.distToRoad = function distToRoad(x, y) {
  let best = 1e9;
  for (const [a, b] of EV.roadSegments()) {
    best = Math.min(best, EV.distToSegment(x, y, a[0], a[1], b[0], b[1]));
  }
  return best;
};
/* Shortest path along the Lantern Road between two free points (Dijkstra). */
EV.findRoute = function findRoute(sx, sy, tx, ty) {
  const ids = Object.keys(EV.ROAD_NODES);
  const near = (x, y) => ids.slice().sort((a, b) =>
    EV.dist(x, y, ...EV.ROAD_NODES[a]) - EV.dist(x, y, ...EV.ROAD_NODES[b])).slice(0, 3);
  const startIds = near(sx, sy), goalIds = new Set(near(tx, ty));
  const distMap = {}, prev = {}, open = new Set(ids);
  for (const id of ids) distMap[id] = Infinity;
  for (const id of startIds) distMap[id] = EV.dist(sx, sy, ...EV.ROAD_NODES[id]);
  const neighbours = {};
  for (const id of ids) neighbours[id] = [];
  for (const [a, b] of EV.ROAD_EDGES) {
    const w = EV.dist(...EV.ROAD_NODES[a], ...EV.ROAD_NODES[b]);
    neighbours[a].push([b, w]); neighbours[b].push([a, w]);
  }
  let goal = null;
  while (open.size) {
    let cur = null, best = Infinity;
    for (const id of open) if (distMap[id] < best) { best = distMap[id]; cur = id; }
    if (cur === null) break;
    open.delete(cur);
    if (goalIds.has(cur)) { goal = cur; break; }
    for (const [next, w] of neighbours[cur]) {
      if (distMap[cur] + w < distMap[next]) { distMap[next] = distMap[cur] + w; prev[next] = cur; }
    }
  }
  const points = [[sx, sy]];
  if (goal) {
    const chain = [];
    for (let c = goal; c; c = prev[c]) chain.unshift(EV.ROAD_NODES[c]);
    points.push(...chain);
  }
  points.push([tx, ty]);
  return points;
};

/* ---- landmarks, buildings, people --------------------------------------- */
EV.LANDMARKS = [
  { id: 'village', name: 'Emberhollow', x: 1080, y: 2050, icon: '⌂' },
  { id: 'clocktower', name: 'Lantern Clock Tower', x: 1080, y: 1835, icon: '♜' },
  { id: 'windmill', name: 'Petal Windmill', x: 620, y: 1420, icon: '✿' },
  { id: 'shrine', name: 'Bramblewood Shrine', x: 640, y: 640, icon: '⛩' },
  { id: 'lake', name: 'Lake Miren', x: 2150, y: 620, icon: '≈' },
  { id: 'waterfall', name: 'Cindrel Falls', x: 2730, y: 930, icon: '≋' },
  { id: 'summit', name: 'Mount Cindrel Summit', x: 3420, y: 520, icon: '▲' },
  { id: 'oasis', name: 'Sunspill Oasis', x: 3620, y: 1560, icon: '☀' },
  { id: 'harbor', name: 'Gullreach Harbor', x: 3460, y: 2620, icon: '⚓' },
  { id: 'lighthouse', name: 'Gullreach Lighthouse', x: 3780, y: 2520, icon: '✦' },
  { id: 'farm', name: 'Hollowbrook Farm', x: 620, y: 2560, icon: '❧' },
  { id: 'bridge', name: 'Sarn Bridge', x: 2235, y: 2060, icon: '⌒' },
];
/* Buildings: x,y is the centre of the footprint; kind picks the drawing. */
EV.BUILDINGS = [
  { kind: 'clocktower', x: 1080, y: 1835, w: 92, h: 92, label: 'Clock Tower' },
  { kind: 'inn', x: 880, y: 1905, w: 190, h: 130, roof: '#a8503c', label: 'The Ember Inn' },
  { kind: 'house', x: 1290, y: 1915, w: 150, h: 112, roof: '#7a5aa0', label: 'Bakery' },
  { kind: 'house', x: 845, y: 2225, w: 150, h: 112, roof: '#3f7d8c', label: '' },
  { kind: 'house', x: 1335, y: 2220, w: 160, h: 118, roof: '#b5772e', label: 'Smithy' },
  { kind: 'house', x: 700, y: 2050, w: 132, h: 104, roof: '#8c4a5e', label: '' },
  { kind: 'house', x: 1470, y: 2055, w: 140, h: 106, roof: '#4e7d4a', label: '' },
  { kind: 'windmill', x: 620, y: 1420, w: 110, h: 110, label: 'Petal Windmill' },
  { kind: 'barn', x: 620, y: 2560, w: 200, h: 132, roof: '#9c4438', label: 'Hollowbrook Farm' },
  { kind: 'house', x: 900, y: 2620, w: 138, h: 104, roof: '#b5772e', label: '' },
  { kind: 'warehouse', x: 3320, y: 2480, w: 210, h: 132, roof: '#5d6e8c', label: 'Harbor Stores' },
  { kind: 'house', x: 3580, y: 2440, w: 140, h: 106, roof: '#a8503c', label: 'Fish Market' },
  { kind: 'lighthouse', x: 3780, y: 2520, w: 86, h: 86, label: 'Lighthouse' },
  { kind: 'shrine', x: 640, y: 640, w: 170, h: 130, label: 'Bramblewood Shrine' },
  { kind: 'summit', x: 3420, y: 520, w: 190, h: 140, label: 'Sky Bell' },
  { kind: 'house', x: 3320, y: 2080, w: 160, h: 116, roof: '#c08a4a', label: 'Caravanserai' },
  { kind: 'house', x: 3120, y: 2200, w: 130, h: 100, roof: '#a86a3c', label: '' },
  { kind: 'cabin', x: 2620, y: 1230, w: 126, h: 96, roof: '#6b4a2f', label: 'Lake Cabin' },
  { kind: 'cabin', x: 560, y: 980, w: 120, h: 92, roof: '#5e4630', label: 'Woodcutter' },
];
EV.NPCS = [
  { id: 'mara', name: 'Elder Mara', x: 1080, y: 1985, home: [1080, 1985], wander: 40, coat: '#7a4a8c', hat: '#e8c85a', role: 'village elder' },
  { id: 'bram', name: 'Fisher Bram', x: 3500, y: 2700, home: [3500, 2700], wander: 55, coat: '#2e6e8e', hat: '#d8b25a', role: 'harbor fisher' },
  { id: 'pip', name: 'Pip', x: 1180, y: 2140, home: [1180, 2140], wander: 150, coat: '#d96b4a', hat: '#4a8c5e', role: 'errand runner' },
  { id: 'sella', name: 'Baker Sella', x: 1290, y: 2010, home: [1290, 2010], wander: 45, coat: '#e0e4ea', hat: '#c05a7a', role: 'baker' },
  { id: 'tomas', name: 'Farmer Tomas', x: 760, y: 2660, home: [760, 2660], wander: 130, coat: '#5e7d3a', hat: '#d8b25a', role: 'farmer' },
  { id: 'wren', name: 'Wren the Keeper', x: 3720, y: 2620, home: [3720, 2620], wander: 45, coat: '#37455e', hat: '#c8ccd4', role: 'lighthouse keeper' },
  { id: 'odo', name: 'Hermit Odo', x: 640, y: 790, home: [640, 790], wander: 60, coat: '#4a5e46', hat: '#8a6a4a', role: 'shrine hermit' },
  { id: 'zara', name: 'Merchant Zara', x: 3320, y: 2190, home: [3320, 2190], wander: 90, coat: '#b5772e', hat: '#7a3a5e', role: 'desert merchant' },
];
EV.BEACONS = [
  { id: 'windmill', name: 'Windmill Beacon', x: 745, y: 1330, lit: false },
  { id: 'shrine', name: 'Shrine Beacon', x: 770, y: 700, lit: false },
  { id: 'lighthouse', name: 'Lighthouse Beacon', x: 3680, y: 2440, lit: false },
];
EV.SIGNS = [
  { x: 895, y: 2290, text: 'Emberhollow →\n← Windmill · Harbor →' },
  { x: 2020, y: 1985, text: 'Sarn Bridge\nDesert & Harbor →' },
  { x: 680, y: 1560, text: 'Petal Windmill\nSunpetals grow here' },
  { x: 3400, y: 2560, text: 'Gullreach Harbor\nBoats for hire (F)' },
  { x: 2980, y: 940, text: 'Cindrel Pass ↑\nMind the snow' },
];

/* ---- generated scenery --------------------------------------------------- */
EV.buildScenery = function buildScenery(seed) {
  const rng = EV.makeRng(seed || 20261224);
  const trees = [], rocks = [], flowers = [], tufts = [], lamps = [], fences = [];
  const blocked = (x, y, pad) => {
    if (x < 60 || y < 60 || x > EV.WORLD_W - 60 || y > EV.WORLD_H - 60) return true;
    if (EV.isWater(x, y)) return true;
    if (EV.distToRoad(x, y) < 62 + (pad || 0)) return true;
    if (EV.dist(x, y, 1080, 2050) < 215) return true;
    if (EV.dist(x, y, 3420, 520) < 300) return true;  /* summit clearing */
    if (EV.dist(x, y, 640, 640) < 230) return true;   /* shrine clearing */
    if (EV.dist(x, y, 3780, 2520) < 190) return true; /* lighthouse clearing */
    if (EV.dist(x, y, 620, 1420) < 200) return true;  /* windmill clearing */
    for (const b of EV.BUILDINGS) {
      if (Math.abs(x - b.x) < b.w / 2 + 46 && Math.abs(y - b.y) < b.h / 2 + 46) return true;
    }
    return false;
  };
  const scatter = (count, region, place) => {
    let placed = 0, guard = count * 30;
    while (placed < count && guard-- > 0) {
      const x = region[0] + rng() * (region[2] - region[0]);
      const y = region[1] + rng() * (region[3] - region[1]);
      if (place(x, y)) placed++;
    }
  };
  /* Bramblewood: dense broadleaf forest in the north-west. */
  scatter(340, [70, 70, 1250, 1220], (x, y) => {
    if (blocked(x, y, 6) || EV.dist(x, y, 640, 640) < 170) return false;
    trees.push({ x, y, s: 0.85 + rng() * 0.7, kind: 'oak', hue: rng() });
    return true;
  });
  /* Pines climbing Mount Cindrel and around Lake Miren. */
  scatter(240, [2380, 70, 4140, 1250], (x, y) => {
    if (blocked(x, y, 4)) return false;
    trees.push({ x, y, s: 0.8 + rng() * 0.65, kind: 'pine', hue: rng() });
    return true;
  });
  scatter(90, [1450, 250, 2950, 1450], (x, y) => {
    if (blocked(x, y, 4)) return false;
    trees.push({ x, y, s: 0.75 + rng() * 0.6, kind: rng() < 0.5 ? 'pine' : 'oak', hue: rng() });
    return true;
  });
  /* Meadow and village-edge trees, palms on the coast, cacti in the desert. */
  scatter(150, [120, 1250, 2900, 2850], (x, y) => {
    if (blocked(x, y, 10) || EV.biomeAt(x, y) === 'farmland') return false;
    trees.push({ x, y, s: 0.8 + rng() * 0.6, kind: rng() < 0.07 ? 'blossom' : 'oak', hue: rng() });
    return true;
  });
  scatter(46, [2750, 2380, 4100, 2920], (x, y) => {
    if (blocked(x, y, 4)) return false;
    trees.push({ x, y, s: 0.85 + rng() * 0.5, kind: 'palm', hue: rng() });
    return true;
  });
  scatter(80, [2980, 1220, 4120, 2320], (x, y) => {
    if (blocked(x, y, 2) || EV.dist(x, y, EV.OASIS.x, EV.OASIS.y) < 230) return false;
    trees.push({ x, y, s: 0.7 + rng() * 0.7, kind: 'cactus', hue: rng() });
    return true;
  });
  scatter(34, [3450, 1380, 3820, 1760], (x, y) => {
    if (blocked(x, y, 2)) return false;
    trees.push({ x, y, s: 0.8 + rng() * 0.5, kind: 'palm', hue: rng() });
    return true;
  });
  scatter(170, [80, 80, 4120, 3000], (x, y) => {
    if (EV.isWater(x, y) || EV.distToRoad(x, y) < 48) return false;
    rocks.push({ x, y, s: 0.5 + rng() * 1.3, rot: rng() * 6.28 });
    return true;
  });
  scatter(900, [90, 900, 3000, 2880], (x, y) => {
    if (blocked(x, y, -34) || EV.biomeAt(x, y) === 'farmland') return false;
    flowers.push({ x, y, c: ['#f2d06b', '#e88bb0', '#ffffff', '#b49ae0', '#f29a5a'][Math.floor(rng() * 5)] });
    return true;
  });
  scatter(700, [90, 90, 4120, 3000], (x, y) => {
    if (EV.isWater(x, y)) return false;
    tufts.push({ x, y, s: 0.7 + rng() * 0.8 });
    return true;
  });
  /* Lantern posts along the road through the village and harbor. */
  for (const [a, b] of EV.roadSegments()) {
    const len = EV.dist(a[0], a[1], b[0], b[1]);
    const steps = Math.floor(len / 300);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = EV.lerp(a[0], b[0], t) + 34, y = EV.lerp(a[1], b[1], t) - 20;
      if (!EV.isWater(x, y)) lamps.push({ x, y });
    }
  }
  /* Farm fences. */
  for (let i = 0; i < 16; i++) fences.push({ x: 240 + i * 52, y: 2400, rot: 0 });
  for (let i = 0; i < 16; i++) fences.push({ x: 240 + i * 52, y: 2860, rot: 0 });
  for (let i = 0; i < 9; i++) fences.push({ x: 240, y: 2450 + i * 52, rot: 1 });
  trees.sort((p, q) => p.y - q.y);
  return { trees, rocks, flowers, tufts, lamps, fences };
};

/* Pickups: coins reward exploring, sunpetals feed the second quest. */
EV.buildPickups = function buildPickups(seed) {
  const rng = EV.makeRng((seed || 20261224) + 7);
  const coins = [], petals = [], apples = [];
  const drop = (list, count, region, kind) => {
    let placed = 0, guard = count * 40;
    while (placed < count && guard-- > 0) {
      const x = region[0] + rng() * (region[2] - region[0]);
      const y = region[1] + rng() * (region[3] - region[1]);
      if (EV.isWater(x, y)) continue;
      list.push({ x, y, kind, taken: false, bob: rng() * 6.28 });
      placed++;
    }
  };
  drop(coins, 46, [200, 200, 4000, 2900], 'coin');
  drop(petals, 9, [380, 1220, 980, 1720], 'petal');   /* around the windmill */
  drop(petals, 4, [1300, 1650, 1850, 2000], 'petal'); /* meadow spare petals */
  drop(apples, 12, [300, 1300, 2600, 2800], 'apple');
  return { coins, petals, apples };
};
