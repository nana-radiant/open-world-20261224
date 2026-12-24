'use strict';
/* Embervale rendering: a pre-rendered painted terrain (biomes, river, roads)
   with dynamic, y-sorted sprites on top — buildings, trees, people, the cart
   and boat — then lighting, weather of the hour, HUD, minimap and full map.
   All art is drawn with Canvas 2D shapes; there are no image assets. */
EV.Render = (function makeRender() {
  const TS = 0.5; /* terrain texture scale */
  let terrain = null;
  const sparkles = [];
  const rng = EV.makeRng(987654);
  for (let i = 0; i < 2600 && sparkles.length < 420; i++) {
    const x = rng() * EV.WORLD_W, y = rng() * EV.WORLD_H;
    if (EV.isWater(x, y) && !EV.onBridge(x, y)) sparkles.push({ x, y, p: rng() * 6.28 });
  }

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function label(ctx, text, x, y, size, color, align) {
    ctx.font = '700 ' + size + 'px Georgia, "Times New Roman", serif';
    ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
    const darkText = color === '#5e3d24' || color === '#3a2a10' || color === '#8a5a10';
    ctx.lineWidth = darkText ? 3 : Math.max(3, size / 5);
    ctx.strokeStyle = darkText ? 'rgba(255,246,220,0.85)' : 'rgba(24,32,24,0.75)';
    ctx.strokeText(text, x, y); ctx.fillStyle = color || '#fff8e6';
    ctx.fillText(text, x, y);
  }
  function blob(ctx, cx, cy, rx, ry, wobble, seed) {
    const r = EV.makeRng(seed);
    ctx.beginPath();
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      const k = 1 + (r() - 0.5) * wobble;
      const x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  /* ---- painted terrain, drawn once -------------------------------------- */
  function makeTerrain() {
    terrain = document.createElement('canvas');
    terrain.width = EV.WORLD_W * TS; terrain.height = EV.WORLD_H * TS;
    const ctx = terrain.getContext('2d');
    ctx.scale(TS, TS);
    const r = EV.makeRng(424242);
    /* meadow base with soft patchwork */
    ctx.fillStyle = '#79b356'; ctx.fillRect(0, 0, EV.WORLD_W, EV.WORLD_H);
    const greens = ['#6fae4e', '#83ba5e', '#74a854', '#8ac168', '#6aa34a'];
    for (let i = 0; i < 340; i++) {
      ctx.fillStyle = greens[Math.floor(r() * greens.length)];
      ctx.globalAlpha = 0.5;
      blob(ctx, r() * EV.WORLD_W, r() * EV.WORLD_H, 90 + r() * 260, 60 + r() * 170, 0.5, 1000 + i);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    /* Bramblewood forest floor */
    ctx.fillStyle = '#4e7d3e';
    blob(ctx, 560, 560, 760, 640, 0.35, 77); ctx.fill();
    ctx.fillStyle = '#578a44';
    blob(ctx, 520, 520, 560, 460, 0.4, 78); ctx.fill();
    /* Sunspill desert with dune ridges */
    ctx.fillStyle = '#e6c078';
    blob(ctx, 3560, 1760, 760, 640, 0.3, 88); ctx.fill();
    ctx.fillStyle = '#edcb8a';
    blob(ctx, 3500, 1700, 580, 480, 0.35, 89); ctx.fill();
    ctx.strokeStyle = 'rgba(196,146,74,0.55)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = 3020 + r() * 1080, y = 1240 + r() * 1000, w = 90 + r() * 190;
      if (EV.biomeAt(x, y) !== 'desert') continue;
      ctx.beginPath(); ctx.moveTo(x - w / 2, y);
      ctx.quadraticCurveTo(x, y - 26 - r() * 22, x + w / 2, y); ctx.stroke();
    }
    /* Mount Cindrel: rock shoulder, then snow cap */
    ctx.fillStyle = '#8b8fa3';
    blob(ctx, 3480, 520, 820, 620, 0.32, 99); ctx.fill();
    ctx.fillStyle = '#7c8098';
    blob(ctx, 3400, 560, 640, 470, 0.36, 100); ctx.fill();
    ctx.fillStyle = '#eef3f8';
    blob(ctx, 3420, 470, 470, 340, 0.34, 101); ctx.fill();
    ctx.fillStyle = '#ffffff';
    blob(ctx, 3420, 440, 320, 230, 0.3, 102); ctx.fill();
    /* peak facets */
    for (let i = 0; i < 26; i++) {
      const x = 2920 + r() * 1020, y = 90 + r() * 820;
      if (EV.biomeAt(x, y) !== 'mountain' && EV.biomeAt(x, y) !== 'snow') continue;
      const s = 60 + r() * 130;
      ctx.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(90,96,120,0.35)';
      ctx.beginPath();
      ctx.moveTo(x, y - s); ctx.lineTo(x + s * 0.8, y + s * 0.6); ctx.lineTo(x - s * 0.8, y + s * 0.6);
      ctx.closePath(); ctx.fill();
    }
    /* Hollowbrook farmland: striped fields */
    const fieldCols = ['#c9a94e', '#8fae4a', '#b98d42', '#7d9c42', '#d4b85e', '#9c7a3a'];
    let fi = 0;
    for (let fy = 2390; fy < 2920; fy += 176) {
      for (let fx = 90; fx < 1060; fx += 242) {
        ctx.fillStyle = fieldCols[fi++ % fieldCols.length];
        ctx.fillRect(fx, fy, 232, 166);
        ctx.strokeStyle = 'rgba(90,64,30,0.35)'; ctx.lineWidth = 3;
        for (let sLine = 12; sLine < 166; sLine += 22) {
          ctx.beginPath(); ctx.moveTo(fx + 6, fy + sLine); ctx.lineTo(fx + 226, fy + sLine); ctx.stroke();
        }
      }
    }
    /* village green and market plaza */
    ctx.fillStyle = '#8fbf66';
    blob(ctx, 1080, 2050, 470, 400, 0.25, 55); ctx.fill();
    ctx.fillStyle = '#c9b088';
    ctx.beginPath(); ctx.arc(1080, 2050, 178, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(120,92,58,0.5)'; ctx.lineWidth = 4;
    for (const rad of [60, 105, 148, 176]) {
      ctx.beginPath(); ctx.arc(1080, 2050, rad, 0, 6.29); ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283;
      ctx.beginPath();
      ctx.moveTo(1080 + Math.cos(a) * 40, 2050 + Math.sin(a) * 40);
      ctx.lineTo(1080 + Math.cos(a) * 176, 2050 + Math.sin(a) * 176); ctx.stroke();
    }
    /* sandy shore along the coast */
    ctx.fillStyle = '#ecd29a';
    ctx.beginPath(); ctx.moveTo(0, EV.coastY(0) - 46);
    for (let x = 0; x <= EV.WORLD_W; x += 60) ctx.lineTo(x, EV.coastY(x) - 46);
    for (let x = EV.WORLD_W; x >= 0; x -= 60) ctx.lineTo(x, EV.coastY(x) + 26);
    ctx.closePath(); ctx.fill();
    /* water: sea, lake, river, oasis */
    const waterGrad = ctx.createLinearGradient(0, 0, 0, EV.WORLD_H);
    waterGrad.addColorStop(0, '#3d8fb8'); waterGrad.addColorStop(1, '#2a6f9e');
    ctx.fillStyle = waterGrad;
    ctx.beginPath(); ctx.moveTo(0, EV.WORLD_H); ctx.lineTo(0, EV.coastY(0));
    for (let x = 0; x <= EV.WORLD_W; x += 60) ctx.lineTo(x, EV.coastY(x));
    ctx.lineTo(EV.WORLD_W, EV.WORLD_H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#57a8c9';
    ctx.beginPath(); ctx.ellipse(EV.LAKE.x, EV.LAKE.y, EV.LAKE.rx + 26, EV.LAKE.ry + 22, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3f97c2';
    ctx.beginPath(); ctx.ellipse(EV.LAKE.x, EV.LAKE.y, EV.LAKE.rx, EV.LAKE.ry, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#4aa3c4';
    ctx.beginPath(); ctx.ellipse(EV.OASIS.x, EV.OASIS.y, EV.OASIS.rx, EV.OASIS.ry, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#3f97c2'; ctx.lineWidth = 112; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    EV.RIVER.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
    ctx.stroke();
    ctx.strokeStyle = 'rgba(140,210,235,0.5)'; ctx.lineWidth = 66;
    ctx.beginPath();
    EV.RIVER.forEach(([x, y], i) => i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
    ctx.stroke();
    /* waterfall from the pass down toward the lake */
    ctx.strokeStyle = 'rgba(200,238,252,0.9)'; ctx.lineWidth = 30;
    ctx.beginPath(); ctx.moveTo(2820, 800); ctx.quadraticCurveTo(2740, 920, 2620, 1010); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(2600, 1020, 64, 30, 0, 0, 6.29); ctx.fill();
    /* the Lantern Road */
    const drawRoad = (width, style) => {
      ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      for (const [a, b] of EV.roadSegments()) {
        const mx = (a[0] + b[0]) / 2 + ((a[1] - b[1]) * 0.06);
        const my = (a[1] + b[1]) / 2 + ((b[0] - a[0]) * 0.06);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]);
        ctx.quadraticCurveTo(mx, my, b[0], b[1]); ctx.stroke();
      }
    };
    drawRoad(56, '#a98a5c');
    drawRoad(46, '#d9bd8a');
    drawRoad(30, '#e6cb9a');
    /* cobbles near the village */
    ctx.fillStyle = 'rgba(150,124,84,0.6)';
    for (let i = 0; i < 260; i++) {
      const x = 620 + r() * 1100, y = 1700 + r() * 720;
      if (EV.distToRoad(x, y) < 26) { ctx.beginPath(); ctx.arc(x, y, 4 + r() * 5, 0, 6.29); ctx.fill(); }
    }
    /* bridges: stone piers and plank decks */
    for (const b of EV.BRIDGES) {
      ctx.fillStyle = '#8d8578';
      ctx.fillRect(b.x - 8, b.y - 10, b.w + 16, b.h + 20);
      ctx.fillStyle = '#b08954';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = 'rgba(90,60,30,0.55)'; ctx.lineWidth = 3;
      for (let px = b.x + 14; px < b.x + b.w; px += 28) {
        ctx.beginPath(); ctx.moveTo(px, b.y + 4); ctx.lineTo(px, b.y + b.h - 4); ctx.stroke();
      }
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(b.x, b.y, b.w, 9); ctx.fillRect(b.x, b.y + b.h - 9, b.w, 9);
    }
    /* harbor pier */
    ctx.fillStyle = '#9a7648';
    ctx.fillRect(3420, 2700, 64, 300);
    ctx.fillRect(3330, 2930, 260, 46);
    ctx.strokeStyle = 'rgba(80,54,26,0.6)'; ctx.lineWidth = 3;
    for (let py = 2714; py < 2990; py += 26) {
      ctx.beginPath(); ctx.moveTo(3422, py); ctx.lineTo(3482, py); ctx.stroke();
    }
    /* world edge: a soft rim of hills so the valley feels enclosed */
    ctx.strokeStyle = 'rgba(46,80,44,0.85)'; ctx.lineWidth = 90;
    ctx.strokeRect(20, 20, EV.WORLD_W - 40, EV.WORLD_H - 40);
    return terrain;
  }

  /* ---- sprites ------------------------------------------------------------ */
  function shadow(ctx, x, y, rx, ry) {
    ctx.fillStyle = 'rgba(20,40,20,0.28)';
    ctx.beginPath(); ctx.ellipse(x + rx * 0.35, y, rx, ry, 0, 0, 6.29); ctx.fill();
  }
  function drawTree(ctx, t, time) {
    const s = t.s, sway = Math.sin(time * 1.3 + t.x * 0.01) * 2.2;
    shadow(ctx, t.x, t.y + 4, 30 * s, 10 * s);
    if (t.kind === 'cactus') {
      ctx.fillStyle = '#4e8c5a';
      rr(ctx, t.x - 9 * s, t.y - 74 * s, 18 * s, 78 * s, 9 * s); ctx.fill();
      rr(ctx, t.x - 30 * s, t.y - 52 * s, 12 * s, 34 * s, 6 * s); ctx.fill();
      rr(ctx, t.x + 18 * s, t.y - 62 * s, 12 * s, 40 * s, 6 * s); ctx.fill();
      ctx.fillStyle = '#e88bb0';
      ctx.beginPath(); ctx.arc(t.x, t.y - 78 * s, 6 * s, 0, 6.29); ctx.fill();
      return;
    }
    if (t.kind === 'palm') {
      ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 9 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(t.x, t.y);
      ctx.quadraticCurveTo(t.x + 10 * s, t.y - 52 * s, t.x + 26 * s + sway, t.y - 96 * s); ctx.stroke();
      ctx.strokeStyle = '#3f9c52'; ctx.lineWidth = 7 * s;
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * 6.283 + 0.4;
        ctx.beginPath();
        ctx.moveTo(t.x + 26 * s + sway, t.y - 96 * s);
        ctx.quadraticCurveTo(
          t.x + 26 * s + Math.cos(a) * 44 * s, t.y - 96 * s + Math.sin(a) * 22 * s - 16 * s,
          t.x + 26 * s + Math.cos(a) * 66 * s, t.y - 96 * s + Math.sin(a) * 34 * s + 12 * s);
        ctx.stroke();
      }
      return;
    }
    /* trunk */
    ctx.fillStyle = '#6e4a2c';
    ctx.fillRect(t.x - 5 * s, t.y - 34 * s, 10 * s, 38 * s);
    if (t.kind === 'pine') {
      const cols = ['#2e6e46', '#357a4e', '#3f8a58'];
      for (let i = 0; i < 3; i++) {
        const w = (52 - i * 13) * s, top = t.y - (52 + i * 34) * s;
        ctx.fillStyle = cols[i];
        ctx.beginPath();
        ctx.moveTo(t.x + sway * (i + 1) * 0.5, top - 40 * s);
        ctx.lineTo(t.x + w, top + 22 * s); ctx.lineTo(t.x - w, top + 22 * s);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(t.x + sway * 1.5, t.y - 160 * s);
      ctx.lineTo(t.x + 15 * s, t.y - 128 * s); ctx.lineTo(t.x - 15 * s, t.y - 128 * s);
      ctx.closePath(); ctx.fill();
      return;
    }
    /* broadleaf / blossom canopy: three shaded puffs */
    const base = t.kind === 'blossom' ? ['#e8a8c4', '#f0bcd2', '#f7d3e2']
      : t.hue < 0.33 ? ['#3d7d34', '#4c9440', '#63ad50']
      : t.hue < 0.66 ? ['#4a8438', '#5a9c46', '#74b85c']
      : ['#6d8f2e', '#82a83c', '#9cc154'];
    const puffs = [[-26, -58, 34], [26, -58, 34], [0, -88, 42], [-8, -70, 36]];
    puffs.forEach(([ox, oy, rad], i) => {
      ctx.fillStyle = base[Math.min(i, 2)];
      ctx.beginPath();
      ctx.arc(t.x + ox * s + sway, t.y + oy * s, rad * s, 0, 6.29); ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,255,220,0.20)';
    ctx.beginPath(); ctx.arc(t.x - 14 * s + sway, t.y - 96 * s, 22 * s, 0, 6.29); ctx.fill();
  }

  function drawHouse(ctx, b, dusk) {
    const x = b.x - b.w / 2, y = b.y - b.h / 2;
    shadow(ctx, b.x, b.y + b.h / 2, b.w * 0.56, 16);
    /* walls with a warm gradient and timber corners */
    const g = ctx.createLinearGradient(x, y, x, y + b.h);
    g.addColorStop(0, '#f4e6c8'); g.addColorStop(1, '#e2cda4');
    ctx.fillStyle = g; ctx.fillRect(x, y, b.w, b.h);
    ctx.fillStyle = 'rgba(110,74,44,0.85)';
    ctx.fillRect(x, y, 8, b.h); ctx.fillRect(x + b.w - 8, y, 8, b.h);
    ctx.fillRect(x, y + b.h - 8, b.w, 8);
    /* roof: two shaded slopes with a ridge */
    const roofH = b.h * 0.62;
    ctx.fillStyle = b.roof || '#a8503c';
    ctx.beginPath();
    ctx.moveTo(x - 16, y + 6); ctx.lineTo(b.x, y - roofH);
    ctx.lineTo(x + b.w + 16, y + 6); ctx.lineTo(x + b.w - 6, y + 22);
    ctx.lineTo(x + 6, y + 22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(x - 16, y + 6); ctx.lineTo(b.x, y - roofH);
    ctx.lineTo(b.x, y + 22); ctx.lineTo(x + 6, y + 22); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(60,36,20,0.5)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 16, y + 6); ctx.lineTo(b.x, y - roofH);
    ctx.lineTo(x + b.w + 16, y + 6); ctx.stroke();
    /* chimney with a curl of smoke */
    ctx.fillStyle = '#9a8d7c'; ctx.fillRect(x + b.w - 42, y - roofH + 14, 20, 34);
    /* door and glowing windows */
    ctx.fillStyle = '#6e4a2c';
    rr(ctx, b.x - 15, y + b.h - 52, 30, 52, 12); ctx.fill();
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath(); ctx.arc(b.x + 8, y + b.h - 26, 3.4, 0, 6.29); ctx.fill();
    const win = dusk > 0.25 ? '#ffd97a' : '#bfe0ea';
    for (const wx of [x + 24, x + b.w - 52]) {
      ctx.fillStyle = '#6e4a2c'; ctx.fillRect(wx - 3, y + 34, 34, 36);
      ctx.fillStyle = win; ctx.fillRect(wx, y + 37, 28, 30);
      ctx.strokeStyle = '#6e4a2c'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(wx + 14, y + 37); ctx.lineTo(wx + 14, y + 67);
      ctx.moveTo(wx, y + 52); ctx.lineTo(wx + 28, y + 52); ctx.stroke();
      ctx.fillStyle = '#c05a7a';
      ctx.fillRect(wx - 2, y + 70, 32, 7);
    }
    if (b.label) {
      ctx.fillStyle = 'rgba(74,50,28,0.92)';
      const tw = ctx.measureText(b.label).width;
      rr(ctx, b.x - Math.max(52, tw / 2 + 16), y + b.h + 6, Math.max(104, tw + 32), 24, 7); ctx.fill();
      label(ctx, b.label, b.x, y + b.h + 19, 15, '#ffe9b8');
    }
  }

  function drawBuilding(ctx, b, state) {
    const dusk = state.dusk;
    if (b.kind === 'house' || b.kind === 'inn' || b.kind === 'barn' ||
        b.kind === 'warehouse' || b.kind === 'cabin') { drawHouse(ctx, b, dusk); return; }
    shadow(ctx, b.x, b.y + b.h / 2, b.w * 0.58, 16);
    if (b.kind === 'clocktower') {
      const x = b.x - 34, y = b.y - 210;
      ctx.fillStyle = '#e8dcc0'; ctx.fillRect(x, y + 60, 68, 210);
      ctx.fillStyle = '#c9b896'; ctx.fillRect(x, y + 60, 14, 210); ctx.fillRect(x + 54, y + 60, 14, 210);
      ctx.fillStyle = '#7a4a8c';
      ctx.beginPath();
      ctx.moveTo(x - 12, y + 66); ctx.lineTo(b.x, y - 26); ctx.lineTo(x + 80, y + 66);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8c85a';
      ctx.beginPath(); ctx.arc(b.x, y - 34, 8, 0, 6.29); ctx.fill();
      /* clock face; hands follow the in-game hour */
      ctx.fillStyle = '#fff6dd';
      ctx.beginPath(); ctx.arc(b.x, y + 112, 27, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#6e4a2c'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(b.x, y + 112, 27, 0, 6.29); ctx.stroke();
      const hourA = (state.timeOfDay * 24 % 12) / 12 * 6.283 - 1.571;
      const minA = (state.timeOfDay * 24 % 1) * 6.283 - 1.571;
      ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(b.x, y + 112);
      ctx.lineTo(b.x + Math.cos(hourA) * 15, y + 112 + Math.sin(hourA) * 15); ctx.stroke();
      ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(b.x, y + 112);
      ctx.lineTo(b.x + Math.cos(minA) * 21, y + 112 + Math.sin(minA) * 21); ctx.stroke();
      ctx.fillStyle = dusk > 0.25 ? '#ffd97a' : '#bfe0ea';
      ctx.fillRect(b.x - 11, y + 168, 22, 34);
      ctx.fillStyle = '#6e4a2c';
      rr(ctx, b.x - 16, b.y + 8, 32, 54, 13); ctx.fill();
      label(ctx, 'Lantern Clock Tower', b.x, b.y + 82, 17, '#ffe9b8');
    } else if (b.kind === 'windmill') {
      ctx.fillStyle = '#f0e2c4';
      ctx.beginPath();
      ctx.moveTo(b.x - 44, b.y + 56); ctx.lineTo(b.x - 26, b.y - 96);
      ctx.lineTo(b.x + 26, b.y - 96); ctx.lineTo(b.x + 44, b.y + 56);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a8503c';
      ctx.beginPath();
      ctx.moveTo(b.x - 36, b.y - 92); ctx.lineTo(b.x, b.y - 140); ctx.lineTo(b.x + 36, b.y - 92);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e4a2c';
      rr(ctx, b.x - 14, b.y + 6, 28, 50, 11); ctx.fill();
      ctx.fillStyle = dusk > 0.25 ? '#ffd97a' : '#bfe0ea';
      ctx.fillRect(b.x - 10, b.y - 62, 20, 24);
      /* four petal sails, turning slowly */
      const a0 = state.t * 0.35;
      ctx.save(); ctx.translate(b.x, b.y - 104); ctx.rotate(a0);
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.fillStyle = '#fdf6e0';
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(16, -34); ctx.lineTo(10, -104); ctx.lineTo(-6, -104);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 3; ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = '#6e4a2c';
      ctx.beginPath(); ctx.arc(b.x, b.y - 104, 10, 0, 6.29); ctx.fill();
      label(ctx, 'Petal Windmill', b.x, b.y + 82, 17, '#ffe9b8');
    } else if (b.kind === 'lighthouse') {
      const x = b.x - 30, y = b.y - 190;
      for (let i = 0; i < 5; i++) {
        const wTop = 40 + i * 5, wBot = 45 + i * 5;
        ctx.fillStyle = i % 2 ? '#f4efe2' : '#c94f43';
        ctx.beginPath();
        ctx.moveTo(b.x - wTop / 2, y + 44 + i * 42);
        ctx.lineTo(b.x + wTop / 2, y + 44 + i * 42);
        ctx.lineTo(b.x + wBot / 2, y + 86 + i * 42);
        ctx.lineTo(b.x - wBot / 2, y + 86 + i * 42);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#37455e'; ctx.fillRect(x - 4, y + 18, 68, 28);
      ctx.fillStyle = '#ffd97a'; ctx.fillRect(b.x - 15, y + 22, 30, 20);
      ctx.fillStyle = '#c94f43';
      ctx.beginPath();
      ctx.moveTo(x - 10, y + 20); ctx.lineTo(b.x, y - 22); ctx.lineTo(x + 70, y + 20);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e4a2c';
      rr(ctx, b.x - 13, b.y + 10, 26, 46, 10); ctx.fill();
      if (dusk > 0.2) {
        const a = state.t * 0.5;
        const grad = ctx.createRadialGradient(b.x, y + 32, 8, b.x, y + 32, 460);
        grad.addColorStop(0, 'rgba(255,226,140,' + (0.34 * dusk) + ')');
        grad.addColorStop(1, 'rgba(255,226,140,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(b.x, y + 32);
        ctx.arc(b.x, y + 32, 460, a - 0.16, a + 0.16);
        ctx.closePath(); ctx.fill();
      }
      label(ctx, 'Gullreach Lighthouse', b.x, b.y + 82, 17, '#ffe9b8');
    } else if (b.kind === 'shrine' || b.kind === 'summit') {
      const stone = b.kind === 'summit' ? '#9aa2b5' : '#8d9a84';
      ctx.fillStyle = stone;
      ctx.fillRect(b.x - 78, b.y - 96, 20, 150);
      ctx.fillRect(b.x + 58, b.y - 96, 20, 150);
      ctx.fillStyle = b.kind === 'summit' ? '#5d6e8c' : '#7a4a3a';
      rr(ctx, b.x - 104, b.y - 128, 208, 26, 10); ctx.fill();
      rr(ctx, b.x - 84, b.y - 84, 168, 16, 8); ctx.fill();
      /* the hanging bell / shrine lantern */
      ctx.strokeStyle = '#4a3a26'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(b.x, b.y - 102); ctx.lineTo(b.x, b.y - 66); ctx.stroke();
      if (b.kind === 'summit') {
        ctx.fillStyle = '#e8c85a';
        ctx.beginPath();
        ctx.moveTo(b.x - 26, b.y - 18); ctx.quadraticCurveTo(b.x - 24, b.y - 66, b.x, b.y - 68);
        ctx.quadraticCurveTo(b.x + 24, b.y - 66, b.x + 26, b.y - 18);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#b98d2e'; ctx.fillRect(b.x - 30, b.y - 20, 60, 10);
        ctx.beginPath(); ctx.arc(b.x, b.y - 4, 8, 0, 6.29); ctx.fill();
      } else {
        ctx.fillStyle = '#ffd97a';
        rr(ctx, b.x - 20, b.y - 66, 40, 48, 10); ctx.fill();
        ctx.strokeStyle = '#7a4a3a'; ctx.lineWidth = 3;
        rr(ctx, b.x - 20, b.y - 66, 40, 48, 10); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(120,120,120,0.5)';
      ctx.beginPath(); ctx.ellipse(b.x, b.y + 58, 96, 20, 0, 0, 6.29); ctx.fill();
      label(ctx, b.kind === 'summit' ? 'Sky Bell of Cindrel' : 'Bramblewood Shrine',
        b.x, b.y + 92, 17, '#ffe9b8');
    }
  }

  /* A little person: coat, scarf, hat, swinging arms and a walk bob.
     face: -1 left, 1 right; dirY: -1 walking away, 1 toward camera. */
  function drawPerson(ctx, p, opts) {
    const s = (opts && opts.scale) || 1;
    const walking = p.moving;
    const swing = walking ? Math.sin(p.walk * 11) : 0;
    const bob = walking ? Math.abs(Math.sin(p.walk * 11)) * 3.4 : Math.sin(p.walk * 2) * 0.8;
    shadow(ctx, p.x, p.y + 3, 17 * s, 6.5 * s);
    ctx.save();
    ctx.translate(p.x, p.y - bob * s);
    ctx.scale((p.face || 1) * s, s);
    /* legs and boots */
    ctx.fillStyle = '#4a4238';
    ctx.fillRect(-9 + swing * 7, -20, 7.5, 19);
    ctx.fillRect(2 - swing * 7, -20, 7.5, 19);
    ctx.fillStyle = '#5e3d24';
    ctx.fillRect(-11 + swing * 7, -3.4, 11, 4.6);
    ctx.fillRect(1 - swing * 7, -3.4, 11, 4.6);
    /* coat */
    ctx.fillStyle = p.coat;
    rr(ctx, -13, -52, 26, 36, 9); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    rr(ctx, -13, -52, 10, 36, 8); ctx.fill();
    ctx.fillStyle = '#e8c85a'; ctx.fillRect(-13, -24, 26, 4.4);
    /* arms */
    ctx.strokeStyle = p.coat; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-11, -46); ctx.lineTo(-16 - swing * 6, -26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, -46); ctx.lineTo(16 + swing * 6, -26); ctx.stroke();
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(-16 - swing * 6, -24, 4.4, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(16 + swing * 6, -24, 4.4, 0, 6.29); ctx.fill();
    /* head */
    ctx.fillStyle = '#f2c49b';
    ctx.beginPath(); ctx.arc(0, -64, 12.5, 0, 6.29); ctx.fill();
    if (p.dirY >= 0) {
      ctx.fillStyle = '#2e2a26';
      ctx.beginPath(); ctx.arc(4.6, -65, 1.9, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(-4.6, -65, 1.9, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#a86a4a'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, -59, 4.6, 0.25, 2.9); ctx.stroke();
      ctx.fillStyle = 'rgba(240,140,120,0.55)';
      ctx.beginPath(); ctx.arc(8.6, -59.5, 3, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(-8.6, -59.5, 3, 0, 6.29); ctx.fill();
    }
    /* hat / hair */
    ctx.fillStyle = p.hat;
    ctx.beginPath(); ctx.arc(0, -70, 13, Math.PI, 0); ctx.fill();
    ctx.fillRect(-16.5, -71.5, 33, 4.6);
    if (p.scarf) {
      ctx.fillStyle = p.scarf;
      rr(ctx, -11, -55, 22, 7.5, 3.5); ctx.fill();
      ctx.fillRect(6, -50, 6.5, 13 + swing * 2);
    }
    ctx.restore();
  }

  function drawCart(ctx, v, rider, time) {
    shadow(ctx, v.x, v.y + 8, 52, 15);
    ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.angle);
    /* wheels */
    for (const [wx, wy] of [[-34, -26], [34, -26], [-34, 26], [34, 26]]) {
      ctx.fillStyle = '#4a3620';
      ctx.beginPath(); ctx.arc(wx, wy, 13, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#c9a86a'; ctx.lineWidth = 3;
      const a = time * 6 + wx;
      ctx.beginPath();
      ctx.moveTo(wx - Math.cos(a) * 10, wy - Math.sin(a) * 10);
      ctx.lineTo(wx + Math.cos(a) * 10, wy + Math.sin(a) * 10); ctx.stroke();
    }
    /* bed, crates and a striped canopy */
    ctx.fillStyle = '#9a6a3e'; rr(ctx, -52, -30, 104, 60, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(80,50,24,0.6)'; ctx.lineWidth = 3;
    for (let i = -36; i <= 36; i += 18) {
      ctx.beginPath(); ctx.moveTo(i, -28); ctx.lineTo(i, 28); ctx.stroke();
    }
    ctx.fillStyle = '#b5772e'; rr(ctx, -46, -22, 30, 26, 4); ctx.fill();
    ctx.fillStyle = '#7a9c46'; rr(ctx, -46, 6, 30, 20, 4); ctx.fill();
    ctx.fillStyle = '#e8c85a';
    ctx.beginPath(); ctx.arc(-31, -9, 6, 0, 6.29); ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#f4ead2' : '#c94f43';
      ctx.beginPath();
      ctx.moveTo(-8 + i * 13, -34); ctx.lineTo(5 + i * 13, -34);
      ctx.lineTo(11 + i * 13, 34); ctx.lineTo(-2 + i * 13, 34);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    if (rider) {
      const seat = { x: v.x + 16, y: v.y - 6, coat: rider.coat, hat: rider.hat,
        scarf: rider.scarf, face: Math.cos(v.angle) >= 0 ? 1 : -1, dirY: 1,
        walk: 0, moving: false };
      drawPerson(ctx, seat, { scale: 0.92 });
    }
  }

  function drawBoat(ctx, v, rider, time) {
    const bobY = Math.sin(time * 1.8 + v.x * 0.01) * 3;
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.ellipse(v.x, v.y + 12, 58, 15, 0, 0, 6.29); ctx.fill();
    ctx.save(); ctx.translate(v.x, v.y + bobY); ctx.rotate(v.angle);
    ctx.fillStyle = '#8a5a34';
    ctx.beginPath();
    ctx.moveTo(-56, -20); ctx.quadraticCurveTo(30, -30, 66, 0);
    ctx.quadraticCurveTo(30, 30, -56, 20); ctx.quadraticCurveTo(-66, 0, -56, -20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a87444';
    ctx.beginPath();
    ctx.moveTo(-46, -14); ctx.quadraticCurveTo(26, -22, 54, 0);
    ctx.quadraticCurveTo(26, 22, -46, 14); ctx.quadraticCurveTo(-54, 0, -46, -14);
    ctx.closePath(); ctx.fill();
    /* mast and sail */
    ctx.strokeStyle = '#5e3d24'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(2, -86); ctx.stroke();
    ctx.fillStyle = '#fdf6e0';
    ctx.beginPath();
    ctx.moveTo(6, -84); ctx.quadraticCurveTo(46, -48, 8, -10);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(140,110,70,0.6)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#c94f43';
    ctx.beginPath();
    ctx.moveTo(2, -86); ctx.lineTo(26, -79); ctx.lineTo(2, -72);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    if (rider) {
      const seat = { x: v.x - 18, y: v.y - 4 + bobY, coat: rider.coat, hat: rider.hat,
        scarf: rider.scarf, face: Math.cos(v.angle) >= 0 ? 1 : -1, dirY: 1,
        walk: 0, moving: false };
      drawPerson(ctx, seat, { scale: 0.92 });
    }
  }

  /* ---- world scene -------------------------------------------------------- */
  function drawProps(ctx, state, view) {
    const sc = state.scenery, t = state.t;
    for (const f of sc.flowers) {
      if (f.x < view.x - 20 || f.x > view.x + view.w + 20 || f.y < view.y - 20 || f.y > view.y + view.h + 20) continue;
      ctx.fillStyle = f.c;
      ctx.beginPath(); ctx.arc(f.x, f.y, 3.4, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#fff3b0';
      ctx.beginPath(); ctx.arc(f.x, f.y, 1.4, 0, 6.29); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(52,110,44,0.8)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    for (const g of sc.tufts) {
      if (g.x < view.x - 20 || g.x > view.x + view.w + 20 || g.y < view.y - 20 || g.y > view.y + view.h + 20) continue;
      const sway = Math.sin(t * 2 + g.x * 0.05) * 2;
      ctx.beginPath();
      ctx.moveTo(g.x, g.y); ctx.lineTo(g.x - 4 * g.s + sway, g.y - 11 * g.s);
      ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + sway, g.y - 14 * g.s);
      ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + 4 * g.s + sway, g.y - 11 * g.s);
      ctx.stroke();
    }
    for (const rock of sc.rocks) {
      if (rock.x < view.x - 40 || rock.x > view.x + view.w + 40 || rock.y < view.y - 40 || rock.y > view.y + view.h + 40) continue;
      shadow(ctx, rock.x, rock.y + 3, 17 * rock.s, 6 * rock.s);
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath();
      ctx.moveTo(rock.x - 16 * rock.s, rock.y + 4);
      ctx.lineTo(rock.x - 8 * rock.s, rock.y - 13 * rock.s);
      ctx.lineTo(rock.x + 7 * rock.s, rock.y - 16 * rock.s);
      ctx.lineTo(rock.x + 17 * rock.s, rock.y + 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.moveTo(rock.x - 8 * rock.s, rock.y - 13 * rock.s);
      ctx.lineTo(rock.x + 7 * rock.s, rock.y - 16 * rock.s);
      ctx.lineTo(rock.x + 2 * rock.s, rock.y - 2);
      ctx.closePath(); ctx.fill();
    }
    /* fences, lamps, signposts */
    ctx.fillStyle = '#8a6a42';
    for (const f of sc.fences) {
      if (f.x < view.x - 60 || f.x > view.x + view.w + 60 || f.y < view.y - 60 || f.y > view.y + view.h + 60) continue;
      ctx.fillRect(f.x - 3, f.y - 22, 6, 24);
      if (f.rot === 0) { ctx.fillRect(f.x, f.y - 19, 52, 5); ctx.fillRect(f.x, f.y - 9, 52, 5); }
      else { ctx.fillRect(f.x - 2, f.y, 5, 52); }
    }
    for (const lamp of sc.lamps) {
      if (lamp.x < view.x - 60 || lamp.x > view.x + view.w + 60 || lamp.y < view.y - 80 || lamp.y > view.y + view.h + 60) continue;
      ctx.fillStyle = '#4a4238'; ctx.fillRect(lamp.x - 2.6, lamp.y - 52, 5.2, 54);
      ctx.fillStyle = state.dusk > 0.15 ? '#ffd97a' : '#e8e2cc';
      rr(ctx, lamp.x - 8, lamp.y - 68, 16, 19, 4); ctx.fill();
      ctx.fillStyle = '#37455e';
      ctx.beginPath();
      ctx.moveTo(lamp.x - 11, lamp.y - 67); ctx.lineTo(lamp.x, lamp.y - 79);
      ctx.lineTo(lamp.x + 11, lamp.y - 67); ctx.closePath(); ctx.fill();
    }
    for (const sign of EV.SIGNS) {
      if (sign.x < view.x - 120 || sign.x > view.x + view.w + 120 || sign.y < view.y - 80 || sign.y > view.y + view.h + 80) continue;
      ctx.fillStyle = '#6e4a2c'; ctx.fillRect(sign.x - 3, sign.y - 34, 6, 38);
      ctx.fillStyle = '#a87c4c';
      rr(ctx, sign.x - 62, sign.y - 72, 124, 42, 6); ctx.fill();
      ctx.strokeStyle = '#6e4a2c'; ctx.lineWidth = 2.4;
      rr(ctx, sign.x - 62, sign.y - 72, 124, 42, 6); ctx.stroke();
      const lines = sign.text.split('\n');
      lines.forEach((line, i) => label(ctx, line, sign.x, sign.y - 58 + i * 19, 13.5, '#fff3d0'));
    }
    /* market stalls around the plaza and the fountain */
    const stalls = [[952, 1968, '#c94f43'], [1212, 1968, '#3f7d8c'], [952, 2150, '#b5772e'], [1212, 2150, '#7a5aa0']];
    for (const [sx, sy, col] of stalls) {
      if (sx < view.x - 160 || sx > view.x + view.w + 160 || sy < view.y - 140 || sy > view.y + view.h + 140) continue;
      shadow(ctx, sx, sy + 30, 58, 13);
      ctx.fillStyle = '#9a6a3e'; ctx.fillRect(sx - 52, sy - 6, 104, 36);
      ctx.fillStyle = '#7a4a26'; ctx.fillRect(sx - 52, sy - 6, 104, 8);
      const goods = ['#e8574a', '#f2b04a', '#8ac168', '#b49ae0', '#f2d06b'];
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = goods[i % goods.length];
        ctx.beginPath(); ctx.arc(sx - 40 + i * 12, sy + 8 + (i % 2) * 9, 6, 0, 6.29); ctx.fill();
      }
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#fdf6e0' : col;
        ctx.beginPath();
        ctx.moveTo(sx - 60 + i * 20, sy - 34); ctx.lineTo(sx - 40 + i * 20, sy - 34);
        ctx.lineTo(sx - 34 + i * 20, sy - 6); ctx.lineTo(sx - 54 + i * 20, sy - 6);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#6e4a2c';
      ctx.fillRect(sx - 56, sy - 34, 5, 30); ctx.fillRect(sx + 51, sy - 34, 5, 30);
    }
    /* plaza fountain */
    if (1080 > view.x - 160 && 1080 < view.x + view.w + 160 && 2050 > view.y - 160 && 2050 < view.y + view.h + 160) {
      shadow(ctx, 1080, 2062, 66, 18);
      ctx.fillStyle = '#9aa8b5';
      ctx.beginPath(); ctx.ellipse(1080, 2050, 64, 30, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#57a8c9';
      ctx.beginPath(); ctx.ellipse(1080, 2046, 54, 23, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      for (let i = 0; i < 7; i++) {
        const a = t * 1.6 + i * 0.9;
        ctx.beginPath();
        ctx.ellipse(1080 + Math.cos(a) * 34, 2046 + Math.sin(a) * 13, 9, 3.4, 0, 0, 6.29); ctx.fill();
      }
      ctx.fillStyle = '#8d9aa8'; ctx.fillRect(1072, 1996, 16, 48);
      ctx.beginPath(); ctx.ellipse(1080, 1996, 27, 11, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(190,232,250,0.9)'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(1080, 1982);
        ctx.quadraticCurveTo(1080 + dir * 30, 1996, 1080 + dir * 40, 2036); ctx.stroke();
      }
      ctx.fillStyle = '#e8c85a';
      ctx.beginPath(); ctx.arc(1080, 1974, 8, 0, 6.29); ctx.fill();
    }
  }

  function drawPickups(ctx, state, view) {
    const t = state.t;
    const all = state.pickups.coins.concat(state.pickups.petals, state.pickups.apples);
    for (const p of all) {
      if (p.taken) continue;
      if (p.x < view.x - 40 || p.x > view.x + view.w + 40 || p.y < view.y - 60 || p.y > view.y + view.h + 40) continue;
      const bob = Math.sin(t * 3 + p.bob) * 4;
      shadow(ctx, p.x, p.y + 8, 11, 4);
      if (p.kind === 'coin') {
        const sq = Math.abs(Math.cos(t * 3.4 + p.bob));
        ctx.fillStyle = '#f2c94a';
        ctx.beginPath(); ctx.ellipse(p.x, p.y - 12 + bob, 4 + sq * 7, 11, 0, 0, 6.29); ctx.fill();
        ctx.strokeStyle = '#b98d2e'; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath(); ctx.ellipse(p.x, p.y - 12 + bob, 2 + sq * 3.4, 6.4, 0, 0, 6.29); ctx.fill();
      } else if (p.kind === 'petal') {
        ctx.save(); ctx.translate(p.x, p.y - 14 + bob); ctx.rotate(Math.sin(t * 2 + p.bob) * 0.4);
        for (let i = 0; i < 6; i++) {
          ctx.rotate(Math.PI / 3);
          ctx.fillStyle = '#f6a83c';
          ctx.beginPath(); ctx.ellipse(0, -11, 6.4, 11, 0, 0, 6.29); ctx.fill();
        }
        ctx.fillStyle = '#c96a1e';
        ctx.beginPath(); ctx.arc(0, 0, 6.4, 0, 6.29); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = '#4e8c3e'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(p.x, p.y + 6); ctx.lineTo(p.x, p.y - 8 + bob); ctx.stroke();
      } else {
        ctx.fillStyle = '#d94f43';
        ctx.beginPath(); ctx.arc(p.x, p.y - 11 + bob, 10, 0, 6.29); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath(); ctx.arc(p.x - 3.4, p.y - 15 + bob, 3.6, 0, 6.29); ctx.fill();
        ctx.strokeStyle = '#5e3d24'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(p.x, p.y - 19 + bob); ctx.lineTo(p.x + 3, p.y - 26 + bob); ctx.stroke();
        ctx.fillStyle = '#4e9c46';
        ctx.beginPath(); ctx.ellipse(p.x + 8, p.y - 24 + bob, 6, 3.4, 0.6, 0, 6.29); ctx.fill();
      }
    }
    /* beacons: stone braziers, unlit grey or roaring gold */
    for (const b of state.beacons) {
      if (b.x < view.x - 120 || b.x > view.x + view.w + 120 || b.y < view.y - 180 || b.y > view.y + view.h + 80) continue;
      shadow(ctx, b.x, b.y + 6, 30, 9);
      ctx.fillStyle = '#8d8578';
      ctx.beginPath();
      ctx.moveTo(b.x - 16, b.y + 4); ctx.lineTo(b.x - 9, b.y - 44);
      ctx.lineTo(b.x + 9, b.y - 44); ctx.lineTo(b.x + 16, b.y + 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#6e675c';
      ctx.beginPath(); ctx.ellipse(b.x, b.y - 46, 27, 10, 0, 0, 6.29); ctx.fill();
      if (b.lit) {
        const fl = Math.sin(t * 9 + b.x) * 4;
        const grad = ctx.createRadialGradient(b.x, b.y - 66, 4, b.x, b.y - 66, 66);
        grad.addColorStop(0, 'rgba(255,214,110,0.95)');
        grad.addColorStop(0.45, 'rgba(245,140,50,0.75)');
        grad.addColorStop(1, 'rgba(245,140,50,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(b.x, b.y - 66, 66, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#ffd97a';
        ctx.beginPath();
        ctx.moveTo(b.x - 13, b.y - 48);
        ctx.quadraticCurveTo(b.x - 8, b.y - 84, b.x + fl, b.y - 102);
        ctx.quadraticCurveTo(b.x + 10, b.y - 80, b.x + 13, b.y - 48);
        ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = '#4a4238';
        ctx.beginPath(); ctx.ellipse(b.x, b.y - 47, 19, 7, 0, 0, 6.29); ctx.fill();
      }
      label(ctx, b.name, b.x, b.y + 26, 14.5, b.lit ? '#ffd97a' : '#e8e2cc');
    }
  }

  function drawRouteDots(ctx, state) {
    if (!state.route || state.route.length < 2 || state.mode !== 'play') return;
    ctx.fillStyle = 'rgba(255,217,122,0.95)';
    let carry = (state.t * 46) % 44;
    for (let i = 0; i < state.route.length - 1; i++) {
      const a = state.route[i], b = state.route[i + 1];
      const len = EV.dist(a[0], a[1], b[0], b[1]);
      for (let d = carry; d < len; d += 44) {
        const x = EV.lerp(a[0], b[0], d / len), y = EV.lerp(a[1], b[1], d / len);
        if (EV.dist(x, y, state.player.x, state.player.y) < 70) continue;
        ctx.beginPath(); ctx.arc(x, y - 4, 5.2, 0, 6.29); ctx.fill();
        ctx.strokeStyle = 'rgba(120,80,20,0.7)'; ctx.lineWidth = 1.8; ctx.stroke();
      }
      carry = (carry + len) % 44;
    }
    /* bouncing objective diamond */
    const o = state.objective;
    if (o) {
      const bob = Math.sin(state.t * 3.2) * 9;
      ctx.save(); ctx.translate(o.x, o.y - 118 + bob); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#ffd97a';
      ctx.fillRect(-13, -13, 26, 26);
      ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 3.4; ctx.strokeRect(-13, -13, 26, 26);
      ctx.restore();
      ctx.fillStyle = '#8a5a10';
      ctx.beginPath(); ctx.arc(o.x, o.y - 118 + bob, 4.6, 0, 6.29); ctx.fill();
    }
  }

  function drawWorld(ctx, state, viewW, viewH) {
    if (!terrain) makeTerrain();
    const cam = state.camera;
    const view = { x: cam.x - viewW / 2, y: cam.y - viewH / 2, w: viewW, h: viewH };
    ctx.save();
    ctx.translate(-view.x, -view.y);
    ctx.drawImage(terrain, 0, 0, EV.WORLD_W, EV.WORLD_H);
    /* animated water sparkle */
    ctx.strokeStyle = 'rgba(230,250,255,0.75)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    for (const s of sparkles) {
      if (s.x < view.x - 30 || s.x > view.x + view.w + 30 || s.y < view.y - 30 || s.y > view.y + view.h + 30) continue;
      const w = 9 + Math.sin(state.t * 2.2 + s.p) * 5;
      ctx.beginPath(); ctx.moveTo(s.x - w, s.y); ctx.lineTo(s.x + w, s.y); ctx.stroke();
    }
    drawRouteDots(ctx, state);
    drawProps(ctx, state, view);
    drawPickups(ctx, state, view);
    /* y-sorted actors and scenery */
    const drawables = [];
    for (const tree of state.scenery.trees) {
      if (tree.x < view.x - 110 || tree.x > view.x + view.w + 110 ||
          tree.y < view.y - 190 || tree.y > view.y + view.h + 110) continue;
      drawables.push({ y: tree.y, draw: () => drawTree(ctx, tree, state.t) });
    }
    for (const b of EV.BUILDINGS) {
      if (b.x < view.x - 280 || b.x > view.x + view.w + 280 ||
          b.y < view.y - 340 || b.y > view.y + view.h + 280) continue;
      drawables.push({ y: b.y + b.h / 2, draw: () => drawBuilding(ctx, b, state) });
    }
    for (const npc of state.npcs) {
      drawables.push({ y: npc.y, draw: () => {
        drawPerson(ctx, npc);
        label(ctx, npc.name, npc.x, npc.y - 96, 15.5, '#fff8e6');
        if (npc.questMark) {
          const bob = Math.sin(state.t * 3.4) * 5;
          ctx.fillStyle = '#ffd97a';
          ctx.beginPath(); ctx.arc(npc.x, npc.y - 126 + bob, 13, 0, 6.29); ctx.fill();
          ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 2.6; ctx.stroke();
          label(ctx, '!', npc.x, npc.y - 125 + bob, 19, '#8a5a10');
        }
      } });
    }
    if (state.vehicle !== 'cart') {
      drawables.push({ y: state.cart.y, draw: () => {
        drawCart(ctx, state.cart, null, state.t);
        label(ctx, 'Village Cart · F to drive', state.cart.x, state.cart.y - 74, 14.5, '#ffe9b8');
      } });
    }
    if (state.vehicle !== 'boat') {
      drawables.push({ y: state.boat.y, draw: () => {
        drawBoat(ctx, state.boat, null, state.t);
        label(ctx, 'Harbor Boat · F to sail', state.boat.x, state.boat.y - 118, 14.5, '#d8f2ff');
      } });
    }
    drawables.push({ y: state.player.y + 2, draw: () => {
      if (state.vehicle === 'cart') drawCart(ctx, state.cart, state.player, state.t);
      else if (state.vehicle === 'boat') drawBoat(ctx, state.boat, state.player, state.t);
      else drawPerson(ctx, state.player, { scale: 1.08 });
    } });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    /* drifting cloud shadows */
    ctx.fillStyle = 'rgba(30,50,60,0.13)';
    for (const c of state.clouds) {
      if (c.x < view.x - 420 || c.x > view.x + view.w + 420 || c.y < view.y - 260 || c.y > view.y + view.h + 260) continue;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, c.r, c.r * 0.42, 0, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.ellipse(c.x + c.r * 0.55, c.y + 18, c.r * 0.62, c.r * 0.3, 0, 0, 6.29); ctx.fill();
    }
    /* birds by day, fireflies at dusk */
    if (state.dusk < 0.55) {
      ctx.strokeStyle = 'rgba(40,52,66,0.85)'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      for (const bird of state.birds) {
        const flap = Math.sin(state.t * 9 + bird.p) * 6;
        ctx.beginPath();
        ctx.moveTo(bird.x - 13, bird.y + flap);
        ctx.quadraticCurveTo(bird.x, bird.y - 5, bird.x + 13, bird.y + flap);
        ctx.stroke();
      }
    } else {
      for (const fly of state.fireflies) {
        const a = 0.35 + 0.65 * Math.abs(Math.sin(state.t * 1.7 + fly.p));
        ctx.fillStyle = 'rgba(255,240,150,' + a.toFixed(2) + ')';
        ctx.beginPath(); ctx.arc(fly.x, fly.y + Math.sin(state.t + fly.p) * 8, 3.4, 0, 6.29); ctx.fill();
      }
    }
    /* celebration confetti */
    for (const piece of state.confetti) {
      ctx.save(); ctx.translate(piece.x, piece.y); ctx.rotate(piece.rot);
      ctx.fillStyle = piece.color;
      ctx.fillRect(-5, -3, 10, 6);
      ctx.restore();
    }
    ctx.restore();
    /* time-of-day lighting wash */
    if (state.dusk > 0.02) {
      const warm = state.dusk < 0.6;
      ctx.fillStyle = warm
        ? 'rgba(255,140,60,' + (0.16 * state.dusk) + ')'
        : 'rgba(24,32,72,' + (0.34 * state.dusk) + ')';
      ctx.fillRect(0, 0, viewW, viewH);
    }
    /* lamp glow at dusk */
    if (state.dusk > 0.25) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      for (const lamp of state.scenery.lamps) {
        const sx = lamp.x - view.x, sy = lamp.y - 58 - view.y;
        if (sx < -140 || sx > viewW + 140 || sy < -140 || sy > viewH + 140) continue;
        const grad = ctx.createRadialGradient(sx, sy, 4, sx, sy, 105);
        grad.addColorStop(0, 'rgba(255,205,110,' + (0.4 * state.dusk) + ')');
        grad.addColorStop(1, 'rgba(255,205,110,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(sx, sy, 105, 0, 6.29); ctx.fill();
      }
      ctx.restore();
    }
    /* vignette */
    const vg = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.42, viewW / 2, viewH / 2, viewH * 0.95);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,18,26,0.34)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, viewW, viewH);
  }

  /* ---- HUD, minimap, full map, overlays ----------------------------------- */
  function panel(ctx, x, y, w, h, alpha) {
    ctx.fillStyle = 'rgba(26,36,34,' + (alpha || 0.82) + ')';
    rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(232,200,122,0.85)'; ctx.lineWidth = 2.4;
    rr(ctx, x, y, w, h, 14); ctx.stroke();
  }
  function heart(ctx, x, y, filled) {
    ctx.fillStyle = filled ? '#e8574a' : 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(x, y + 9);
    ctx.bezierCurveTo(x - 13, y - 3, x - 6, y - 13, x, y - 5);
    ctx.bezierCurveTo(x + 6, y - 13, x + 13, y - 3, x, y + 9);
    ctx.fill();
  }
  function drawMinimap(ctx, state, x, y, w, h, full) {
    if (!terrain) makeTerrain();
    ctx.save();
    rr(ctx, x, y, w, h, full ? 18 : 14); ctx.clip();
    ctx.drawImage(terrain, x, y, w, h);
    ctx.fillStyle = 'rgba(250,240,210,0.14)'; ctx.fillRect(x, y, w, h);
    const px = wx => x + (wx / EV.WORLD_W) * w;
    const py = wy => y + (wy / EV.WORLD_H) * h;
    /* route */
    if (state.route && state.route.length > 1) {
      ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = full ? 5 : 3.4;
      ctx.setLineDash([2, full ? 13 : 9]); ctx.lineCap = 'round';
      ctx.beginPath();
      state.route.forEach(([rx, ry], i) => i === 0 ? ctx.moveTo(px(rx), py(ry)) : ctx.lineTo(px(rx), py(ry)));
      ctx.stroke(); ctx.setLineDash([]);
    }
    /* landmarks */
    for (const lm of EV.LANDMARKS) {
      ctx.fillStyle = '#fff6dd';
      ctx.beginPath(); ctx.arc(px(lm.x), py(lm.y), full ? 6 : 3.6, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#6e4a2c'; ctx.lineWidth = 1.8; ctx.stroke();
      if (full) {
        ctx.font = '700 17px Georgia, serif'; ctx.textBaseline = 'middle';
        const flip = px(lm.x) > x + w - 250;
        ctx.textAlign = flip ? 'right' : 'left';
        const lx = px(lm.x) + (flip ? -11 : 11);
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,40,30,0.8)';
        ctx.strokeText(lm.name, lx, py(lm.y));
        ctx.fillStyle = '#fff8e6'; ctx.fillText(lm.name, lx, py(lm.y));
      }
    }
    /* objective star */
    if (state.objective) {
      const pulse = 1 + Math.sin(state.t * 4) * 0.22;
      ctx.save();
      ctx.translate(px(state.objective.x), py(state.objective.y));
      ctx.rotate(Math.PI / 4); ctx.scale(pulse, pulse);
      ctx.fillStyle = '#ffd97a';
      const s = full ? 11 : 7.5;
      ctx.fillRect(-s, -s, s * 2, s * 2);
      ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 2.4; ctx.strokeRect(-s, -s, s * 2, s * 2);
      ctx.restore();
    }
    /* player arrow */
    ctx.save();
    ctx.translate(px(state.player.x), py(state.player.y));
    ctx.rotate(Math.atan2(state.player.dirY || 0.001, state.player.face || 1));
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    const s = full ? 13 : 9;
    ctx.moveTo(s, 0); ctx.lineTo(-s * 0.75, -s * 0.62); ctx.lineTo(-s * 0.35, 0);
    ctx.lineTo(-s * 0.75, s * 0.62); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2e5e8e'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.restore();
    ctx.restore();
    ctx.strokeStyle = 'rgba(232,200,122,0.95)'; ctx.lineWidth = full ? 4 : 3;
    rr(ctx, x, y, w, h, full ? 18 : 14); ctx.stroke();
  }

  function drawHud(ctx, state, viewW, viewH) {
    /* vitals panel */
    panel(ctx, 18, 16, 252, 96);
    for (let i = 0; i < 5; i++) heart(ctx, 42 + i * 27, 44, i < state.hearts);
    ctx.fillStyle = '#f2c94a';
    ctx.beginPath(); ctx.arc(44, 82, 11, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#b98d2e'; ctx.lineWidth = 2.4; ctx.stroke();
    label(ctx, '× ' + state.coins, 92, 83, 21, '#ffe9b8', 'left');
    if (state.quest <= 1 && (state.petals > 0 || state.quest === 1)) {
      ctx.fillStyle = '#f6a83c';
      ctx.beginPath(); ctx.arc(150, 82, 10, 0, 6.29); ctx.fill();
      label(ctx, '× ' + state.petals, 186, 83, 21, '#ffe9b8', 'left');
    }
    if (state.hasParcel) label(ctx, '✉ parcel', 252, 83, 17, '#d8f2ff', 'right');
    /* stamina */
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    rr(ctx, 188, 38, 66, 12, 6); ctx.fill();
    ctx.fillStyle = state.stamina > 0.25 ? '#8ac168' : '#e8574a';
    rr(ctx, 188, 38, 66 * EV.clamp(state.stamina, 0, 1), 12, 6); ctx.fill();
    label(ctx, 'stamina', 221, 27, 12, '#cfe8c0');
    /* quest tracker */
    const q = EV.QUESTS[state.quest];
    if (q) {
      const qw = 470, qx = viewW / 2 - qw / 2;
      panel(ctx, qx, 16, qw, 92);
      label(ctx, '◆ ' + q.title, viewW / 2, 40, 22, '#ffd97a');
      label(ctx, state.objectiveText, viewW / 2, 70, 18.5, '#fff8e6');
      if (state.objective) {
        const d = Math.round(EV.dist(state.player.x, state.player.y, state.objective.x, state.objective.y) / 10);
        label(ctx, d + ' m · follow the gold route', viewW / 2, 94, 14.5, '#bfe0c8');
      }
    }
    /* minimap + clock */
    drawMinimap(ctx, state, viewW - 258, 16, 240, 183, false);
    panel(ctx, viewW - 258, 207, 240, 40, 0.72);
    const hour = Math.floor(state.timeOfDay * 24);
    const mins = Math.floor((state.timeOfDay * 24 % 1) * 60);
    const clock = String(hour).padStart(2, '0') + ':' + String(mins).padStart(2, '0');
    label(ctx, (state.dusk > 0.55 ? '☾ ' : '☀ ') + clock + ' · ' + state.placeName,
      viewW - 138, 228, 16.5, '#ffe9b8');
    /* controls hint */
    panel(ctx, 18, viewH - 52, 560, 38, 0.62);
    label(ctx, 'WASD move · Shift sprint · E talk/use · F cart/boat · M map · P pause · N sound',
      298, viewH - 32, 15.5, '#e8f2e0');
    /* interact prompt */
    if (state.prompt && !state.dialogue) {
      ctx.font = '700 19px Georgia, serif';
      const tw = ctx.measureText(state.prompt).width;
      panel(ctx, viewW / 2 - tw / 2 - 24, viewH - 118, tw + 48, 44, 0.9);
      label(ctx, state.prompt, viewW / 2, viewH - 95, 19, '#fff8e6');
    }
    /* dialogue box */
    if (state.dialogue) {
      panel(ctx, viewW / 2 - 420, viewH - 176, 840, 128, 0.94);
      label(ctx, state.dialogue.name, viewW / 2 - 388, viewH - 148, 21, '#ffd97a', 'left');
      ctx.font = '19px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff8e6';
      wrapText(ctx, state.dialogue.text, viewW / 2 - 388, viewH - 114, 776, 26);
      label(ctx, 'E / click to continue ▸', viewW / 2 + 388, viewH - 66, 15, '#bfe0c8', 'right');
    }
    /* toast + banner */
    if (state.toast && state.toast.until > state.t) {
      ctx.font = '700 19px Georgia, serif';
      const tw = ctx.measureText(state.toast.text).width;
      panel(ctx, viewW / 2 - tw / 2 - 22, 122, tw + 44, 42, 0.9);
      label(ctx, state.toast.text, viewW / 2, 144, 19, '#ffe9b8');
    }
    if (state.banner && state.banner.until > state.t) {
      panel(ctx, viewW / 2 - 360, viewH * 0.24 - 50, 720, 100, 0.86);
      label(ctx, state.banner.title, viewW / 2, viewH * 0.24 - 13, 38, '#ffd97a');
      label(ctx, state.banner.sub, viewW / 2, viewH * 0.24 + 25, 19.5, '#fff8e6');
    }
    /* off-screen objective arrow */
    if (state.objective && state.mode === 'play') {
      const sx = state.objective.x - (state.camera.x - viewW / 2);
      const sy = state.objective.y - (state.camera.y - viewH / 2);
      if (sx < 30 || sx > viewW - 30 || sy < 30 || sy > viewH - 30) {
        const ax = EV.clamp(sx, 54, viewW - 54), ay = EV.clamp(sy, 140, viewH - 90);
        const ang = Math.atan2(sy - viewH / 2, sx - viewW / 2);
        ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
        ctx.fillStyle = '#ffd97a';
        ctx.beginPath();
        ctx.moveTo(20, 0); ctx.lineTo(-12, -13); ctx.lineTo(-5, 0); ctx.lineTo(-12, 13);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#8a5a10'; ctx.lineWidth = 2.4; ctx.stroke();
        ctx.restore();
      }
    }
  }
  function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = text.split(' ');
    let line = '', cy = y;
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, cy); line = word; cy += lineHeight;
      } else line = test;
    }
    if (line) ctx.fillText(line, x, cy);
  }

  function drawFullMap(ctx, state, viewW, viewH) {
    ctx.fillStyle = 'rgba(16,24,30,0.72)';
    ctx.fillRect(0, 0, viewW, viewH);
    const mh = Math.min(viewH - 190, (viewW - 120) * (EV.WORLD_H / EV.WORLD_W));
    const mw = mh * (EV.WORLD_W / EV.WORLD_H);
    const mx = viewW / 2 - mw / 2, my = viewH / 2 - mh / 2 + 18;
    ctx.fillStyle = '#f2e3bc';
    rr(ctx, mx - 18, my - 64, mw + 36, mh + 104, 22); ctx.fill();
    ctx.strokeStyle = '#8a6a42'; ctx.lineWidth = 4;
    rr(ctx, mx - 18, my - 64, mw + 36, mh + 104, 22); ctx.stroke();
    label(ctx, 'Map of Embervale — the Lantern Road', viewW / 2, my - 34, 30, '#5e3d24');
    drawMinimap(ctx, state, mx, my, mw, mh, true);
    label(ctx, '◆ gold route = your quest · white arrow = you · M / Esc to close',
      viewW / 2, my + mh + 24, 17, '#5e3d24');
  }

  function button(ctx, state, id, x, y, w, h, text, primary) {
    const hover = state.mouse.x >= x && state.mouse.x <= x + w &&
      state.mouse.y >= y && state.mouse.y <= y + h;
    ctx.fillStyle = primary ? (hover ? '#e8a83c' : '#d9942e') : (hover ? 'rgba(255,248,230,0.28)' : 'rgba(26,36,34,0.72)');
    rr(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 2.6;
    rr(ctx, x, y, w, h, 14); ctx.stroke();
    label(ctx, text, x + w / 2, y + h / 2 + 1, 23, primary ? '#3a2a10' : '#fff8e6');
    state.buttons.push({ id, x, y, w, h });
  }

  function drawTitle(ctx, state, viewW, viewH) {
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, 'rgba(18,30,48,0.42)');
    grad.addColorStop(0.55, 'rgba(18,30,48,0.08)');
    grad.addColorStop(1, 'rgba(18,30,48,0.55)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, viewW, viewH);
    label(ctx, 'EMBERVALE', viewW / 2, 118, 76, '#fff3d0');
    label(ctx, '— The Lantern Road —', viewW / 2, 178, 34, '#ffd97a');
    label(ctx, 'Cross a whole valley on foot, by cart and by boat. Light the beacons, ring the Sky Bell.',
      viewW / 2, 222, 20.5, '#eef6e4');
    button(ctx, state, 'play', viewW / 2 - 150, 262, 300, 62, '▶  Play', true);
    button(ctx, state, 'help', viewW / 2 - 150, 338, 300, 54, 'How to play', false);
    panel(ctx, viewW / 2 - 430, viewH - 128, 860, 96, 0.66);
    label(ctx, 'WASD / arrows or click to walk · Shift sprint · E talk & use · F drive cart / sail boat',
      viewW / 2, viewH - 96, 18.5, '#fff8e6');
    label(ctx, 'M map · P pause · N sound · H help — follow the gold route to your quest',
      viewW / 2, viewH - 62, 18.5, '#cfe8c0');
  }

  function drawHelp(ctx, state, viewW, viewH) {
    ctx.fillStyle = 'rgba(16,24,30,0.78)'; ctx.fillRect(0, 0, viewW, viewH);
    panel(ctx, viewW / 2 - 460, 70, 920, viewH - 140, 0.96);
    label(ctx, 'How to play Embervale', viewW / 2, 122, 36, '#ffd97a');
    const lines = [
      ['Goal', 'Finish the six Lantern Road quests: help Elder Mara, gather sunpetals,'],
      ['', 'carry a parcel to Gullreach Harbor, light three beacons, ring the Sky'],
      ['', 'Bell on Mount Cindrel, and come home for the festival.'],
      ['Move', 'WASD / arrow keys, or click / tap where to walk. Shift sprints (stamina).'],
      ['Interact', 'E talks to people, picks up quest items and lights beacons.'],
      ['Vehicles', 'F enters or leaves the village cart (fast on land) and the harbor'],
      ['', 'boat (sails the river, lake and sea). Cross the valley however you like.'],
      ['Map', 'M or Tab opens the full map. The gold dotted line is your route;'],
      ['', 'the minimap always shows landmarks and your objective.'],
      ['World', 'Coins and apples hide everywhere. Day turns to dusk and night;'],
      ['', 'lamps and fireflies come out, and the lighthouse beam sweeps the bay.'],
      ['Keys', 'P / Esc pause · N sound on/off · R restart · H this help'],
    ];
    lines.forEach(([head, text], i) => {
      const y = 182 + i * 36;
      if (head) label(ctx, head, viewW / 2 - 400, y, 20, '#ffd97a', 'left');
      label(ctx, text, viewW / 2 - 262, y, 19.5, '#fff8e6', 'left');
    });
    button(ctx, state, 'close-help', viewW / 2 - 130, viewH - 150, 260, 54, 'Back', true);
  }

  function drawPause(ctx, state, viewW, viewH) {
    ctx.fillStyle = 'rgba(16,24,30,0.66)'; ctx.fillRect(0, 0, viewW, viewH);
    label(ctx, 'Paused', viewW / 2, viewH / 2 - 130, 52, '#fff3d0');
    button(ctx, state, 'resume', viewW / 2 - 150, viewH / 2 - 70, 300, 58, 'Resume', true);
    button(ctx, state, 'help', viewW / 2 - 150, viewH / 2 + 2, 300, 54, 'How to play', false);
    button(ctx, state, 'restart', viewW / 2 - 150, viewH / 2 + 70, 300, 54, 'Restart quest', false);
  }

  function drawWin(ctx, state, viewW, viewH) {
    ctx.fillStyle = 'rgba(24,30,54,0.45)'; ctx.fillRect(0, 0, viewW, viewH);
    label(ctx, '✦ The Lantern Road is lit! ✦', viewW / 2, 150, 54, '#ffd97a');
    label(ctx, 'Every beacon burns, the Sky Bell has rung, and Emberhollow celebrates you.',
      viewW / 2, 202, 22, '#fff8e6');
    panel(ctx, viewW / 2 - 300, 238, 600, 118, 0.88);
    label(ctx, 'Quests complete: 6 / 6      Coins found: ' + state.coins, viewW / 2, 278, 22, '#ffe9b8');
    label(ctx, 'Beacons lit: 3 / 3      Time: ' + Math.floor(state.playSeconds / 60) + 'm ' +
      String(Math.floor(state.playSeconds % 60)).padStart(2, '0') + 's', viewW / 2, 316, 22, '#ffe9b8');
    button(ctx, state, 'roam', viewW / 2 - 170, 392, 340, 60, 'Keep exploring', true);
    button(ctx, state, 'restart', viewW / 2 - 170, 466, 340, 54, 'Play again', false);
  }

  function drawTouchControls(ctx, state, viewW, viewH) {
    if (!state.touchMode || state.mode !== 'play') return;
    ctx.fillStyle = 'rgba(26,36,34,0.45)';
    ctx.beginPath(); ctx.arc(112, viewH - 128, 62, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,122,0.8)'; ctx.lineWidth = 2.6; ctx.stroke();
    const jx = 112 + state.joy.x * 34, jy = viewH - 128 + state.joy.y * 34;
    ctx.fillStyle = 'rgba(255,248,230,0.85)';
    ctx.beginPath(); ctx.arc(jx, jy, 27, 0, 6.29); ctx.fill();
    for (const [text, x, y] of [['E', viewW - 86, viewH - 190], ['F', viewW - 86, viewH - 104], ['MAP', viewW - 178, viewH - 104]]) {
      ctx.fillStyle = 'rgba(26,36,34,0.55)';
      ctx.beginPath(); ctx.arc(x, y, 38, 0, 6.29); ctx.fill();
      ctx.strokeStyle = 'rgba(255,217,122,0.8)'; ctx.stroke();
      label(ctx, text, x, y + 1, text.length > 1 ? 17 : 24, '#fff8e6');
    }
  }

  return { makeTerrain, drawWorld, drawHud, drawFullMap, drawTitle, drawHelp, drawPause, drawWin, drawTouchControls };
})();
