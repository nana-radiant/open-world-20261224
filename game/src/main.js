'use strict';
/* Embervale — The Lantern Road: game state, input, movement, vehicles,
   the six-quest story, NPCs, day/night, and the main loop.
   Rendering lives in render.js, world data in world.js, sound in audio.js. */
EV.QUESTS = [
  { title: 'Quest 1 · A Word with Elder Mara' },
  { title: 'Quest 2 · Sunpetals for the Festival' },
  { title: 'Quest 3 · A Parcel for the Harbor' },
  { title: 'Quest 4 · Light the Three Beacons' },
  { title: 'Quest 5 · Ring the Sky Bell' },
  { title: 'Quest 6 · Home for the Festival' },
];
const NPC_LINES = {
  mara: 'The Lantern Road has gone dark, child. Help me relight it before the festival, and the whole valley will sing your name.',
  bram: 'Mind the gulls, they steal sandwiches. The boat is yours whenever the river calls — F to climb aboard.',
  pip: 'I ran to the lighthouse and back before breakfast! Bet the cart is still faster. It is by the plaza, press F!',
  sella: 'Fresh ember buns! If you find sunpetals by the windmill, Mara will want them for the festival garlands.',
  tomas: 'Wheat is high this year. The coast road runs past my fields all the way to Gullreach, if your feet are up to it.',
  wren: 'I keep the lamp trimmed and the beam turning. Light my beacon at dusk and every ship will find the bay.',
  odo: 'The shrine stones remember older roads. Light the beacon here and Bramblewood will glow like a lantern itself.',
  zara: 'Silk, spice, and maps of the Sunspill! The oasis is north of my stall — cool water under the palms, traveller.',
};

(function main() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const statusEl = document.getElementById('status');
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  const seed = parseInt(params.get('seed') || '20261224', 10) || 20261224;
  let viewW = 1280, viewH = 800, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.6);
    viewW = window.innerWidth; viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  /* ---- fresh game state --------------------------------------------------- */
  function newState() {
    const rng = EV.makeRng(seed + 31);
    const beacons = EV.BEACONS.map(b => ({ ...b, lit: false }));
    const npcs = EV.NPCS.map(n => ({
      ...n, face: 1, dirY: 1, walk: rng() * 6, moving: false,
      tx: n.x, ty: n.y, wait: rng() * 3, questMark: false,
    }));
    const clouds = [], birds = [], fireflies = [];
    for (let i = 0; i < 16; i++) clouds.push({ x: rng() * EV.WORLD_W, y: rng() * EV.WORLD_H, r: 170 + rng() * 240, v: 12 + rng() * 16 });
    for (let i = 0; i < 9; i++) birds.push({ x: rng() * EV.WORLD_W, y: 300 + rng() * 2200, p: rng() * 6.28, v: 55 + rng() * 45 });
    for (let i = 0; i < 70; i++) fireflies.push({ x: 200 + rng() * 3800, y: 200 + rng() * 2600, p: rng() * 6.28 });
    return {
      mode: 'title', returnMode: 'title', mapOpen: false, touchMode: false,
      t: 0, playSeconds: 0, timeOfDay: 9.6 / 24, dusk: 0,
      scenery: EV.buildScenery(seed), pickups: EV.buildPickups(seed), beacons, npcs,
      player: { x: 1080, y: 2190, face: 1, dirY: 1, walk: 0, moving: false,
        coat: '#2e7d8c', hat: '#e8574a', scarf: '#f2c94a' },
      cart: { x: 1130, y: 2370, angle: -0.25 },
      boat: { x: 3565, y: 2820, angle: 0.5 },
      vehicle: null, camera: { x: 1080, y: 2050 },
      quest: 0, petals: 0, coins: 0, hearts: 5, stamina: 1, hasParcel: false,
      objective: null, objectiveText: '', route: [], routeTimer: 0,
      dialogue: null, dialogueQueue: [], prompt: '', toast: null, banner: null,
      placeName: 'Emberhollow', mouse: { x: -99, y: -99 }, buttons: [],
      keys: {}, clickTarget: null, pendingInteract: null,
      joy: { x: 0, y: 0, id: null }, clouds, birds, fireflies, confetti: [],
      won: false, bellRung: false,
    };
  }
  let state = newState();
  EV.state = state;

  function toast(text, seconds) { state.toast = { text, until: state.t + (seconds || 3.4) }; }
  function banner(title, sub, seconds) { state.banner = { title, sub, until: state.t + (seconds || 4.2) }; }
  function say(name, text) { state.dialogueQueue.push({ name, text }); nextDialogue(); }
  function nextDialogue() {
    if (!state.dialogue && state.dialogueQueue.length) {
      state.dialogue = state.dialogueQueue.shift();
      EV.Audio.talk();
    }
  }
  function confettiBurst(x, y, count) {
    const cols = ['#f2c94a', '#e8574a', '#57a8c9', '#8ac168', '#e88bb0', '#b49ae0'];
    for (let i = 0; i < (count || 90); i++) {
      state.confetti.push({
        x: x + (Math.random() - 0.5) * 260, y: y - Math.random() * 190,
        vx: (Math.random() - 0.5) * 90, vy: 46 + Math.random() * 80,
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 7,
        color: cols[i % cols.length], life: 3.6 + Math.random() * 2,
      });
    }
  }

  /* ---- quest flow ---------------------------------------------------------- */
  function npcById(id) { return state.npcs.find(n => n.id === id); }
  function refreshObjective() {
    const p = state.player;
    let obj = null, text = '';
    for (const n of state.npcs) n.questMark = false;
    if (state.quest === 0) {
      const mara = npcById('mara'); mara.questMark = true;
      obj = { x: mara.x, y: mara.y }; text = 'Talk to Elder Mara in Emberhollow plaza';
    } else if (state.quest === 1) {
      let best = null, bd = 1e18;
      for (const petal of state.pickups.petals) {
        if (petal.taken) continue;
        const d = EV.dist(p.x, p.y, petal.x, petal.y);
        if (d < bd) { bd = d; best = petal; }
      }
      obj = best ? { x: best.x, y: best.y } : { x: 620, y: 1420 };
      text = 'Gather sunpetals by Petal Windmill · ' + state.petals + ' / 5';
    } else if (state.quest === 2 && !state.hasParcel) {
      const mara = npcById('mara'); mara.questMark = true;
      obj = { x: mara.x, y: mara.y }; text = 'Bring the sunpetals back to Elder Mara';
    } else if (state.quest === 2) {
      const bram = npcById('bram'); bram.questMark = true;
      obj = { x: bram.x, y: bram.y };
      text = 'Deliver the parcel to Fisher Bram at Gullreach Harbor';
    } else if (state.quest === 3) {
      let best = null, bd = 1e18;
      for (const b of state.beacons) {
        if (b.lit) continue;
        const d = EV.dist(p.x, p.y, b.x, b.y);
        if (d < bd) { bd = d; best = b; }
      }
      obj = best ? { x: best.x, y: best.y } : null;
      const lit = state.beacons.filter(b => b.lit).length;
      text = 'Light the beacons: windmill, shrine, lighthouse · ' + lit + ' / 3';
    } else if (state.quest === 4) {
      obj = { x: 3420, y: 560 }; text = 'Climb Mount Cindrel and ring the Sky Bell (E)';
    } else if (state.quest === 5) {
      const mara = npcById('mara'); mara.questMark = true;
      obj = { x: mara.x, y: mara.y }; text = 'Return to Elder Mara in Emberhollow';
    } else {
      text = 'The valley is yours — explore Embervale freely';
    }
    state.objective = obj;
    state.objectiveText = text;
    state.routeTimer = 0;
    if (statusEl) statusEl.textContent = text;
  }
  function advanceQuest() {
    state.quest++;
    EV.Audio.fanfare();
    refreshObjective();
  }
  function completeGame() {
    state.won = true;
    state.quest = 6;
    state.mode = 'win';
    refreshObjective();
    confettiBurst(state.player.x, state.player.y - 60, 170);
    EV.Audio.fanfare();
  }

  /* ---- interaction ---------------------------------------------------------- */
  function nearestInteractable() {
    const p = state.player;
    let best = null, bd = 108;
    for (const npc of state.npcs) {
      const d = EV.dist(p.x, p.y, npc.x, npc.y);
      if (d < bd) { bd = d; best = { kind: 'npc', npc, prompt: 'E — Talk to ' + npc.name }; }
    }
    for (const b of state.beacons) {
      if (b.lit) continue;
      const d = EV.dist(p.x, p.y, b.x, b.y);
      if (d < bd) { bd = d; best = { kind: 'beacon', beacon: b, prompt: 'E — Light the ' + b.name }; }
    }
    const bellD = EV.dist(p.x, p.y, 3420, 560);
    if (bellD < bd) best = { kind: 'bell', prompt: 'E — Ring the Sky Bell' };
    for (const sign of EV.SIGNS) {
      const d = EV.dist(p.x, p.y, sign.x, sign.y);
      if (d < bd) { bd = d; best = { kind: 'sign', sign, prompt: 'E — Read the signpost' }; }
    }
    return best;
  }
  function talkTo(npc) {
    if (npc.id === 'mara' && state.quest === 0) {
      say('Elder Mara', NPC_LINES.mara);
      say('Elder Mara', 'First, gather five sunpetals from the meadow by Petal Windmill, west of here. Follow the gold route on your map.');
      advanceQuest();
      banner('Quest 2 · Sunpetals', 'Gather 5 sunpetals by Petal Windmill');
    } else if (npc.id === 'mara' && state.quest === 2 && !state.hasParcel) {
      state.hasParcel = true;
      say('Elder Mara', 'Beautiful garlands these will make! Now take this parcel of festival lanterns to Fisher Bram at Gullreach Harbor, far south-east.');
      say('Elder Mara', 'The village cart by the plaza is yours — press F to drive. Cross Sarn Bridge and follow the road through the Sunspill desert.');
      refreshObjective();
      banner('Parcel received', 'Deliver it to Fisher Bram at Gullreach Harbor');
    } else if (npc.id === 'mara' && state.quest === 5) {
      say('Elder Mara', 'You did it! Every beacon burns and the Sky Bell still echoes. Embervale is lit from shrine to shore because of you.');
      state.dialogueQueue.push({ name: 'Elder Mara', text: 'Come — the festival begins, and the first lantern is yours to hang.', final: true });
      nextDialogue();
    } else if (npc.id === 'bram' && state.quest === 2 && state.hasParcel) {
      state.hasParcel = false;
      say('Fisher Bram', 'The festival lanterns! Just in time — the harbor will glow tonight. Mara always knows who to trust.');
      say('Fisher Bram', 'Now the old beacons: windmill, Bramblewood shrine, and our lighthouse. Light all three, then ring the Sky Bell on Mount Cindrel.');
      advanceQuest();
      banner('Quest 4 · Three Beacons', 'Light the windmill, shrine and lighthouse beacons');
    } else {
      say(npc.name, NPC_LINES[npc.id] || 'Fine day in Embervale, is it not?');
    }
  }
  function interact() {
    if (state.dialogue) {
      const done = state.dialogue;
      state.dialogue = null;
      if (done.final) { completeGame(); return; }
      nextDialogue();
      return;
    }
    const target = nearestInteractable();
    if (!target) return;
    if (target.kind === 'npc') talkTo(target.npc);
    else if (target.kind === 'sign') say('Signpost', target.sign.text.replace('\n', ' · '));
    else if (target.kind === 'beacon') {
      target.beacon.lit = true;
      EV.Audio.pickup();
      confettiBurst(target.beacon.x, target.beacon.y - 70, 46);
      const lit = state.beacons.filter(b => b.lit).length;
      toast(target.beacon.name + ' lit! · ' + lit + ' / 3 beacons');
      if (state.quest === 3 && lit >= 3) {
        advanceQuest();
        banner('Quest 5 · The Sky Bell', 'Climb Mount Cindrel, north-east past Lake Miren');
      } else refreshObjective();
    } else if (target.kind === 'bell') {
      if (state.quest === 4) {
        state.bellRung = true;
        EV.Audio.bell();
        confettiBurst(3420, 470, 130);
        advanceQuest();
        banner('The Sky Bell rings!', 'Quest 6 · Return to Elder Mara in Emberhollow');
      } else if (state.quest < 4) {
        toast('The Sky Bell waits until the three beacons burn.');
        EV.Audio.bell();
      } else {
        EV.Audio.bell();
        toast('The bell echoes across the whole valley.');
      }
    }
  }
  function toggleVehicle() {
    const p = state.player;
    if (state.vehicle === 'cart') {
      state.vehicle = null;
      p.x = state.cart.x - 64; p.y = state.cart.y + 34;
      toast('You hop off the cart.');
      return;
    }
    if (state.vehicle === 'boat') {
      for (let r = 60; r <= 220; r += 32) {
        for (let a = 0; a < 6.28; a += 0.45) {
          const x = state.boat.x + Math.cos(a) * r, y = state.boat.y + Math.sin(a) * r;
          if (!EV.isWater(x, y) && !collides(x, y, 18)) {
            state.vehicle = null; p.x = x; p.y = y;
            toast('You step ashore.');
            return;
          }
        }
      }
      toast('Too far from shore to step off — sail closer to land.');
      return;
    }
    if (EV.dist(p.x, p.y, state.cart.x, state.cart.y) < 130) {
      state.vehicle = 'cart';
      p.x = state.cart.x; p.y = state.cart.y;
      toast('Driving the village cart · F to hop off');
      EV.Audio.blip();
    } else if (EV.dist(p.x, p.y, state.boat.x, state.boat.y) < 150) {
      state.vehicle = 'boat';
      p.x = state.boat.x; p.y = state.boat.y;
      toast('Sailing the harbor boat · F to step ashore');
      EV.Audio.splash();
    }
  }

  /* ---- movement and collision ---------------------------------------------- */
  function collides(x, y, radius) {
    if (x < 76 || y < 76 || x > EV.WORLD_W - 76 || y > EV.WORLD_H - 76) return true;
    for (const b of EV.BUILDINGS) {
      if (Math.abs(x - b.x) < b.w / 2 + radius && Math.abs(y - b.y) < b.h / 2 + radius - 6) return true;
    }
    if (EV.dist(x, y, 1080, 2050) < 62 + radius) return true; /* fountain */
    for (const tree of state.scenery.trees) {
      if (Math.abs(tree.x - x) > 40 || Math.abs(tree.y - y) > 40) continue;
      if (tree.kind !== 'cactus' && EV.dist(x, y, tree.x, tree.y) < 13 + radius * 0.55) return true;
    }
    return false;
  }
  function tryMove(entity, dx, dy, radius, medium) {
    const nx = entity.x + dx, ny = entity.y + dy;
    const ok = (x, y) => {
      if (medium === 'boat') return EV.isWater(x, y) || EV.onBridge(x, y) === false && EV.isWater(x, y);
      if (EV.isWater(x, y)) return false;
      return !collides(x, y, radius);
    };
    if (ok(nx, ny)) { entity.x = nx; entity.y = ny; return true; }
    if (ok(nx, entity.y)) { entity.x = nx; return true; }
    if (ok(entity.x, ny)) { entity.y = ny; return true; }
    return false;
  }
  function inputVector() {
    const k = state.keys;
    let x = (k['arrowright'] || k['d'] ? 1 : 0) - (k['arrowleft'] || k['a'] ? 1 : 0);
    let y = (k['arrowdown'] || k['s'] ? 1 : 0) - (k['arrowup'] || k['w'] ? 1 : 0);
    if (state.joy.id !== null && (Math.abs(state.joy.x) > 0.18 || Math.abs(state.joy.y) > 0.18)) {
      x = state.joy.x; y = state.joy.y;
    }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y, active: len > 0.05 };
  }
  function updatePlayer(dt) {
    const p = state.player;
    const input = inputVector();
    let vx = 0, vy = 0, speed = 0;
    if (input.active) {
      state.clickTarget = null; state.pendingInteract = null;
      vx = input.x; vy = input.y;
    } else if (state.clickTarget) {
      const dx = state.clickTarget.x - p.x, dy = state.clickTarget.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 16) {
        state.clickTarget = null;
        if (state.pendingInteract) { interact(); state.pendingInteract = null; }
      } else { vx = dx / d; vy = dy / d; }
    }
    const sprinting = (state.keys['shift']) && state.stamina > 0.02 && !state.vehicle;
    if (state.vehicle === 'cart') speed = 545;
    else if (state.vehicle === 'boat') speed = 455;
    else speed = sprinting ? 408 : 268;
    if (state.vehicle) {
      const v = state.vehicle === 'cart' ? state.cart : state.boat;
      if (vx || vy) {
        const targetAngle = Math.atan2(vy, vx);
        let diff = targetAngle - v.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        v.angle += EV.clamp(diff, -3.4 * dt, 3.4 * dt);
        tryMove(v, Math.cos(v.angle) * speed * dt, Math.sin(v.angle) * speed * dt,
          state.vehicle === 'cart' ? 30 : 26, state.vehicle);
        p.face = Math.cos(v.angle) >= 0 ? 1 : -1;
        p.dirY = Math.sin(v.angle) >= 0 ? 1 : -1;
      }
      p.x = v.x; p.y = v.y;
      p.moving = !!(vx || vy);
      state.stamina = Math.min(1, state.stamina + dt * 0.16);
    } else if (vx || vy) {
      const moved = tryMove(p, vx * speed * dt, vy * speed * dt, 17, 'foot');
      p.moving = moved;
      if (Math.abs(vx) > 0.12) p.face = vx > 0 ? 1 : -1;
      if (Math.abs(vy) > 0.12) p.dirY = vy > 0 ? 1 : -1;
      p.walk += dt * (sprinting ? 1.55 : 1.05);
      if (sprinting) state.stamina = Math.max(0, state.stamina - dt * 0.24);
      else state.stamina = Math.min(1, state.stamina + dt * 0.13);
    } else {
      p.moving = false;
      p.walk += dt * 0.22;
      state.stamina = Math.min(1, state.stamina + dt * 0.2);
    }
    /* pickups */
    for (const list of [state.pickups.coins, state.pickups.petals, state.pickups.apples]) {
      for (const item of list) {
        if (item.taken || EV.dist(p.x, p.y, item.x, item.y) > 48) continue;
        item.taken = true;
        if (item.kind === 'coin') { state.coins++; EV.Audio.coin(); toast('Coin found · ' + state.coins + ' coins'); }
        if (item.kind === 'apple') {
          state.hearts = Math.min(5, state.hearts + 1);
          state.stamina = 1; EV.Audio.pickup(); toast('Crisp apple · stamina restored');
        }
        if (item.kind === 'petal') {
          state.petals++; EV.Audio.pickup();
          toast('Sunpetal gathered · ' + state.petals + ' / 5');
          if (state.quest === 1 && state.petals >= 5) {
            advanceQuest();
            banner('Five sunpetals!', 'Bring them back to Elder Mara in Emberhollow');
          } else if (state.quest === 1) refreshObjective();
        }
      }
    }
  }
  function updateNpcs(dt) {
    for (const npc of state.npcs) {
      npc.wait -= dt;
      const d = EV.dist(npc.x, npc.y, npc.tx, npc.ty);
      if (d < 12) {
        npc.moving = false;
        if (npc.wait <= 0) {
          const a = Math.random() * 6.28, r = Math.random() * npc.wander;
          npc.tx = npc.home[0] + Math.cos(a) * r;
          npc.ty = npc.home[1] + Math.sin(a) * r * 0.7;
          npc.wait = 1.6 + Math.random() * 3.4;
        }
      } else if (npc.wait <= 0 || d > 20) {
        const vx = (npc.tx - npc.x) / d, vy = (npc.ty - npc.y) / d;
        npc.x += vx * 62 * dt; npc.y += vy * 62 * dt;
        npc.moving = true;
        npc.walk += dt * 0.85;
        if (Math.abs(vx) > 0.15) npc.face = vx > 0 ? 1 : -1;
        if (Math.abs(vy) > 0.15) npc.dirY = vy > 0 ? 1 : -1;
      }
    }
  }
  function duskAmount(timeOfDay) {
    const h = timeOfDay * 24;
    if (h >= 7 && h < 16.8) return 0;
    if (h >= 16.8 && h < 19) return (h - 16.8) / 2.2 * 0.68;
    if (h >= 19 && h < 20.4) return 0.68 + (h - 19) / 1.4 * 0.32;
    if (h >= 20.4 || h < 5.2) return 1;
    if (h >= 5.2 && h < 7) return 1 - (h - 5.2) / 1.8;
    return 0;
  }
  function updateWorld(dt) {
    state.t += dt;
    if (state.mode === 'play') {
      state.playSeconds += dt;
      state.timeOfDay = (state.timeOfDay + dt / 300) % 1;
    }
    state.dusk = duskAmount(state.timeOfDay);
    for (const c of state.clouds) {
      c.x += c.v * dt;
      if (c.x > EV.WORLD_W + 480) c.x = -480;
    }
    for (const bird of state.birds) {
      bird.x += bird.v * dt;
      bird.y += Math.sin(state.t * 0.9 + bird.p) * 14 * dt;
      if (bird.x > EV.WORLD_W + 80) { bird.x = -80; bird.y = 260 + Math.random() * 2300; }
    }
    for (const fly of state.fireflies) {
      fly.x += Math.sin(state.t * 0.7 + fly.p) * 22 * dt;
      fly.y += Math.cos(state.t * 0.55 + fly.p * 1.7) * 17 * dt;
    }
    state.confetti = state.confetti.filter(piece => {
      piece.x += piece.vx * dt; piece.y += piece.vy * dt;
      piece.rot += piece.vr * dt; piece.life -= dt;
      return piece.life > 0;
    });
    if (state.mode === 'title') {
      const a = state.t * 0.045;
      state.camera.x = 1080 + Math.cos(a) * 330;
      state.camera.y = 2020 + Math.sin(a) * 190;
    } else if (shot) {
      /* staged screenshot scene: camera stays where stageShot put it */
    } else {
      const tx = EV.clamp(state.player.x, viewW / 2 - 120, EV.WORLD_W - viewW / 2 + 120);
      const ty = EV.clamp(state.player.y, viewH / 2 - 90, EV.WORLD_H - viewH / 2 + 90);
      const k = 1 - Math.pow(0.0018, dt);
      state.camera.x += (tx - state.camera.x) * k;
      state.camera.y += (ty - state.camera.y) * k;
    }
    /* place name: nearest landmark, else biome */
    let place = null, bd = 430;
    for (const lm of EV.LANDMARKS) {
      const d = EV.dist(state.player.x, state.player.y, lm.x, lm.y);
      if (d < bd) { bd = d; place = lm.name; }
    }
    if (!place) {
      place = { meadow: 'Embervale Meadow', forest: 'Bramblewood', desert: 'Sunspill Desert',
        snow: 'Mount Cindrel', mountain: 'Cindrel Slopes', farmland: 'Hollowbrook Fields',
        coast: 'Gullreach Coast', village: 'Emberhollow', water: 'Open Water' }[EV.biomeAt(state.player.x, state.player.y)] || 'Embervale';
    }
    state.placeName = place;
    /* route refresh */
    state.routeTimer -= dt;
    if (state.routeTimer <= 0 && state.objective) {
      state.routeTimer = 0.6;
      state.route = state.vehicle === 'boat'
        ? [[state.player.x, state.player.y], [state.objective.x, state.objective.y]]
        : EV.findRoute(state.player.x, state.player.y, state.objective.x, state.objective.y);
    }
    const target = state.mode === 'play' && !state.vehicle && !shot ? nearestInteractable() : null;
    state.prompt = target ? target.prompt
      : (state.mode === 'play' && !state.vehicle &&
         EV.dist(state.player.x, state.player.y, state.cart.x, state.cart.y) < 130)
        ? 'F — Drive the village cart'
        : (state.mode === 'play' && !state.vehicle &&
           EV.dist(state.player.x, state.player.y, state.boat.x, state.boat.y) < 150)
          ? 'F — Sail the harbor boat' : '';
  }

  /* ---- input ---------------------------------------------------------------- */
  function startGame() {
    EV.Audio.start();
    state.mode = 'play';
    refreshObjective();
    banner('Embervale — The Lantern Road', 'Talk to Elder Mara in the plaza');
  }
  function restartGame() {
    const mode = 'play';
    state = newState();
    EV.state = state;
    state.mode = mode;
    EV.Audio.start();
    refreshObjective();
    banner('A new morning in Embervale', 'Talk to Elder Mara in the plaza');
  }
  window.addEventListener('keydown', event => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab', ' '].includes(key)) event.preventDefault();
    state.keys[key === ' ' ? 'space' : key] = true;
    EV.Audio.start();
    if (key === 'n') { toast(EV.Audio.toggleMute() ? 'Sound off' : 'Sound on'); return; }
    if (state.mode === 'title') {
      if (key === 'enter' || key === ' ') startGame();
      if (key === 'h') { state.returnMode = 'title'; state.mode = 'help'; }
      return;
    }
    if (state.mode === 'help') {
      if (key === 'escape' || key === 'h' || key === 'enter') state.mode = state.returnMode;
      return;
    }
    if (state.mode === 'pause') {
      if (key === 'p' || key === 'escape') state.mode = 'play';
      if (key === 'r') restartGame();
      return;
    }
    if (state.mode === 'win') {
      if (key === 'enter' || key === 'escape') state.mode = 'play';
      if (key === 'r') restartGame();
      return;
    }
    /* play mode */
    if (key === 'm' || key === 'tab') state.mapOpen = !state.mapOpen;
    else if (key === 'escape' && state.mapOpen) state.mapOpen = false;
    else if (key === 'p' || key === 'escape') state.mode = 'pause';
    else if (key === 'h') { state.returnMode = 'play'; state.mode = 'help'; }
    else if (key === 'r' && state.keys['shift']) restartGame();
    else if (key === 'e' || key === ' ') interact();
    else if (key === 'f') toggleVehicle();
  });
  window.addEventListener('keyup', event => {
    state.keys[event.key.toLowerCase()] = false;
  });
  canvas.addEventListener('mousemove', event => {
    state.mouse.x = event.clientX; state.mouse.y = event.clientY;
  });
  canvas.addEventListener('mousedown', event => {
    EV.Audio.start();
    handleTap(event.clientX, event.clientY);
  });
  function handleTap(mx, my) {
    for (const b of state.buttons) {
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        EV.Audio.blip();
        if (b.id === 'play') startGame();
        else if (b.id === 'help') { state.returnMode = state.mode === 'pause' ? 'pause' : state.mode; state.mode = 'help'; }
        else if (b.id === 'close-help') state.mode = state.returnMode;
        else if (b.id === 'resume') state.mode = 'play';
        else if (b.id === 'restart') restartGame();
        else if (b.id === 'roam') state.mode = 'play';
        return;
      }
    }
    if (state.mode !== 'play') return;
    if (state.dialogue) { interact(); return; }
    if (state.mapOpen) { state.mapOpen = false; return; }
    const wx = mx + state.camera.x - viewW / 2;
    const wy = my + state.camera.y - viewH / 2;
    state.clickTarget = { x: EV.clamp(wx, 80, EV.WORLD_W - 80), y: EV.clamp(wy, 80, EV.WORLD_H - 80) };
    state.pendingInteract = null;
    for (const npc of state.npcs) {
      if (EV.dist(wx, wy, npc.x, npc.y) < 70) {
        state.clickTarget = { x: npc.x, y: npc.y + 46 };
        state.pendingInteract = npc.id;
      }
    }
  }
  canvas.addEventListener('touchstart', event => {
    state.touchMode = true;
    EV.Audio.start();
    for (const touch of event.changedTouches) {
      const x = touch.clientX, y = touch.clientY;
      if (state.mode !== 'play') { handleTap(x, y); continue; }
      if (Math.hypot(x - 112, y - (viewH - 128)) < 86) {
        state.joy.id = touch.identifier;
        state.joy.x = (x - 112) / 52; state.joy.y = (y - (viewH - 128)) / 52;
      } else if (Math.hypot(x - (viewW - 86), y - (viewH - 190)) < 46) interact();
      else if (Math.hypot(x - (viewW - 86), y - (viewH - 104)) < 46) toggleVehicle();
      else if (Math.hypot(x - (viewW - 178), y - (viewH - 104)) < 46) state.mapOpen = !state.mapOpen;
      else handleTap(x, y);
    }
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchmove', event => {
    for (const touch of event.changedTouches) {
      if (touch.identifier === state.joy.id) {
        state.joy.x = EV.clamp((touch.clientX - 112) / 52, -1, 1);
        state.joy.y = EV.clamp((touch.clientY - (viewH - 128)) / 52, -1, 1);
      }
    }
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('touchend', event => {
    for (const touch of event.changedTouches) {
      if (touch.identifier === state.joy.id) { state.joy.id = null; state.joy.x = 0; state.joy.y = 0; }
    }
  });

  /* ---- staged screenshot scenes (?shot=1..4&seed=1) -------------------------- */
  function stageShot(n) {
    state.mode = 'play';
    state.t = 12;
    if (n === 1) {
      state.quest = 1; state.petals = 2; state.coins = 7;
      state.timeOfDay = 10.1 / 24;
      state.player.x = 985; state.player.y = 2175;
      state.player.face = 1; state.player.dirY = 1; state.player.moving = true;
      state.camera.x = 1080; state.camera.y = 2090;
      npcById('mara').x = 1090; npcById('mara').y = 2255;
      npcById('pip').x = 905; npcById('pip').y = 2045;
      npcById('sella').x = 1365; npcById('sella').y = 2135;
    } else if (n === 2) {
      state.quest = 2; state.petals = 5; state.coins = 14; state.hasParcel = true;
      state.timeOfDay = 11.2 / 24;
      state.player.x = 1560; state.player.y = 2050;
      state.camera.x = 1560; state.camera.y = 2050;
      state.mapOpen = true;
    } else if (n === 3) {
      state.quest = 2; state.petals = 5; state.coins = 19; state.hasParcel = true;
      state.timeOfDay = 15.4 / 24;
      state.vehicle = 'cart';
      state.cart.x = 2235; state.cart.y = 2060; state.cart.angle = 0;
      state.player.x = 2235; state.player.y = 2060;
      state.player.face = 1; state.player.dirY = 1;
      state.camera.x = 2280; state.camera.y = 1990;
    } else if (n === 4) {
      state.quest = 5; state.petals = 5; state.coins = 31; state.bellRung = true;
      state.timeOfDay = 19.05 / 24;
      for (const b of state.beacons) b.lit = true;
      state.player.x = 3420; state.player.y = 700;
      state.player.face = 1; state.player.dirY = 1;
      state.camera.x = 3420; state.camera.y = 640;
      banner('The Sky Bell rings!', 'All three beacons burn — return to Elder Mara', 30);
      confettiBurst(3420, 500, 120);
      for (const piece of state.confetti) piece.y -= 40;
    }
    state.dusk = duskAmount(state.timeOfDay);
    refreshObjective();
    if (n === 1) state.objective = { x: 700, y: 1520 };
    state.route = state.objective
      ? EV.findRoute(state.player.x, state.player.y, state.objective.x, state.objective.y) : [];
    state.routeTimer = 999;
    if (n === 1) state.toast = null;
  }
  if (shot) stageShot(parseInt(shot, 10) || 1);
  else refreshObjective();

  /* ---- main loop -------------------------------------------------------------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (state.mode === 'play' && !state.mapOpen && !shot) {
      updatePlayer(dt);
      updateNpcs(dt);
    }
    updateWorld(dt);
    state.buttons = [];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    EV.Render.drawWorld(ctx, state, viewW, viewH);
    if (state.mode === 'title') EV.Render.drawTitle(ctx, state, viewW, viewH);
    else if (state.mode === 'help') EV.Render.drawHelp(ctx, state, viewW, viewH);
    else {
      EV.Render.drawHud(ctx, state, viewW, viewH);
      if (state.mapOpen) EV.Render.drawFullMap(ctx, state, viewW, viewH);
      if (state.mode === 'pause') EV.Render.drawPause(ctx, state, viewW, viewH);
      if (state.mode === 'win') EV.Render.drawWin(ctx, state, viewW, viewH);
      EV.Render.drawTouchControls(ctx, state, viewW, viewH);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
