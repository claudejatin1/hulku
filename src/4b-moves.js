/* ---------- movement and abilities ---------- */
const input = { x: 0, y: 0, jump: false, jumpHeld: false, run: false, punch: false, punchHeld: false, smash: false, grab: false, roar: false };
const view = { yaw: 0.6, pitch: 0.2, dist: 24, look: 9, fov: 60 };
const fwd = (yaw, len = 1) => new THREE.Vector3(Math.sin(yaw) * len, 0, Math.cos(yaw) * len);
const rageK = () => (G.raging > 0 ? 1 : 0);
const WR = 2.1; // shoulder radius used against walls

function wallAt(x, y, z) { for (const oy of [1.8, 4.8, 7.3]) for (let i = 0; i < 6; i++) { const a = i * 1.047, h = solidAt(x + Math.cos(a) * WR, y + oy, z + Math.sin(a) * WR); if (h) return h; } return null; }
function footing(x, y, z) { let g = floorAt(x, y + 1.6, z); for (let i = 0; i < 4; i++) g = Math.max(g, floorAt(x + [1.3, -1.3, 0, 0][i], y + 1.6, z + [0, 0, 1.3, -1.3][i])); return g; }

function startAct(name) { hero.act = name; hero.actT = 0; hero.done = false; }
function updateHero(dt) {
  const h = hero, R = rageK(); for (const k in h.cd) h.cd[k] = Math.max(0, h.cd[k] - dt); h.comboT -= dt; h.land = Math.max(0, h.land - dt); h.wall = Math.max(0, h.wall - dt);
  // direction relative to camera
  let mx = input.x, my = input.y; const mag = Math.min(1, Math.hypot(mx, my)); const moving = mag > 0.12;
  const run = input.run && moving && !h.held; h.run = run; let want = moving ? (run ? 46 : 19) * mag * (1 + 0.28 * R) : 0; if (h.held) want *= 0.85; const busy = h.act === 'smash' || h.act === 'roar' || h.act === 'grab'; if (busy && h.ground) want *= 0.12;
  if (moving) { const wy = view.yaw + Math.atan2(-mx, my); h.wishYaw = wy; if (h.act !== 'punch') h.yaw += angDiff(h.yaw, wy) * Math.min(1, dt * (h.ground ? 11 : 5)); }
  const wx = moving ? Math.sin(h.wishYaw) * want : 0, wz = moving ? Math.cos(h.wishYaw) * want : 0, acc = h.ground ? (moving ? 7 : 9) : moving ? 2.6 : 0.5;
  h.v.x = damp(h.v.x, wx, acc, dt); h.v.z = damp(h.v.z, wz, acc, dt);

  // SKYBREAKER LEAP: tap for a hop over a house, hold to clear a skyscraper
  if (input.jump) { input.jump = false; h.buf = 0.14; } h.buf = (h.buf || 0) - dt; h.coyote = h.ground ? 0.12 : (h.coyote || 0) - dt;
  if (h.buf > 0 && !busy && (h.coyote > 0 || h.wall > 0)) {
    h.buf = 0; h.coyote = 0; if (h.wall > 0 && !h.ground) { h.v.x += h.wn.x * 10; h.v.z += h.wn.z * 10; }
    h.v.y = 46 * (1 + 0.2 * R); h.jumpT = 0.52; h.ground = false; h.from = h.p.y; h.fallTop = h.p.y; Sound.jump(); crackGround(h.p.x, h.p.y, h.p.z, 11); addShake(0.25);
    for (let i = 0; i < 12; i++) { const a = rand(6.28); dust(h.p.x, h.p.y + 0.6, h.p.z, Math.cos(a) * 17, rand(1, 6), Math.sin(a) * 17, rand(5, 9), rand(0.6, 1.2)); }
  }
  if (h.jumpT > 0) { h.jumpT -= dt; if (input.jumpHeld && !h.dive) { h.v.y += 92 * (1 + 0.25 * R) * dt; if (Math.random() < 0.6) dust(h.p.x, h.p.y, h.p.z, 0, -8, 0, 5, 0.7); } else h.jumpT = 0; }
  if (!h.ground) h.v.y -= (h.dive ? 120 : 54) * dt; h.v.y = Math.max(h.v.y, -115);

  // horizontal move, one axis at a time, against breakable walls
  const step = (ax) => {
    const d = h.v[ax] * dt; if (!d) return; h.p[ax] += d; const w = wallAt(h.p.x, h.p.y, h.p.z); if (!w) return;
    const sp = Math.hypot(h.v.x, h.v.z);
    if ((run || sp > 30) && sp > 20) { // STAMPEDE straight through
      const dir = fwd(Math.atan2(h.v.x, h.v.z)); const n = hitBuildings(new THREE.Vector3(h.p.x + dir.x * 2, h.p.y + 4.4, h.p.z + dir.z * 2), 4.6, 1.25 + R, dir); h.v.x *= 0.86; h.v.z *= 0.86; addShake(0.35); if (n) { Sound.crumble(h.p.x, h.p.z); hitStop(0.02); if (!wallAt(h.p.x, h.p.y, h.p.z)) return; }
    }
    h.p[ax] -= d; const b = w.b || _hit.b; h.wn = new THREE.Vector3(ax === 'x' ? -Math.sign(d) : 0, 0, ax === 'z' ? -Math.sign(d) : 0); if (!h.ground) h.wall = 0.25; h.v[ax] *= 0.2;
  };
  step('x'); step('z');
  const L = HALF + 9; if (Math.abs(h.p.x) > L) { h.p.x = Math.sign(h.p.x) * L; h.v.x = 0; } if (Math.abs(h.p.z) > L) { h.p.z = Math.sign(h.p.z) * L; h.v.z = 0; }
  if (solidAt(h.p.x, h.p.y + 3, h.p.z)) hitBuildings(new THREE.Vector3(h.p.x, h.p.y + 4, h.p.z), 4, 3, null); // never stuck inside a building

  // vertical
  h.p.y += h.v.y * dt; h.fallTop = Math.max(h.fallTop, h.p.y);
  if (h.v.y > 0 && solidAt(h.p.x, h.p.y + 7.6, h.p.z)) { hitBuildings(new THREE.Vector3(h.p.x, h.p.y + 9, h.p.z), 4, 2, new THREE.Vector3(0, 1, 0)); Sound.crumble(h.p.x, h.p.z); h.v.y *= 0.75; }
  const prev = h.p.y - h.v.y * dt, g = footing(h.p.x, Math.max(prev, h.p.y), h.p.z);
  if (h.v.y <= 0 && h.p.y <= g + (h.ground ? 0.9 : 0)) { h.p.y = g; if (!h.ground) landed(g); h.ground = true; h.v.y = 0; h.fallTop = g; }
  else if (h.ground && h.p.y > g + 0.9) { h.ground = false; h.fallTop = h.p.y; }
  h.speed = Math.hypot(h.v.x, h.v.z);

  // trample
  if (h.ground || h.p.y < 3) {
    const rr = 3.1 * h.scale, big = h.speed > 25;
    for (const o of props) if (o.st === 0) { const dx = o.p.x - h.p.x, dz = o.p.z - h.p.z; if (dx * dx + dz * dz < rr * rr) { knockProp(o, h.v.x * 0.9 + dx * 2, rand(7, 14) + h.speed * 0.2, h.v.z * 0.9 + dz * 2); if (big) addShake(0.08); } }
    for (const c of cars) if (c.st < 3 || c.st === 4) { const p = c.b.position, dx = p.x - h.p.x, dz = p.z - h.p.z, q = rr + 1.3; if (p.y < h.p.y + 7 && dx * dx + dz * dz < q * q && (c.bump || 0) < G.time) { const d = Math.hypot(dx, dz) || 1; c.bump = G.time + 0.35; if (h.speed > 6) { hurtCar(c, big ? 1.4 : 0.5, h.v.x * 1.15 + (dx / d) * 9, big ? rand(11, 19) : 5, h.v.z * 1.15 + (dz / d) * 9); if (big) { addShake(0.2); Sound.punch(0.6); } } else if (c.st === 0) c.sp = 0; } }
    for (const o of peds) if (o.st === 0) { const dx = o.p.x - h.p.x, dz = o.p.z - h.p.z; if (dx * dx + dz * dz < rr * rr) launchPed(o, dx * 5, 24, dz * 5); }
    if (big && Math.random() < 0.8) dust(h.p.x + rand(-1.5, 1.5), h.p.y + 0.4, h.p.z + rand(-1.5, 1.5), rand(-3, 3), rand(1, 4), rand(-3, 3), rand(4, 7), rand(0.6, 1.1));
    if (h.ground && h.speed > 3) { h.stepT = (h.stepT || 0) - dt * h.speed; if (h.stepT < 0) { h.stepT = big ? 15 : 7.5; Sound.step(big ? 1 : 0.55); addShake(big ? 0.13 : 0.05); } }
  }
  abilities(dt, R);
  if (h.held) { const o = h.held, lift = Math.min(1, (h.liftT += dt * 5)), y = h.p.y + (11.0 + o.hy) * h.scale; _v.set(h.p.x + Math.sin(h.yaw) * (1.2 + (1 - lift) * 3), lerp(h.p.y + 1.5, y, lift), h.p.z + Math.cos(h.yaw) * (1.2 + (1 - lift) * 3)); o.b.position.copy(_v); o.b.velocity.setZero(); o.b.angularVelocity.setZero(); o.b.quaternion.setFromEuler(0, h.yaw + Math.PI / 2, 0); if (o.c) debris.setMatrixAt(o.c.i, _m.compose(o.b.position, o.b.quaternion, o.c.s)); }
  if (G.raging > 0) { const a = rand(6.28), r = rand(1, 3); glow(h.p.x + Math.cos(a) * r, h.p.y + rand(1, 8), h.p.z + Math.sin(a) * r, rand(-2, 2), rand(6, 14), rand(-2, 2), rand(1.2, 2.6), rand(0.3, 0.7), pick([0xffc04a, 0xff7a1a])); }
}
function landed(y) {
  const h = hero, drop = h.fallTop - y, dive = h.dive; h.dive = false; if (drop < 3 && !dive) { return; }
  const p = h.p.clone(), R = rageK();
  if (dive) { const pw = clamp(drop / 45, 0.35, 1.5); smashAt(p, 17 + pw * 15, 1 + pw * 0.7); h.land = 0.5; if (drop > 30) say('METEOR LANDING', Math.round(drop) * 20, drop > 60); return; }
  h.land = clamp(drop / 60, 0.14, 0.42); Sound.land(clamp(drop / 45, 0.25, 1.2)); addShake(clamp(drop / 45, 0.15, 1));
  if (drop > 12) { const pw = clamp(drop / 50, 0.4, 1.2) * (1 + R * 0.4); shockwave(p, 9 + pw * 13, pw); if (y > 1) hitBuildings(new THREE.Vector3(p.x, y - 1, p.z), 4.5, 0.55 * pw, null); else hitBuildings(p, 9 * pw, 0.35 * pw, null); }
  if (drop > 40) { const pts = Math.round(drop) * 10; award(pts, 2); say('SKY LEAP ' + Math.round(drop) + ' M', pts); }
}
function smashAt(p, r, pw) { // TREMOR DROP
  const R = rageK(); r *= 1 + 0.35 * R; pw *= 1 + 0.5 * R; shockwave(p, r, pw); addShake(1.1 * pw); hitStop(0.07); Sound.smash(pw); let d = null;
  const n = hitBuildings(p, r * 0.42, 0.85 * pw, d); if (p.y > 2) hitBuildings(new THREE.Vector3(p.x, p.y - 2, p.z), 8, 1.5 * pw, null); if (n > 4) say('TREMOR', 500); buzz(40);
}
function abilities(dt, R) {
  const h = hero; h.actT += dt;
  // FAULTLINE FISTS: three-hit chain, the third launches
  if ((input.punch || input.punchHeld) && !h.act && h.cd.punch <= 0) {
    input.punch = false; if (h.held) { startAct('throw'); }
    else { h.combo = h.comboT > 0 ? h.combo + 1 : 0; h.comboT = 0.75; startAct('punch'); const tgt = aimPoint(); if (tgt) h.yaw = Math.atan2(tgt.x - h.p.x, tgt.z - h.p.z); else if (Math.hypot(input.x, input.y) < 0.12) h.yaw = view.yaw; }
  }
  if (h.act === 'punch') { if (!h.done && h.actT > 0.1) { h.done = true; punchHit(h.combo % 3 === 2, R); } if (h.actT > (h.combo % 3 === 2 ? 0.42 : 0.25)) { h.act = null; h.cd.punch = 0.03; } }
  if (input.smash) { input.smash = false; if (h.held) startAct('throw'); else if (!h.ground && !h.dive && !h.act) { h.dive = true; h.v.y = Math.min(h.v.y, -35); h.v.x *= 0.5; h.v.z *= 0.5; Sound.whoosh(); } else if (h.ground && !h.act && h.cd.smash <= 0) { startAct('smash'); Sound.grunt(); } }
  if (h.act === 'smash') { if (!h.done && h.actT > 0.3) { h.done = true; smashAt(h.p.clone().add(fwd(h.yaw, 3.5)), 23, 1.05); } if (h.actT > 0.62) { h.act = null; h.cd.smash = 0.25; } }
  if (input.roar) { input.roar = false; if (h.cd.roar <= 0 && !h.act && !h.held) { startAct('roar'); h.cd.roar = 7; Sound.roar(1); say('MOUNTAIN ROAR', 0); } }
  if (h.act === 'roar') { // expanding cone of sound: shatters glass, shoves everything
    if (h.actT > 0.18 && h.actT < 0.95) { h.roarT = (h.roarT || 0) - dt; if (h.roarT <= 0) { h.roarT = 0.11; const k = (h.actT - 0.1) / 0.85, d = 6 + k * 34, f = fwd(h.yaw), p = h.p.clone().addScaledVector(f, d); p.y += 4; hitBuildings(p, 6 + k * 9, 0.34 + 0.2 * R, f); sweep(p, 7 + k * 8, 1.0 + 0.3 * R); addShake(0.3); Sound.glass(p.x, p.z); for (let i = 0; i < 9; i++) { const a = rand(6.28), q = rand(2, 5 + k * 6); glow(p.x + Math.cos(a) * q * f.z, p.y + Math.sin(a) * q * 0.7, p.z - Math.cos(a) * q * f.x, f.x * 34, 0, f.z * 34, 3.4, 0.3, 0xffb36b); } } }
    if (h.actT > 1.05) h.act = null;
  }
  // CAR HURL (or a slab of road if no vehicle is in reach)
  if (input.grab) { input.grab = false; if (h.held) startAct('throw'); else if (!h.act) grab(); }
  if (h.act === 'grab' && h.actT > 0.22) h.act = null;
  if (h.act === 'throw') { if (!h.done && h.actT > 0.13) { h.done = true; hurl(R); } if (h.actT > 0.34) h.act = null; }
}
function aimPoint() { // nearest thing worth hitting in front of the camera or the body
  const h = hero, yaw = Math.hypot(input.x, input.y) > 0.12 ? h.wishYaw : view.yaw, f = fwd(yaw); let best = null, bd = 1e9;
  const tryP = (x, y, z, w) => { const dx = x - h.p.x, dz = z - h.p.z, d = Math.hypot(dx, dz); if (d > 13 || Math.abs(y - h.p.y - 4) > 9) return; const dot = (dx * f.x + dz * f.z) / (d || 1); if (dot < 0.35) return; const s = d * w * (1.6 - dot); if (s < bd) { bd = s; best = new THREE.Vector3(x, y, z); } };
  for (const o of foes) if (o.on) tryP(o.p.x, o.p.y, o.p.z, 0.5); for (const c of cars) if (c.st < 3) tryP(c.b.position.x, c.b.position.y, c.b.position.z, 1);
  for (let a = -3; a <= 3; a++) { const q = fwd(yaw + a * 0.28); for (let d = 2.5; d < 10; d += 1.5) { const x = h.p.x + q.x * d, z = h.p.z + q.z * d; if (solidAt(x, h.p.y + 5, z) || solidAt(x, h.p.y + 1.5, z)) { tryP(x, h.p.y + 4, z, 0.95); break; } } }
  return best;
}
function punchHit(heavy, R) {
  const h = hero, f = fwd(h.yaw), p = h.p.clone().addScaledVector(f, 5.2); p.y += heavy ? 6 : 4.6; h.v.x += f.x * 9; h.v.z += f.z * 9; const pw = (heavy ? 1.7 : 1.08) * (1 + 0.6 * R); let hits = 0;
  const dir = f.clone(); if (heavy) dir.y = 0.8; hits += hitBuildings(p, (heavy ? 5.6 : 4.1) + R * 1.6, pw, dir); const any = hits || solidAt(p.x, p.y, p.z);
  for (const c of cars) if (c.st < 3 || c.st === 4) { const q = c.b.position; if (Math.hypot(q.x - p.x, q.z - p.z) < 5.6 && Math.abs(q.y - h.p.y - 2) < 7) { hits++; hurtCar(c, heavy ? 1.8 : 1.1, f.x * (heavy ? 44 : 38) * (1 + 0.3 * R), heavy ? 27 : 13, f.z * (heavy ? 44 : 38) * (1 + 0.3 * R)); c.thrown = true; c.t = 16; } }
  for (const o of props) if (o.st === 0 && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 4.8 && h.p.y < 4) { hits++; knockProp(o, f.x * 38, rand(12, 20), f.z * 38); }
  for (const o of peds) if (o.st === 0 && h.p.y < 3 && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 4) launchPed(o, f.x * 16, 26, f.z * 16);
  for (const o of foes) if (o.on && Math.hypot(o.p.x - p.x, o.p.z - p.z) < 7.5 && Math.abs(o.p.y - p.y) < 7) { hits++; hurtFoe(o, 75 * pw); }
  if (hits || any) { Sound.punch(heavy ? 1.2 : 0.85); addShake(heavy ? 0.7 : 0.38); hitStop(heavy ? 0.075 : 0.045); sparks(p.x, p.y, p.z, heavy ? 12 : 6); glow(p.x, p.y, p.z, 0, 0, 0, heavy ? 20 : 13, 0.12, 0xffe3b0); for (let i = 0; i < 4; i++) dust(p.x, p.y, p.z, rand(-8, 8), rand(-3, 6), rand(-8, 8), rand(5, 8), 0.8); buzz(heavy ? 25 : 12); if (heavy && hits) shockwaveLight(p); } else Sound.whoosh();
}
function shockwaveLight(p) { const w = waves.find((q) => !q.on); if (!w) return; w.on = true; w.p.copy(p); w.r = 1; w.R = 9; w.f = 0.7; w.seen = new Set(); w.m.visible = true; w.m.position.set(p.x, Math.max(hero.p.y, p.y - 3), p.z); w.m.material.color.set(0xffd9a0); }
function nearestCar(r = 11) { let b = null, bd = r; for (const c of cars) if (c.st < 3 || c.st === 4) { const q = c.b.position, d = Math.hypot(q.x - hero.p.x, q.z - hero.p.z) * (c.st === 4 ? 1.6 : 1); if (d < bd && Math.abs(q.y - hero.p.y) < 7) { bd = d; b = c; } } return b; }
function grab() {
  const h = hero, c = nearestCar(); startAct('grab'); h.liftT = 0; Sound.grunt();
  if (c) { if (c.st < 2) loosen(c); c.wreck = c.st === 4; c.st = 3; c.b.type = CANNON.Body.KINEMATIC; c.b.collisionFilterMask = 0; h.yaw = Math.atan2(c.b.position.x - h.p.x, c.b.position.z - h.p.z); h.held = { b: c.b, car: c, hy: c.T.hy }; Sound.crash(0.4, h.p.x, h.p.z); return; }
  const f = fwd(h.yaw, 3), k = chunk(h.p.x + f.x, h.p.y + 2, h.p.z + f.z, 0, 0, 0, 4.4, 2, 3.4, h.p.y > 2 ? 0x9b9085 : 0x5a575b); if (!k) return; k.held = true; k.b.type = CANNON.Body.KINEMATIC; k.b.collisionFilterMask = 0; h.held = { b: k.b, c: k, hy: 1 }; crackGround(h.p.x + f.x, h.p.y, h.p.z + f.z, 8); Sound.crumble(h.p.x, h.p.z);
}
function release(vx, vy, vz) { const o = hero.held; if (!o) return; hero.held = null; const b = o.b; b.type = CANNON.Body.DYNAMIC; b.wakeUp(); b.velocity.set(vx, vy, vz); b.angularVelocity.set(rand(-7, 7), rand(-3, 3), rand(-7, 7)); if (o.car) { const c = o.car; b.collisionFilterMask = 7; c.st = 2; c.hp = Math.min(c.hp, 0.4); c.thrown = true; c.t = 16; if (c.wreck) c.hp = 0.4; b.mass = c.T.m; } else { b.collisionFilterMask = 3; o.c.held = false; o.c.hot = 3.5; o.c.t = 9; b.mass = 10; } b.updateMassProperties(); }
function hurl(R) {
  if (!hero.held) return; const h = hero, sp = 78 * (1 + 0.3 * R); h.yaw = view.yaw; const p = clamp(-view.pitch * 0.9 + 0.2, -0.45, 0.95), f = fwd(view.yaw), from = h.held.b.position; let dir = new THREE.Vector3(f.x * Math.cos(p), Math.sin(p), f.z * Math.cos(p));
  let best = null, bs = 0.93; for (const o of foes) if (o.on) { const d = _v.copy(o.p).sub(from), l = d.length(); d.normalize(); const dot = d.x * f.x + d.z * f.z; if (l < 130 && dot > bs * Math.hypot(d.x, d.z) && dot > 0.3) { bs = dot; best = d.clone().addScaledVector(_v2.set(0, 1, 0), (l / sp) * 15 / sp).normalize(); } } if (best) dir = best;
  from.x += f.x * 2; from.z += f.z * 2; release(dir.x * sp, dir.y * sp + 3, dir.z * sp); Sound.whoosh(); Sound.grunt(); addShake(0.25); G.objects++;
}
function hurtHero(d) { const h = hero; if (G.mode !== 'play') return; G.health -= d * (G.raging > 0 ? 0.35 : 1); G.hurtT = 0; h.flash = 1; addShake(0.45); Sound.hurt(); UI.hurt(); buzz(50); if (G.health <= 0) { G.health = 0; endGame(false); } }
