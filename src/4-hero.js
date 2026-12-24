/* ---------- Vorruk: a knuckle-walking mineral beast with a shell of crystal spires ---------- */
const HIDE = 0x7a7ca6, HIDE2 = 0x5f618d, PLATE = 0x45465f, BELLY = 0xb5a6bf, HORN = 0xeadbbd, CLAW = 0xcdbb98;
const heroMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x000000 });
const crystalMat = new THREE.MeshStandardMaterial({ color: 0xff7a3a, emissive: 0xff5a1f, emissiveIntensity: 0.95, roughness: 0.25, metalness: 0.1, flatShading: true });
const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd36b });
function rock(rx, ry, rz, x, y, z, hex, opt = {}) { // lumpy ellipsoid
  const g = new THREE.IcosahedronGeometry(1, opt.d ?? 2), p = g.attributes.position, amp = opt.n ?? 0.09;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), n = 1 + amp * (Math.sin(a * 7.1 + b * 3.7 + x) + Math.sin(b * 8.3 - c * 5.9 + y) + Math.sin(c * 9.7 + a * 4.1)) * 0.6; p.setXYZ(i, a * rx * n, b * ry * n, c * rz * n); }
  if (opt.rx) g.rotateX(opt.rx); if (opt.rz) g.rotateZ(opt.rz); g.translate(x, y, z); g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(g, hex);
}
function spike(r, h, x, y, z, rx, rz, hex, sides = 5) { const g = new THREE.ConeGeometry(r, h, sides).translate(0, h / 2, 0).rotateX(rx).rotateZ(rz).translate(x, y, z).toNonIndexed(); g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(g, hex); }
function tidy(list) { return mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; if (q.attributes.uv) q.deleteAttribute('uv'); return q; })); }
const joint = (parent, x, y, z, solid, crystal) => { const g = new THREE.Group(); g.position.set(x, y, z); if (solid) { const m = new THREE.Mesh(tidy(solid), heroMat); m.castShadow = m.receiveShadow = true; g.add(m); } if (crystal) { const m = new THREE.Mesh(tidy(crystal), crystalMat); m.castShadow = true; g.add(m); } parent.add(g); return g; };

const hero = { p: new THREE.Vector3(0, 0, 0), v: new THREE.Vector3(), yaw: 0, speed: 0, ground: true, run: false, act: null, actT: 0, combo: 0, comboT: 0, held: null, cd: { roar: 0, smash: 0, punch: 0 }, jumpT: 0, dive: false, fallTop: 0, ph: 0, scale: 1, land: 0, smashed: 0, wall: 0, pose: {} };
const rig = {};
function buildHero() {
  const root = rig.root = new THREE.Group(), body = rig.body = new THREE.Group(); root.add(body); scene.add(root);
  const hips = rig.hips = joint(body, 0, 3.3, 0, [rock(1.75, 1.25, 1.4, 0, 0, 0, HIDE2)]);
  const shell = []; // overlapping back plates
  for (let i = 0; i < 5; i++) shell.push(rock(2.35 - Math.abs(i - 2.6) * 0.32, 0.62, 0.75, 0, 0.3 + i * 0.95, -1.05 - Math.sin(i / 4 * 3.1) * 0.6, PLATE, { d: 1, rx: -0.5, n: 0.06 }));
  const spires = [[0, 3.6, -1.9, 0.6, 3.6, -0.75, 0], [1.05, 3.2, -1.6, 0.45, 2.7, -0.65, -0.42], [-1.05, 3.3, -1.6, 0.48, 2.9, -0.65, 0.42], [0.45, 2.2, -2, 0.46, 2.5, -1.05, -0.15], [-0.6, 2, -2, 0.4, 2.1, -1.1, 0.22], [1.6, 2.2, -1.3, 0.32, 1.6, -0.9, -0.6], [-1.65, 2.3, -1.3, 0.32, 1.7, -0.9, 0.6], [0, 1, -1.8, 0.36, 1.6, -1.3, 0]].map(([x, y, z, r, h, a, b]) => spike(r, h, x, y, z, a, b, 0xffffff));
  const torso = rig.torso = joint(hips, 0, 0, 0, [rock(1.75, 1.6, 1.45, 0, 1.1, 0.1, HIDE), rock(1.45, 1.35, 0.75, 0, 1.2, 0.95, BELLY, { n: 0.05 }), rock(2.55, 1.6, 1.75, 0, 2.95, 0, HIDE), rock(1.15, 0.8, 0.6, 0.85, 3.05, 1.35, HIDE2), rock(1.15, 0.8, 0.6, -0.85, 3.05, 1.35, HIDE2), rock(1.15, 1.05, 1.15, 2.2, 3.65, -0.05, PLATE, { d: 1 }), rock(1.15, 1.05, 1.15, -2.2, 3.65, -0.05, PLATE, { d: 1 }), ...shell], [...spires, spike(0.24, 1.2, 2.5, 4.4, -0.1, -0.2, -0.5, 0xffffff), spike(0.24, 1.2, -2.5, 4.4, -0.1, -0.2, 0.5, 0xffffff)]);
  // wide wedge head: brow plate, sweeping horns, four eyes, underslung jaw
  const horn = (s) => { const a = [], n = 11; for (let i = 0; i < n; i++) { const t = i / (n - 1), w = t * 1.75, r = 0.34 * (1 - t) + 0.15; a.push(rock(r, r, r, s * (0.8 + 1.5 * Math.sin(w)), 0.7 + 0.75 * t * t, 0.1 + 1.5 * (1 - Math.cos(w)), HORN, { d: 1, n: 0.02 })); } return a; };
  const head = rig.head = joint(torso, 0, 4.0, 0.95, [rock(1.15, 0.85, 1.25, 0, 0.25, 0.6, HIDE), rock(1.25, 0.36, 0.95, 0, 0.82, 0.75, PLATE, { d: 1, rx: 0.18 }), rock(0.75, 0.42, 0.7, 0, 0.12, 1.55, HIDE2), ...horn(1), ...horn(-1)], [spike(0.26, 1.3, 0, 0.95, 1.0, 0.45, 0, 0xffffff)]);
  for (const [x, y, z, r] of [[0.5, 0.46, 1.64, 0.19], [-0.5, 0.46, 1.64, 0.19], [0.88, 0.34, 1.3, 0.16], [-0.88, 0.34, 1.3, 0.16]]) { const e = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), eyeMat); e.position.set(x, y, z); head.add(e); }
  const teeth = []; for (let i = -3; i <= 3; i++) teeth.push(spike(0.1, i % 3 === 0 && i ? 0.6 : 0.3, i * 0.2, 0.1, 1.72 - Math.abs(i) * 0.14, 0, 0, HORN, 4));
  head.scale.setScalar(1.28);
  rig.jaw = joint(head, 0, -0.18, 0.35, [rock(0.88, 0.34, 1.0, 0, -0.1, 0.7, HIDE2), ...teeth]);
  rig.arm = {}; rig.fore = {}; rig.thigh = {}; rig.shin = {}; rig.foot = {};
  for (const s of [1, -1]) {
    rig.arm[s] = joint(torso, s * 2.45, 3.4, 0.15, [rock(0.88, 1.5, 0.92, 0, -1.1, 0, HIDE), rock(0.8, 0.6, 0.85, s * 0.2, -0.3, 0, HIDE2)]);
    const claws = []; for (let i = 0; i < 3; i++) claws.push(rock(0.36, 0.55, 0.4, (i - 1) * 0.62, -3.35, 0.5, HIDE2, { d: 1 }), spike(0.2, 0.75, (i - 1) * 0.62, -3.6, 0.7, 2.5, 0, CLAW));
    rig.fore[s] = joint(rig.arm[s], 0, -2.35, 0, [rock(0.95, 1.3, 1.0, 0, -0.9, 0, HIDE), rock(1.3, 1.15, 1.25, 0, -2.2, 0.05, PLATE, { d: 1, n: 0.07 }), rock(1.0, 0.65, 0.95, 0, -3.05, 0.1, HIDE2), ...claws], [spike(0.34, 1.5, s * 0.95, -1.7, -0.1, 0.1, -s * 0.75, 0xffffff), spike(0.28, 1.15, s * 0.6, -1.5, -0.8, -0.75, -s * 0.3, 0xffffff), spike(0.24, 0.95, s * 1.1, -2.4, 0.1, 0.1, -s * 1.1, 0xffffff)]);
    rig.thigh[s] = joint(hips, s * 1.15, -0.2, 0, [rock(0.88, 1.15, 1.0, 0, -0.65, 0.1, HIDE)]);
    rig.shin[s] = joint(rig.thigh[s], 0, -1.45, 0.15, [rock(0.62, 0.95, 0.66, 0, -0.55, 0, HIDE2), rock(0.5, 0.4, 0.35, 0, 0.05, 0.55, PLATE, { d: 1 })]);
    rig.foot[s] = joint(rig.shin[s], 0, -1.2, 0, [rock(0.8, 0.42, 1.15, 0, 0, 0.35, HIDE2, { d: 1 }), ...[-1, 0, 1].map((i) => spike(0.18, 0.55, i * 0.45, -0.1, 1.25, 1.65, 0, CLAW))]);
  }
  rig.tail = []; let tp = hips, z = -1.1; for (let i = 0; i < 5; i++) { const r = 0.85 - i * 0.13; const t = joint(tp, 0, i ? 0 : 0.1, z, [rock(r, r, 0.95, 0, 0, -0.55, i % 2 ? HIDE2 : HIDE, { d: 1 })], i === 4 ? [spike(0.4, 1.5, 0, 0, -1, -1.57, 0, 0xffffff), spike(0.3, 1.1, 0.2, 0, -0.9, -1.2, -0.9, 0xffffff), spike(0.3, 1.1, -0.2, 0, -0.9, -1.2, 0.9, 0xffffff), spike(0.3, 1.1, 0, 0.2, -0.9, -0.5, 0, 0xffffff)] : [spike(0.18, 0.8, 0, r * 0.7, -0.5, -0.5, 0, 0xffffff)]); rig.tail.push(t); tp = t; z = -1.15; }
}

const P0 = () => ({ lean: 0.55, tw: 0, hy: 3.3, hx: -0.4, jaw: 0.08, a1: -0.55, b1: 0.16, e1: -0.12, a_1: -0.55, b_1: 0.16, e_1: -0.12, t1: -0.3, k1: 0.55, t_1: -0.3, k_1: 0.55, roll: 0 });
const pose = P0();
function animateHero(dt) {
  const h = hero, T = P0(); let k = 11; const sp = h.speed, a = h.act, t = h.actT; h.ph += dt * (sp > 1 ? 3.2 + sp * 0.24 : 1.6); const s = Math.sin(h.ph), c = Math.cos(h.ph);
  if (!h.ground) {
    if (h.dive) Object.assign(T, { lean: 1.05, a1: -1.9, a_1: -1.9, e1: -0.2, e_1: -0.2, t1: 0.5, t_1: 0.5, k1: 0.9, k_1: 0.9, hx: -0.8, jaw: 0.6 });
    else if (h.v.y > 0) Object.assign(T, { lean: 0.25, a1: 0.35, a_1: 0.35, b1: 0.45, b_1: 0.45, e1: -0.35, e_1: -0.35, t1: 0.2, t_1: -0.5, k1: 0.35, k_1: 1.0, hx: -0.45, jaw: 0.3 });
    else Object.assign(T, { lean: 0.7, a1: -1.5, a_1: -1.5, b1: 0.75, b_1: 0.75, e1: -0.5, e_1: -0.5, t1: -0.9, t_1: -0.7, k1: 1.1, k_1: 1.2, hx: -0.55, jaw: 0.35 });
  } else if (sp > 26) { // gallop: arms reach and pull together, hind legs drive
    Object.assign(T, { lean: 0.95 + 0.12 * s, hy: 3.1 + 0.45 * c, a1: -1.05 + 1.05 * s, a_1: -1.05 + 1.05 * Math.sin(h.ph - 0.55), e1: -0.55 + 0.45 * c, e_1: -0.55 + 0.45 * c, t1: -0.35 - 0.95 * s, t_1: -0.35 - 0.95 * Math.sin(h.ph - 0.4), k1: 0.9 + 0.6 * c, k_1: 0.9 + 0.6 * c, hx: -0.75, jaw: 0.3 }); k = 18;
  } else if (sp > 1) {
    const m = clamp(sp / 16, 0.4, 1); Object.assign(T, { lean: 0.6, hy: 3.25 + 0.16 * Math.sin(h.ph * 2), tw: 0.14 * s * m, roll: 0.05 * c, a1: -0.6 + 0.75 * s * m, a_1: -0.6 - 0.75 * s * m, e1: -0.2 - 0.35 * Math.max(0, c), e_1: -0.2 - 0.35 * Math.max(0, -c), t1: -0.3 - 0.75 * s * m, t_1: -0.3 + 0.75 * s * m, k1: 0.6 + 0.5 * Math.max(0, -c), k_1: 0.6 + 0.5 * Math.max(0, c) }); k = 16;
  } else { T.hy += 0.07 * s; T.lean += 0.03 * s; T.hx += 0.04 * Math.sin(h.ph * 0.6); T.a1 += 0.03 * c; T.a_1 += 0.03 * c; }
  if (h.land > 0) { const l = Math.min(1, h.land * 2.6); T.hy = lerp(T.hy, 1.85, l); T.lean = lerp(T.lean, 1.05, l); T.t1 = T.t_1 = lerp(T.t1, -1.35, l); T.k1 = T.k_1 = lerp(T.k1, 1.9, l); T.a1 = T.a_1 = lerp(T.a1, -1.15, l); T.b1 = T.b_1 = lerp(T.b1, 0.5, l); k = 26; }
  if (h.held && a !== 'throw') Object.assign(T, { a1: -2.95 - T.lean + 0.55, a_1: -2.95 - T.lean + 0.55, b1: 0.12, b_1: 0.12, e1: -0.25, e_1: -0.25, lean: Math.min(T.lean, 0.45) });
  if (a === 'punch') { const n = h.combo % 3, S = n === 1 ? -1 : 1, w = t < 0.09; k = w ? 34 : 46;
    if (n === 2) Object.assign(T, w ? { lean: 1.0, a1: 0.7, a_1: 0.7, e1: -1.3, e_1: -1.3, hy: 2.6 } : { lean: 0.0, a1: -2.5, a_1: -2.5, e1: -0.35, e_1: -0.35, hy: 3.7, jaw: 0.6, hx: -0.3 });
    else { T.lean = w ? 0.5 : 0.62; T.tw = w ? -S * 0.65 : S * 0.75; T['a' + (S < 0 ? '_1' : '1')] = w ? 0.75 : -2.15; T['e' + (S < 0 ? '_1' : '1')] = w ? -1.9 : -0.05; T.jaw = 0.4; } }
  if (a === 'smash') { const w = t < 0.24; k = w ? 20 : 44; Object.assign(T, w ? { lean: -0.12, hy: 3.8, a1: -2.9, a_1: -2.9, b1: 0.1, b_1: 0.1, e1: -0.5, e_1: -0.5, hx: -0.1, jaw: 0.7 } : { lean: 1.2, hy: 2.1, a1: -1.35, a_1: -1.35, e1: 0, e_1: 0, t1: -1.2, t_1: -1.2, k1: 1.6, k_1: 1.6, hx: -0.8, jaw: 0.5 }); }
  if (a === 'roar') Object.assign(T, { lean: -0.05, hy: 3.7, a1: 0.25, a_1: 0.25, b1: 1.05 + 0.05 * Math.sin(t * 60), b_1: 1.05 + 0.05 * Math.sin(t * 60), e1: -0.9, e_1: -0.9, hx: -0.55 + 0.05 * Math.sin(t * 70), jaw: 0.95 });
  if (a === 'throw') { k = 34; Object.assign(T, t < 0.1 ? { lean: 0.0, a1: -3.3, a_1: -3.3 } : { lean: 0.95, a1: -1.5, a_1: -1.5, e1: 0, e_1: 0, jaw: 0.6 }); }
  if (a === 'grab') { k = 26; Object.assign(T, { lean: 1.1, a1: -1.5, a_1: -1.5, b1: 0.3, b_1: 0.3, e1: -0.2, e_1: -0.2, hy: 2.7 }); }
  for (const n in T) pose[n] = damp(pose[n], T[n], k, dt);
  const R = rig, o = pose; R.hips.position.y = o.hy; R.torso.rotation.set(o.lean, o.tw, o.roll); R.head.rotation.set(o.hx - o.lean * 0.25, -o.tw * 0.7, 0); R.jaw.rotation.x = o.jaw;
  R.arm[1].rotation.set(o.a1, 0, o.b1); R.arm[-1].rotation.set(o.a_1, 0, -o.b_1); R.fore[1].rotation.x = o.e1; R.fore[-1].rotation.x = o.e_1;
  R.thigh[1].rotation.x = o.t1; R.thigh[-1].rotation.x = o.t_1; R.shin[1].rotation.x = o.k1; R.shin[-1].rotation.x = o.k_1; R.foot[1].rotation.x = -(o.t1 + o.k1) * 0.9; R.foot[-1].rotation.x = -(o.t_1 + o.k_1) * 0.9;
  R.tail.forEach((q, i) => q.rotation.set((i ? 0.1 : -0.25) + (h.ground ? 0.05 * Math.sin(G.time * 2 + i) : clamp(h.v.y * 0.008, -0.35, 0.3)), 0.16 * Math.sin(G.time * (sp > 1 ? 6 : 2.2) - i * 0.7), 0));
  h.scale = damp(h.scale, G.raging > 0 ? 1.22 : 1, 5, dt); R.root.scale.setScalar(h.scale); R.root.position.copy(h.p); R.root.rotation.y = h.yaw;
  const rg = G.raging > 0 ? 1 : 0; crystalMat.emissive.lerpColors(_c.set(0xff5a1f), _c2.set(0xff2e6e), rg); crystalMat.emissiveIntensity = damp(crystalMat.emissiveIntensity, (rg ? 2.1 : 0.55 + (G.rage / 100) * 0.7) + 0.2 * Math.sin(G.time * (rg ? 16 : 3)), 10, dt);
  heroMat.emissive.setRGB(h.flash * 0.7 + rg * 0.05, h.flash * 0.1, h.flash * 0.1 + rg * 0.02); h.flash = Math.max(0, (h.flash || 0) - dt * 4);
}
const _c2 = new THREE.Color();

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
  if (h.held) { const o = h.held, lift = Math.min(1, (h.liftT += dt * 5)), y = h.p.y + (10.6 + o.hy) * h.scale; _v.set(h.p.x + Math.sin(h.yaw) * (1.2 + (1 - lift) * 3), lerp(h.p.y + 1.5, y, lift), h.p.z + Math.cos(h.yaw) * (1.2 + (1 - lift) * 3)); o.b.position.copy(_v); o.b.velocity.setZero(); o.b.angularVelocity.setZero(); o.b.quaternion.setFromEuler(0, h.yaw + Math.PI / 2, 0); if (o.c) debris.setMatrixAt(o.c.i, _m.compose(o.b.position, o.b.quaternion, o.c.s)); }
  if (G.raging > 0) { const a = rand(6.28), r = rand(1, 3); glow(h.p.x + Math.cos(a) * r, h.p.y + rand(1, 8), h.p.z + Math.sin(a) * r, rand(-2, 2), rand(6, 14), rand(-2, 2), rand(1.2, 2.6), rand(0.3, 0.7), pick([0xff3d7c, 0xff8a3a])); }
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
  if (input.roar) { input.roar = false; if (h.cd.roar <= 0 && !h.act && !h.held) { startAct('roar'); h.cd.roar = 7; Sound.roar(1); say('RESONANCE ROAR', 0); } }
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
