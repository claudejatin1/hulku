/* ---------- particles, debris, physics bodies, cars, people, defence forces ---------- */
class Particles { // one draw call per system; ring buffer
  constructor(max, additive) {
    this.max = max; this.i = 0; this.live = 0;
    this.p = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.size = new Float32Array(max);
    this.v = new Float32Array(max * 3); this.life = new Float32Array(max); this.t0 = new Float32Array(max); this.s0 = new Float32Array(max); this.g = new Float32Array(max); this.add = additive;
    const geo = this.geo = new THREE.BufferGeometry();
    for (const [n, a, k] of [['position', this.p, 3], ['aCol', this.col, 4], ['aSize', this.size, 1]]) { const b = new THREE.BufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, b); }
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uH: { value: 800 } },
      vertexShader: `attribute vec4 aCol; attribute float aSize; varying vec4 vC; uniform float uH;
        void main(){ vC=aCol; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; float d=max(-m.z,1.);
        gl_PointSize=aSize<=0.?0.:clamp(aSize*uH*projectionMatrix[1][1]*.5/d,1.,uH*.42); vC.a*=smoothstep(2.,9.,d); }`,
      fragmentShader: additive ? 'varying vec4 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-r); gl_FragColor=vec4(vC.rgb*(a*a*1.6+a*.3),vC.a*a); }'
        : `varying vec4 vC; void main(){ vec2 q=gl_PointCoord-.5; float r=length(q)*2.; float w=sin(q.x*13.+vC.r*40.)*sin(q.y*11.+vC.a*5.); float a=smoothstep(1.,.05,r+.13*w); float l=.8+.4*(.5-q.y)*(1.-r*.4); gl_FragColor=vec4(vC.rgb*l,vC.a*a*.62);
        #include <colorspace_fragment>
        }`,
    });
    this.mesh = new THREE.Points(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 3 : 2; scene.add(this.mesh);
  }
  emit(x, y, z, vx, vy, vz, size, life, hex, grav) {
    const i = this.i; this.i = (i + 1) % this.max; _c.set(hex);
    this.p[i * 3] = x; this.p[i * 3 + 1] = y; this.p[i * 3 + 2] = z; this.v[i * 3] = vx; this.v[i * 3 + 1] = vy; this.v[i * 3 + 2] = vz;
    this.col[i * 4] = _c.r; this.col[i * 4 + 1] = _c.g; this.col[i * 4 + 2] = _c.b; this.col[i * 4 + 3] = 1; this.s0[i] = size; this.life[i] = this.t0[i] = life; this.g[i] = grav;
  }
  update(dt) {
    const drag = Math.exp(-(this.add ? 0.8 : 2.2) * dt);
    for (let i = 0; i < this.max; i++) {
      if (this.life[i] <= 0) continue; const a = i * 3; this.life[i] -= dt;
      if (this.life[i] <= 0) { this.size[i] = 0; continue; }
      const k = this.life[i] / this.t0[i]; this.v[a] *= drag; this.v[a + 2] *= drag; this.v[a + 1] = this.v[a + 1] * (this.g[i] ? 1 : drag) - this.g[i] * dt;
      this.p[a] += this.v[a] * dt; this.p[a + 1] = Math.max(0.15, this.p[a + 1] + this.v[a + 1] * dt); this.p[a + 2] += this.v[a + 2] * dt;
      this.size[i] = this.s0[i] * (this.add ? 0.35 + 0.65 * k : 0.45 + 0.75 * (1 - k)); this.col[i * 4 + 3] = Math.min(1, k * 1.7);
    }
    for (const n of ['position', 'aCol', 'aSize']) this.geo.attributes[n].needsUpdate = true;
  }
  clear() { this.life.fill(0); this.size.fill(0); }
}
const dustP = new Particles(MAX.dust, false), glowP = new Particles(MAX.glow, true);
const dust = (x, y, z, vx, vy, vz, s, l, c = 0xb8a48e, g = 0) => dustP.emit(x, y, z, vx, vy, vz, s, l, c, g);
const glow = (x, y, z, vx, vy, vz, s, l, c, g = 0) => glowP.emit(x, y, z, vx, vy, vz, s, l, c, g);
function sparks(x, y, z, n) { for (let i = 0; i < n; i++) glow(x, y, z, rand(-16, 16), rand(2, 20), rand(-16, 16), rand(0.5, 1.1), rand(0.3, 0.8), pick([0xffc861, 0xff9a3c, 0xfff0b8]), 34); }

/* debris: solid cannon bodies for big chunks, cheap ballistic chips for the rest, one instanced mesh */
const debrisGeo = (() => { const g = new THREE.BoxGeometry(1, 1, 1, 1, 1, 1).toNonIndexed(), p = g.attributes.position, h = (x, y, z) => (Math.sin(x * 41 + y * 77 + z * 23) * 43758.5) % 0.2; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); p.setXYZ(i, x + h(x, y, z), y + h(y, z, x), z + h(z, x, y)); } g.computeVertexNormals(); return g; })();
const TOTAL = MAX.bodies + MAX.chips + MAX.rubble;
const debris = new THREE.InstancedMesh(debrisGeo, new THREE.MeshLambertMaterial({ flatShading: true }), TOTAL);
debris.castShadow = debris.receiveShadow = true; debris.frustumCulled = false; for (let i = 0; i < TOTAL; i++) { debris.setMatrixAt(i, ZERO); debris.setColorAt(i, _c.set(0xffffff)); } scene.add(debris);

const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -30, 0) });
world.broadphase = new CANNON.SAPBroadphase(world); world.allowSleep = true; world.solver.iterations = 5;
const mGround = new CANNON.Material('g'), mBody = new CANNON.Material('b');
world.addContactMaterial(new CANNON.ContactMaterial(mGround, mBody, { friction: 0.45, restitution: 0.32 }));
world.addContactMaterial(new CANNON.ContactMaterial(mBody, mBody, { friction: 0.3, restitution: 0.3 }));
const floorBody = new CANNON.Body({ mass: 0, material: mGround, shape: new CANNON.Plane(), collisionFilterGroup: 1, collisionFilterMask: 6 }); floorBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0); world.addBody(floorBody);
/* groups: 1 ground, 2 cars, 4 chunks */

const chunks = []; let chunkI = 0;
for (let i = 0; i < MAX.bodies; i++) {
  const b = new CANNON.Body({ mass: 0.0001, material: mBody, collisionFilterGroup: 4, collisionFilterMask: 3, allowSleep: true, sleepSpeedLimit: 1.2, sleepTimeLimit: 0.4, linearDamping: 0.05, angularDamping: 0.15 });
  chunks.push({ b, on: false, t: 0, s: new THREE.Vector3(1, 1, 1), i, hot: 0 });
}
function chunk(x, y, z, vx, vy, vz, sx, sy, sz, hex) {
  const c = chunks[chunkI]; chunkI = (chunkI + 1) % chunks.length; if (c.held) return null;
  const b = c.b; if (!c.on) world.addBody(b);
  b.shapes.length = 0; b.shapeOffsets.length = 0; b.shapeOrientations.length = 0; b.addShape(new CANNON.Box(new CANNON.Vec3(sx / 2, sy / 2, sz / 2)));
  b.mass = Math.max(0.5, sx * sy * sz * 0.35); b.updateMassProperties(); b.position.set(x, y, z); b.velocity.set(vx, vy, vz); b.angularVelocity.set(rand(-6, 6), rand(-6, 6), rand(-6, 6)); b.quaternion.setFromEuler(rand(6), rand(6), rand(6)); b.wakeUp();
  c.on = true; c.t = rand(6, 10); c.s.set(sx, sy, sz); c.hot = 0; debris.setColorAt(c.i, _c.set(hex)); debris.instanceColor.needsUpdate = true; return c;
}
const chips = []; let chipI = 0;
for (let i = 0; i < MAX.chips; i++) chips.push({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), w: new THREE.Vector3(), s: 1, t: 0 });
function chip(x, y, z, vx, vy, vz, s, hex) {
  const i = chipI, c = chips[i]; chipI = (i + 1) % chips.length; c.on = true; c.p.set(x, y, z); c.v.set(vx, vy, vz); c.r.set(rand(6), rand(6), 0); c.w.set(rand(-9, 9), rand(-9, 9), rand(-9, 9)); c.s = s; c.t = rand(1.3, 2.8);
  debris.setColorAt(MAX.bodies + i, _c.set(hex)); debris.instanceColor.needsUpdate = true;
}
let rubbleI = 0;
function addRubble(x, z, tint) {
  if (Math.abs(x) > HALF + 8 || Math.abs(z) > HALF + 8) return;
  const i = MAX.bodies + MAX.chips + rubbleI; rubbleI = (rubbleI + 1) % MAX.rubble; const s = rand(1.2, 3.4);
  debris.setMatrixAt(i, _m.compose(_v2.set(x, rand(0, 0.7), z), _q.setFromEuler(_e.set(rand(6), rand(6), rand(6))), _s.set(s * rand(0.7, 1.5), s * 0.55, s))); debris.setColorAt(i, _c.set(Math.random() < 0.5 ? 0x8d8379 : tint).multiplyScalar(rand(0.5, 0.85))); debris.instanceColor.needsUpdate = debris.instanceMatrix.needsUpdate = true;
}
function burstCell(p, tint, dir, power, style) {
  if (G.debrisBudget <= 0) return; G.debrisBudget--;
  const dx = dir ? dir.x * 20 * power : 0, dz = dir ? dir.z * 20 * power : 0, dy = dir ? (dir.y || 0) * 14 : 0, col = Math.random() < 0.55 ? tint : 0x9b9085;
  if (G.debrisBudget % 2 === 0) { const s = rand(1.4, 3); chunk(p.x, Math.max(p.y, s), p.z, dx * rand(0.4, 1.1) + rand(-9, 9), rand(3, 15) + dy, dz * rand(0.4, 1.1) + rand(-9, 9), s * rand(0.8, 1.5), s * rand(0.5, 1), s, col); }
  for (let i = 0; i < (LOW ? 3 : 5); i++) chip(p.x + rand(-2, 2), p.y + rand(-2, 2), p.z + rand(-2, 2), dx * rand(0.3, 1.3) + rand(-12, 12), rand(2, 18) + dy, dz * rand(0.3, 1.3) + rand(-12, 12), rand(0.35, 1.1), i % 3 === 0 && style !== 5 ? 0x9fc6cf : col);
  for (let i = 0; i < 2; i++) dust(p.x + rand(-2, 2), p.y + rand(-2, 2), p.z + rand(-2, 2), dx * 0.4 + rand(-5, 5), rand(0, 6), dz * 0.4 + rand(-5, 5), rand(6, 11), rand(0.9, 2), 0xbfab96);
}
function updateDebris(dt) {
  for (const c of chunks) {
    if (!c.on || c.held) continue; c.t -= dt; const b = c.b;
    if (c.t <= 0) { c.on = false; world.removeBody(b); debris.setMatrixAt(c.i, ZERO); continue; }
    if (c.hot > 0) { // a thrown slab is a weapon
      c.hot -= dt; const h = solidAt(b.position.x, b.position.y, b.position.z);
      const near = !h && struckEnemy(b.position, 5);
      if (h || near) { const d = new THREE.Vector3(b.velocity.x, 0, b.velocity.z).normalize(); blast(new THREE.Vector3().copy(b.position), 8, 1.35, d, false); Sound.boom(0.8, b.position.x, b.position.z); b.velocity.scale(-0.15, b.velocity); c.hot = 0; }
      dust(b.position.x, b.position.y, b.position.z, 0, 0, 0, 4, 0.5);
    }
    const k = Math.min(1, c.t); debris.setMatrixAt(c.i, _m.compose(b.position, b.quaternion, _s.copy(c.s).multiplyScalar(k)));
  }
  for (let i = 0; i < chips.length; i++) {
    const c = chips[i]; if (!c.on) continue; c.t -= dt; if (c.t <= 0) { c.on = false; debris.setMatrixAt(MAX.bodies + i, ZERO); continue; }
    c.v.y -= 32 * dt; c.p.addScaledVector(c.v, dt); c.r.addScaledVector(c.w, dt);
    if (c.p.y < c.s / 2) { c.p.y = c.s / 2; c.v.y *= -0.35; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.5); }
    const s = c.s * Math.min(1, c.t * 2.5); debris.setMatrixAt(MAX.bodies + i, _m.compose(c.p, _q.setFromEuler(_e.setFromVector3(c.r)), _s.set(s, s * 0.7, s)));
  }
  debris.instanceMatrix.needsUpdate = true;
}

/* ground cracks and shockwave rings */
const cracks = []; let crackI = 0;
const crackDecal = canvasTex(256, 256, (g) => {
  g.clearRect(0, 0, 256, 256); const gr = g.createRadialGradient(128, 128, 4, 128, 128, 74); gr.addColorStop(0, 'rgba(18,12,12,.95)'); gr.addColorStop(1, 'rgba(18,12,12,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.strokeStyle = 'rgba(16,10,10,.95)'; g.lineCap = 'round';
  for (let i = 0; i < 13; i++) { let a = (i / 13) * 6.28 + srand() * 0.4, x = 128, y = 128, w = 9; while (Math.hypot(x - 128, y - 128) < 116 && w > 0.6) { const nx = x + Math.cos(a) * 13, ny = y + Math.sin(a) * 13; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); if (srand() < 0.35) { const b = a + (srand() - 0.5) * 2; g.lineWidth = w * 0.5; g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(b) * 20, ny + Math.sin(b) * 20); g.stroke(); } x = nx; y = ny; a += (srand() - 0.5) * 0.8; w *= 0.84; } }
});
for (let i = 0; i < MAX.cracks; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: crackDecal, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.visible = false; m.renderOrder = 1; scene.add(m); cracks.push(m); }
function crackGround(x, y, z, s) { const m = cracks[crackI]; crackI = (crackI + 1) % cracks.length; m.visible = true; m.position.set(x, y + 0.09 + crackI * 0.004, z); m.rotation.y = rand(6.28); m.scale.set(s, 1, s); m.userData.t = 22; }

const ringGeo = (() => { const g = new THREE.CylinderGeometry(1, 0.86, 1, 48, 1, true).translate(0, 0.5, 0); return g; })();
const ringTex = canvasTex(4, 64, (g) => { const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64); });
const waves = [];
for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ map: ringTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); m.visible = false; m.renderOrder = 3; scene.add(m); waves.push({ m, on: false, p: new THREE.Vector3(), r: 0, R: 0, f: 0 }); }
/* an expanding front: things are thrown when it reaches them */
function shockwave(p, R, force, hex) {
  const w = waves.find((q) => !q.on) || waves[0]; w.on = true; w.p.copy(p); w.r = 1; w.R = R; w.f = force; w.seen = new Set(); w.m.visible = true; w.m.position.copy(p); w.m.material.color.set(hex || (G.raging > 0 ? 0xffa030 : 0xffd2a0));
  crackGround(p.x, p.y, p.z, R * 0.95); const n = LOW ? 16 : 34;
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, s = R * rand(1.1, 1.9); dust(p.x + Math.cos(a) * 3, p.y + 1, p.z + Math.sin(a) * 3, Math.cos(a) * s, rand(1, 6), Math.sin(a) * s, rand(6, 11), rand(0.9, 1.7)); }
  for (let i = 0; i < 12; i++) { const a = rand(6.28); chip(p.x + Math.cos(a) * 4, p.y + 1, p.z + Math.sin(a) * 4, Math.cos(a) * rand(6, 24), rand(12, 30), Math.sin(a) * rand(6, 24), rand(0.5, 1.4), 0x5b5759); }
}
function updateWaves(dt) {
  for (const w of waves) if (w.on) {
    w.r += (w.R * 2.6 * (1.25 - w.r / w.R) + 6) * dt; const k = 1 - w.r / w.R; if (k <= 0) { w.on = false; w.m.visible = false; continue; }
    w.m.scale.set(w.r, 1.5 + 5 * k, w.r); w.m.material.opacity = k * 0.95; sweep(w.p, w.r, w.f * (0.45 + 0.55 * k), w.seen);
  }
  for (const m of cracks) if (m.visible) { m.userData.t -= dt; if (m.userData.t < 0) m.visible = false; else m.material.opacity = Math.min(1, m.userData.t / 5); }
}
/* throw everything within r of p outwards */
function sweep(p, r, force, seen) {
  const test = (o, x, y, z) => { if (seen && seen.has(o)) return 0; const dx = x - p.x, dz = z - p.z; if (Math.abs(y - p.y) > 14) return 0; const d = Math.hypot(dx, dz); if (d > r) return 0; if (seen) seen.add(o); _v2.set(dx / (d || 1), 0, dz / (d || 1)); return 1; };
  for (const c of cars) if (c.st < 3 && test(c, c.b.position.x, c.b.position.y, c.b.position.z)) hurtCar(c, 0.9 * force, _v2.x * 17 * force, rand(15, 23) * force, _v2.z * 17 * force);
  for (const o of props) if (o.st === 0 && test(o, o.p.x, o.p.y, o.p.z)) knockProp(o, _v2.x * 18 * force, rand(12, 22) * force, _v2.z * 18 * force);
  for (const o of peds) if (o.st < 2 && test(o, o.p.x, 0, o.p.z)) launchPed(o, _v2.x * 12, rand(20, 30), _v2.z * 12);
  for (const o of foes) if (o.on && test(o, o.p.x, Math.min(o.p.y, p.y + 13), o.p.z) && o.p.y - p.y < 26) hurtFoe(o, 60 * force);
}
const blastSmall = (x, z, r) => sweep(_v3.set(x, 1, z), r, 0.7); const _v3 = new THREE.Vector3();
/* explosion / heavy impact in the air: buildings, plus everything loose around */
function blast(p, r, power, dir, fire = true) {
  hitBuildings(p, r, power, dir); sweep(new THREE.Vector3(p.x, p.y, p.z), r * 1.25, Math.min(1.5, power)); addShake(0.25 * power, p.x, p.z);
  if (fire) {
    for (let i = 0; i < (LOW ? 9 : 16); i++) glow(p.x, p.y + 1, p.z, rand(-15, 15), rand(0, 17), rand(-15, 15), rand(6, 12), rand(0.35, 0.8), pick([0xff7a26, 0xffb23e, 0xff4a1c]));
    glow(p.x, p.y + 2, p.z, 0, 0, 0, 34, 0.22, 0xffe0a0); sparks(p.x, p.y + 1, p.z, 12);
    for (let i = 0; i < 6; i++) dust(p.x, p.y + 2, p.z, rand(-6, 6), rand(5, 14), rand(-6, 6), rand(7, 13), rand(1.3, 2.6), 0x3a3433);
  }
}

/* ---------- vehicles ---------- */
const wheels = (w, l, r, y = r) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => paint(new THREE.CylinderGeometry(r, r, 0.4, 9).rotateZ(Math.PI / 2).translate(a * w, y, b * l), 0x1b1b1f));
const lights = (w, y, l) => [box(0.45, 0.25, 0.1, -w, y, l, 0xfff3cf), box(0.45, 0.25, 0.1, w, y, l, 0xfff3cf), box(0.45, 0.22, 0.1, -w, y, -l, 0xff3322), box(0.45, 0.22, 0.1, w, y, -l, 0xff3322)];
const CAR = { // half extents, mass, hit points, points
  sedan: { n: 0.44, hx: 1.05, hy: 0.8, hz: 2.3, m: 5, hp: 1, pts: 250, cols: [0xd9412f, 0x2f6fb0, 0xe8e4dc, 0x35383f, 0x2f8f7a, 0xe7a52c], geo: () => [box(2.1, 0.75, 4.6, 0, 0.75, 0, 0xffffff), box(1.8, 0.62, 2.3, 0, 1.36, -0.2, 0x22303a), box(1.7, 0.12, 2.0, 0, 1.7, -0.2, 0xffffff), box(2.16, 0.2, 4.7, 0, 0.45, 0, 0x2a2a2e), ...lights(0.7, 0.85, 2.31), ...wheels(1, 1.45, 0.42)] },
  taxi: { n: 0.16, hx: 1.05, hy: 0.85, hz: 2.3, m: 5, hp: 1, pts: 300, cols: [0xffc21f], geo: () => [box(2.1, 0.75, 4.6, 0, 0.75, 0, 0xffffff), box(1.8, 0.62, 2.3, 0, 1.36, -0.2, 0x22303a), box(1.7, 0.12, 2.0, 0, 1.7, -0.2, 0xffffff), box(0.9, 0.3, 0.4, 0, 1.9, -0.2, 0xfff6dd), box(2.13, 0.2, 3, 0, 0.8, 0, 0x26262a), ...lights(0.7, 0.85, 2.31), ...wheels(1, 1.45, 0.42)] },
  truck: { n: 0.2, hx: 1.35, hy: 1.7, hz: 3.7, m: 9, hp: 1.6, pts: 450, cols: [0x4e8bb8, 0xd86a35, 0xf0ead8, 0x6d9a52], geo: () => [box(2.6, 2.6, 5, 0, 1.95, -1.1, 0xf4f0e6), box(2.64, 0.7, 5.04, 0, 1.6, -1.1, 0xffffff), box(2.5, 1.9, 1.9, 0, 1.45, 2.6, 0xffffff), box(2.3, 0.8, 0.1, 0, 1.85, 3.56, 0x22303a), box(2.5, 0.3, 7.2, 0, 0.55, 0, 0x2a2a2e), ...lights(0.9, 0.8, 3.62), ...wheels(1.2, 2.3, 0.55)] },
  bus: { n: 0.2, hx: 1.45, hy: 1.75, hz: 5.2, m: 12, hp: 2.1, pts: 700, cols: [0xe2512f, 0x3a8f86, 0xf2c14b], geo: () => [box(2.8, 2.7, 10.3, 0, 1.85, 0, 0xffffff), box(2.86, 0.95, 9.4, 0, 2.3, -0.1, 0x22303a), box(2.4, 1.3, 0.1, 0, 2.1, 5.17, 0x22303a), box(2.6, 0.25, 9.6, 0, 3.3, 0, 0xf2eee4), box(2.84, 0.35, 10.3, 0, 0.6, 0, 0x2a2a2e), ...lights(1, 0.95, 5.18), ...wheels(1.25, 3.3, 0.55)] },
};
const cars = []; /* st: 0 driving, 1 parked, 2 loose, 3 held, 4 wreck, 5 waiting to return */
const LANE = 4.3;
function buildCars() {
  for (const k in CAR) {
    const T = CAR[k], n = Math.round(MAX.cars * T.n), mesh = new THREE.InstancedMesh(mergeGeometries(T.geo()), vcMat, n); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
    for (let i = 0; i < n; i++) {
      const b = new CANNON.Body({ mass: T.m, material: mBody, shape: new CANNON.Box(new CANNON.Vec3(T.hx, T.hy, T.hz)), collisionFilterGroup: 2, collisionFilterMask: 7, allowSleep: true, sleepSpeedLimit: 0.8, sleepTimeLimit: 0.6, linearDamping: 0.08, angularDamping: 0.25 });
      const c = { T, k, mesh, i, b, st: 0, t: 0, hp: T.hp, col: pick(T.cols), d: [0, 1], sp: 12, seg: null, boom: 0, tip: 0 }; cars.push(c); world.addBody(b); b.car = c; b.addEventListener('collide', (e) => carHit(c, e)); mesh.setColorAt(i, _c.set(c.col));
    }
  }
}
function setCarColor(c, hex) { c.mesh.setColorAt(c.i, _c.set(hex)); c.mesh.instanceColor.needsUpdate = true; }
function placeCar(c, far) {
  c.hp = c.T.hp; c.boom = 0; c.tip = 0; c.b.velocity.setZero(); c.b.angularVelocity.setZero(); setCarColor(c, c.col);
  for (let tries = 0; tries < 30; tries++) {
    const parked = Math.random() < 0.4 && c.k !== 'bus', ax = Math.random() < 0.5, k = (Math.random() * (N + 1)) | 0, dir = Math.random() < 0.5 ? 1 : -1, along = blockPos((Math.random() * N) | 0) + rand(-15, 15);
    const off = (parked ? 7.4 : LANE) * dir, x = ax ? along : roadPos(k) + (-off), z = ax ? roadPos(k) + off : along; // drive on the right
    if (far && Math.hypot(x - hero.p.x, z - hero.p.z) < 120) continue; if (Math.hypot(x - hero.p.x, z - hero.p.z) < 16) continue;
    if (cars.some((o) => o !== c && o.st < 4 && Math.hypot(o.b.position.x - x, o.b.position.z - z) < 11)) continue;
    c.d = ax ? [dir, 0] : [0, dir]; c.st = parked ? 1 : 0; c.b.type = parked ? CANNON.Body.DYNAMIC : CANNON.Body.KINEMATIC; c.b.mass = parked ? c.T.m : 0; c.b.updateMassProperties(); c.turn = null; c.sp = c.want = rand(9, 15); c.yaw = Math.atan2(c.d[0], c.d[1]);
    c.b.position.set(x, c.T.hy, z); c.b.quaternion.setFromEuler(0, c.yaw, 0); c.b.collisionFilterMask = 7; if (parked) c.b.sleep(); else c.b.wakeUp(); return;
  }
  c.st = 5; c.t = 2; c.b.position.set(0, -60, 0); c.b.type = CANNON.Body.KINEMATIC; c.b.collisionFilterMask = 0;
}
function loosen(c) { if (c.st > 1) return; c.st = 2; c.b.type = CANNON.Body.DYNAMIC; c.b.mass = c.T.m; c.b.updateMassProperties(); c.b.velocity.set(c.d[0] * (c.sp || 0), 0, c.d[1] * (c.sp || 0)); c.b.wakeUp(); c.t = 16; }
function hurtCar(c, dmg, vx, vy, vz) {
  if (c.st === 3 || c.st === 5) return; if (c.st < 2) loosen(c); c.b.wakeUp(); const w = 5 / Math.sqrt(c.T.m * 5);
  c.b.velocity.set(vx * w, vy * w, vz * w); c.b.angularVelocity.set(rand(-5, 5), rand(-4, 4), rand(-5, 5)); if (c.b.position.y < 1.6) c.b.position.y += 0.4;
  if (c.st === 4) return; c.hp -= dmg * 0.5; award(40, 0.4); sparks(c.b.position.x, c.b.position.y + 1, c.b.position.z, 5); Sound.crash(0.6, c.b.position.x, c.b.position.z); if (c.hp <= 0) c.boom = Math.max(c.boom, rand(0.35, 1.1));
}
function carHit(c, e) { // called inside the physics step, so only flag things here
  if (c.st !== 2) return; const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v < 9) return;
  if (e.body.car && e.body.car.st < 2 && v > 6) e.body.car.kick = { x: c.b.velocity.x * 0.6, y: 6, z: c.b.velocity.z * 0.6 };
  c.hp -= v * 0.028; c.thud = v; if (c.hp <= 0 || (c.thrown && v > 16)) c.boom = c.boom || (c.thrown ? 0.01 : rand(0.05, 0.6));
}
function explodeCar(c) {
  const p = new THREE.Vector3().copy(c.b.position), thrown = c.thrown; c.st = 4; c.t = 11; c.boom = 0; c.thrown = false; setCarColor(c, 0x2b2422); G.cars++; G.objects++;
  if (thrown) G.hits++; award(c.T.pts, 2); if (thrown || c.k === 'bus') say(thrown ? 'DIRECT HIT' : 'BUS BLASTED', c.T.pts);
  const d = new THREE.Vector3(c.b.velocity.x, 0, c.b.velocity.z); if (d.lengthSq() > 1) d.normalize(); blast(p, thrown ? 9.5 : 7, thrown ? 1.7 : 0.9, d); Sound.boom(thrown ? 1.1 : 0.85, p.x, p.z);
  if (thrown) c.b.velocity.scale(-0.12, c.b.velocity); c.b.velocity.y = rand(9, 17); c.b.angularVelocity.set(rand(-8, 8), rand(-4, 4), rand(-8, 8));
  for (let i = 0; i < 6; i++) chip(p.x, p.y + 1, p.z, rand(-22, 22), rand(8, 26), rand(-22, 22), rand(0.4, 1), pick([c.col, 0x2a2a2e, 0x777777]));
}
function updateCars(dt) {
  for (const c of cars) {
    const b = c.b, p = b.position;
    if (c.kick && c.st < 2) { const k = c.kick; hurtCar(c, 0.8, k.x, k.y, k.z); } c.kick = null;
    if (c.thud) { Sound.crash(Math.min(1, c.thud / 30), p.x, p.z); sparks(p.x, p.y, p.z, 5); c.thud = 0; }
    if (c.st === 5) { c.t -= dt; if (c.t < 0) placeCar(c, true); }
    else if (c.st === 0) driveCar(c, dt);
    else if (c.st === 2 || c.st === 4) {
      const sp = b.velocity.length();
      if (sp > 7) { const h = solidAt(p.x, p.y, p.z); if (h) { // hits a building
        _v3.set(b.velocity.x, 0, b.velocity.z).normalize(); const d = _v3.clone();
        if (c.st === 2 && (c.thrown || sp > 24)) explodeCar(c); else { h.b.hit(new THREE.Vector3().copy(p), 3.5, Math.min(1, sp / 38), d); b.position.x -= d.x * 2.5; b.position.z -= d.z * 2.5; b.velocity.set(-b.velocity.x * 0.25, b.velocity.y * 0.5, -b.velocity.z * 0.25); Sound.crash(0.8, p.x, p.z); if (c.st === 2) c.hp -= 0.5; }
      } else if (c.thrown && struckEnemy(p, 6)) explodeCar(c); }
      if (c.boom) { c.boom -= dt; if (c.boom <= 0 && c.st === 2) explodeCar(c); else if (Math.random() < 0.4) glow(p.x, p.y + 1, p.z, 0, 6, 0, 2.5, 0.4, 0xff8a2e); }
      else if (c.st === 2 && c.hp <= 0) c.boom = 0.3;
      if (c.st === 4 && Math.random() < dt * 9) { dust(p.x, p.y + 1, p.z, rand(-1, 1), rand(4, 7), rand(-1, 1), rand(3, 5), 1.8, 0x2d2827); glow(p.x + rand(-1, 1), p.y + 0.8, p.z + rand(-1, 1), 0, 4, 0, rand(2, 3.4), 0.45, 0xff7a26); }
      c.t -= dt; if (p.y < -3 || Math.abs(p.x) > HALF + 60 || Math.abs(p.z) > HALF + 60) c.t = -1;
      if (Math.abs(p.x) > HALF + 14 || Math.abs(p.z) > HALF + 14) { if (p.y < 1.4 && !c.wet) { c.wet = 1; for (let i = 0; i < 12; i++) dust(p.x, 1, p.z, rand(-6, 6), rand(8, 20), rand(-6, 6), 5, 1, 0xe2f2f5, 24); c.t = Math.min(c.t, 0.25); } } else c.wet = 0;
      if (c.t < 0) { c.st = 5; c.t = rand(1, 5); c.thrown = false; p.set(0, -60, 0); b.velocity.setZero(); b.angularVelocity.setZero(); b.type = CANNON.Body.KINEMATIC; b.collisionFilterMask = 0; }
    }
    c.mesh.setMatrixAt(c.i, _m.compose(p, b.quaternion, ONE).multiply(_m2.makeTranslation(0, -c.T.hy, 0)));
  }
  for (const c of cars) c.mesh.instanceMatrix.needsUpdate = true;
}
const _m2 = new THREE.Matrix4();
function driveCar(c, dt) {
  const p = c.b.position, near = Math.hypot(p.x - hero.p.x, p.z - hero.p.z); let want = near < 70 ? c.want * 2.1 : c.want;
  for (const o of cars) if (o !== c && o.st < 5) { const dx = o.b.position.x - p.x, dz = o.b.position.z - p.z, f = dx * c.d[0] + dz * c.d[1]; if (f > 0 && f < 6 + c.T.hz * 2 && Math.abs(dx * c.d[1] - dz * c.d[0]) < 2.4) { want = 0; break; } }
  c.sp = damp(c.sp, want, 2.5, dt);
  if (c.turn) { // quadratic curve through the junction
    const T = c.turn; T.t += (c.sp * dt) / T.len; const t = Math.min(1, T.t), u = 1 - t; const nx = u * u * T.a[0] + 2 * u * t * T.b[0] + t * t * T.c[0], nz = u * u * T.a[1] + 2 * u * t * T.b[1] + t * t * T.c[1];
    c.yaw = c.yaw + angDiff(c.yaw, Math.atan2(2 * u * (T.b[0] - T.a[0]) + 2 * t * (T.c[0] - T.b[0]), 2 * u * (T.b[1] - T.a[1]) + 2 * t * (T.c[1] - T.b[1]))) * Math.min(1, dt * 9); p.x = nx; p.z = nz; if (T.t >= 1) { c.d = T.d; c.turn = null; c.yaw = Math.atan2(c.d[0], c.d[1]); }
  } else {
    p.x += c.d[0] * c.sp * dt; p.z += c.d[1] * c.sp * dt; const along = c.d[0] ? p.x : p.z, s = c.d[0] || c.d[1];
    for (let k = 0; k <= N; k++) { const e = roadPos(k) - s * (ROAD / 2 + 1); // junction entry line
      if (c.last !== k && Math.abs(along - e) < c.sp * dt + 0.2) {
        c.last = k; const cross = c.d[0] ? p.z : p.x, kk = Math.round((cross / PITCH) + N / 2), opts = [];
        const nextOK = (d) => { const nk = (d[0] ? k : kk) + (c.d[0] ? 0 : 0), i = c.d[0] ? [k, kk] : [kk, k]; const a = i[0] + d[0], b2 = i[1] + d[1]; return a >= 0 && b2 >= 0 && a <= N && b2 <= N; };
        for (const d of [[c.d[0], c.d[1]], [c.d[1], -c.d[0]], [-c.d[1], c.d[0]]]) if (nextOK(d)) opts.push(d);
        const d = pick(opts); if (d[0] === c.d[0] && d[1] === c.d[1]) break;
        const jx = c.d[0] ? roadPos(k) : roadPos(kk), jz = c.d[0] ? roadPos(kk) : roadPos(k), ex = jx + d[0] * (ROAD / 2 + 1) - d[1] * LANE, ez = jz + d[1] * (ROAD / 2 + 1) + d[0] * LANE;
        c.turn = { t: 0, a: [p.x, p.z], b: c.d[0] ? [ex, p.z] : [p.x, ez], c: [ex, ez], d, len: Math.hypot(ex - p.x, ez - p.z) * 1.15 }; c.last = -1; c.lastSkip = 1; break;
      } }
    if (c.last >= 0 && Math.abs(along - roadPos(c.last)) > ROAD) c.last = -1;
  }
  c.b.velocity.set(0, 0, 0); c.b.quaternion.setFromEuler(0, c.yaw, 0); p.y = c.T.hy;
  if (Math.abs(p.x) > HALF + 5 || Math.abs(p.z) > HALF + 5) placeCar(c, true);
}

/* ---------- pedestrians: they run, and if they get launched a parachute opens ---------- */
const peds = []; let pedMesh, chuteMesh;
function buildPeds() {
  pedMesh = new THREE.InstancedMesh(mergeGeometries([box(0.62, 0.8, 0.36, 0, 1.15, 0, 0xffffff), box(0.24, 0.75, 0.28, -0.17, 0.38, 0, 0x2c3440), box(0.24, 0.75, 0.28, 0.17, 0.38, 0, 0x2c3440), ball(0.27, 0, 1.82, 0, 0xc98e68), box(0.16, 0.7, 0.2, -0.42, 1.2, 0, 0xffffff), box(0.16, 0.7, 0.2, 0.42, 1.2, 0, 0xffffff)]), vcMat, MAX.peds);
  chuteMesh = new THREE.InstancedMesh(paint(new THREE.SphereGeometry(1.7, 8, 4, 0, 6.3, 0, 1.4).translate(0, 2.8, 0), 0xffffff), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), MAX.peds);
  for (const m of [pedMesh, chuteMesh]) { m.frustumCulled = false; scene.add(m); }
  for (let i = 0; i < MAX.peds; i++) { peds.push({ i, p: new THREE.Vector3(), v: new THREE.Vector3(), yaw: 0, st: 0, ph: rand(6), sp: rand(1.6, 2.6), d: [1, 0] }); pedMesh.setColorAt(i, _c.set(pick([0xe05a3c, 0x3d7fb5, 0xf0c04c, 0x5c9f6d, 0xf2efe8, 0x8a5a9c, 0x33393f]))); chuteMesh.setColorAt(i, _c.set(pick([0xff7043, 0xffd54f, 0x4fc3c7, 0xf5f0e6]))); }
}
function placePed(o, far) { const bx = blockPos((Math.random() * N) | 0), bz = blockPos((Math.random() * N) | 0), E = BLOCK / 2 - 2.6, a = rand(-E, E), s = Math.random() < 0.5 ? 1 : -1, ax = Math.random() < 0.5; o.p.set(bx + (ax ? a : s * E), 0, bz + (ax ? s * E : a)); o.d = ax ? [s, 0] : [0, s]; if (Math.random() < 0.5) o.d = [-o.d[0], -o.d[1]]; o.st = 0; o.v.set(0, 0, 0); o.panic = 0; if (far && Math.hypot(o.p.x - hero.p.x, o.p.z - hero.p.z) < 50) placePed(o, false); }
function launchPed(o, vx, vy, vz) { if (o.st > 0) return; o.st = 1; o.v.set(vx, vy, vz); o.p.y = 0.5; Sound.yelp(o.p.x, o.p.z); }
function updatePeds(dt) {
  for (const o of peds) {
    const dx = o.p.x - hero.p.x, dz = o.p.z - hero.p.z, d = Math.hypot(dx, dz); let chute = 0;
    if (o.st === 1) { o.v.y -= 26 * dt; if (o.v.y < -3.4) { o.v.y = -3.4; chute = 1; o.v.x *= 0.98; o.v.z *= 0.98; } o.p.addScaledVector(o.v, dt); if (o.p.y <= 0) { o.p.y = 0; o.st = 0; o.panic = 6; } }
    else {
      if (d < 34) o.panic = 3; const run = o.panic > 0; if (run) o.panic -= dt; let vx, vz;
      if (run) { vx = (dx / (d || 1)) * 8.5; vz = (dz / (d || 1)) * 8.5; } else { vx = o.d[0] * o.sp; vz = o.d[1] * o.sp; }
      const nx = o.p.x + vx * dt, nz = o.p.z + vz * dt;
      if (!solidAt(nx + Math.sign(vx) * 0.5, 1, o.p.z)) o.p.x = nx; else if (run) o.p.z += Math.sign(vz || 1) * 8 * dt; if (!solidAt(o.p.x, 1, nz + Math.sign(vz) * 0.5)) o.p.z = nz; else if (run) o.p.x += Math.sign(vx || 1) * 8 * dt;
      if (!run) { // turn at the pavement corners
        const E = BLOCK / 2 - 2.6, bx = blockPos(Math.round(o.p.x / PITCH + (N - 1) / 2)), bz = blockPos(Math.round(o.p.z / PITCH + (N - 1) / 2)); if ((o.d[0] && Math.abs(o.p.x - bx) > E && (o.p.x - bx) * o.d[0] > 0) || (o.d[1] && Math.abs(o.p.z - bz) > E && (o.p.z - bz) * o.d[1] > 0)) o.d = o.d[0] ? [0, o.p.z > bz ? -1 : 1] : [o.p.x > bx ? -1 : 1, 0];
      }
      if (Math.abs(o.p.x) > HALF + 9 || Math.abs(o.p.z) > HALF + 9 || (d > 230 && run)) placePed(o, true);
      o.yaw = o.yaw + angDiff(o.yaw, Math.atan2(vx, vz)) * Math.min(1, dt * 10); o.ph += dt * (run ? 17 : 7);
    }
    const fly = o.st === 1; pedMesh.setMatrixAt(o.i, _m.compose(_v.set(o.p.x, o.p.y + (fly ? 0 : Math.abs(Math.sin(o.ph)) * 0.16), o.p.z), _q.setFromEuler(_e.set(fly && !chute ? o.v.y * 0.1 : o.panic > 0 ? 0.25 : 0, o.yaw, fly ? 0 : Math.sin(o.ph) * 0.09)), _s.set(1.15, 1.15, 1.15)));
    chuteMesh.setMatrixAt(o.i, chute ? _m.compose(_v, QID, ONE) : ZERO);
  }
  pedMesh.instanceMatrix.needsUpdate = chuteMesh.instanceMatrix.needsUpdate = true;
}

/* ---------- civic defence: gunship drones and tanks ---------- */
const foes = [], shots = [];
function buildFoes() {
  const vc = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const drone = mergeGeometries([box(2.6, 1.1, 4.4, 0, 0, 0, 0x53606b), box(1.9, 0.8, 1.6, 0, 0.35, 1.9, 0x1d2a33), box(8.4, 0.25, 0.8, 0, 0.2, 0, 0x3a444d), box(0.5, 1.5, 1.2, 0, 0.8, -2.2, 0xd9412f), box(0.6, 0.6, 1.8, -2.4, -0.4, 0.3, 0xe8a32c), box(0.6, 0.6, 1.8, 2.4, -0.4, 0.3, 0xe8a32c)]);
  const rotor = mergeGeometries([cyl(1.9, 1.9, 0.08, -4, 0.5, 0, 0xc9d6db, 14), cyl(1.9, 1.9, 0.08, 4, 0.5, 0, 0xc9d6db, 14)]);
  const hull = mergeGeometries([box(3.8, 1.3, 6.4, 0, 1.35, 0, 0x7d7a58), box(1, 1.5, 7, -2, 0.8, 0, 0x2f302b), box(1, 1.5, 7, 2, 0.8, 0, 0x2f302b), box(2.6, 0.3, 1.6, 0, 2.1, 2, 0x67654a)]);
  const turret = mergeGeometries([box(2.6, 1.2, 3, 0, 2.7, -0.3, 0x6f6c4e), paint(new THREE.CylinderGeometry(0.24, 0.3, 4.6, 8).rotateX(Math.PI / 2).translate(0, 2.8, 3.2), 0x3c3c33), box(0.9, 0.3, 0.9, 0, 3.4, -0.6, 0xd9412f)]);
  for (let i = 0; i < 9; i++) {
    const air = i < 5, g = new THREE.Group(), body = new THREE.Mesh(air ? drone : hull, vc), top = new THREE.Mesh(air ? rotor : turret, air ? new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45 }) : vc); body.castShadow = true; if (!air) top.castShadow = true; g.add(body, top); g.visible = false; scene.add(g);
    foes.push({ air, g, body, top, on: false, p: g.position, v: new THREE.Vector3(), hp: 100, t: 0, a: rand(6), wait: 4 });
  }
  const mg = new THREE.ConeGeometry(0.35, 1.8, 6).rotateX(Math.PI / 2); for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: 0xffdf9a })); m.visible = false; scene.add(m); shots.push({ m, on: false, v: new THREE.Vector3(), t: 0, home: 0 }); }
}
const THREAT_AT = [0, 10000, 200000, 800000, 2000000, 4500000];
function updateFoes(dt) {
  let th = 0; for (let i = 1; i < 6; i++) if (G.score >= THREAT_AT[i]) th = i; if (th > G.threat) { say(['', 'DEFENCE DRONES INBOUND', 'TANKS ROLLING IN', 'THREAT LEVEL 3', 'THREAT LEVEL 4', 'MAXIMUM THREAT'][th], 0, true); Sound.alarm(); } G.threat = th;
  const wantAir = [0, 1, 2, 3, 4, 5][th], wantTank = [0, 0, 1, 2, 3, 4][th]; let air = 0, tank = 0; for (const f of foes) if (f.on) f.air ? air++ : tank++;
  for (const f of foes) {
    if (!f.on) {
      f.wait -= dt; if (f.wait > 0 || (f.air ? air >= wantAir : tank >= wantTank)) continue; f.on = true; f.g.visible = true; f.hp = f.air ? 45 : 110; f.t = rand(2, 4); f.v.set(0, 0, 0);
      if (f.air) { const a = rand(6.28); f.p.set(hero.p.x + Math.cos(a) * 150, 60, hero.p.z + Math.sin(a) * 150); air++; } else { const kx = clamp(Math.round(hero.p.x / PITCH + N / 2), 0, N), s = hero.p.z > 0 ? -1 : 1; f.p.set(roadPos(kx), 0, clamp(hero.p.z + s * 130, -HALF + 6, HALF - 6)); f.axis = 1; tank++; }
      continue;
    }
    const dx = hero.p.x - f.p.x, dz = hero.p.z - f.p.z, d = Math.hypot(dx, dz) || 1; f.t -= dt;
    if (f.air) {
      f.a += dt * 0.35; const R = 34, tx = hero.p.x + Math.cos(f.a) * R, tz = hero.p.z + Math.sin(f.a) * R; let ty = hero.p.y + 21 + Math.sin(f.a * 3) * 4; if (solidAt(f.p.x + f.v.x * 0.7, f.p.y - 3, f.p.z + f.v.z * 0.7)) ty = f.p.y + 24;
      f.v.x = damp(f.v.x, clamp(tx - f.p.x, -34, 34), 1.6, dt); f.v.y = damp(f.v.y, clamp(ty - f.p.y, -16, 20), 2, dt); f.v.z = damp(f.v.z, clamp(tz - f.p.z, -34, 34), 1.6, dt); f.p.addScaledVector(f.v, dt); f.g.rotation.set(0.12, Math.atan2(dx, dz), clamp(-f.v.x * 0.012, -0.4, 0.4)); f.top.rotation.y = Math.sin(G.time * 60) * 0.02;
      if (f.t < 0 && d < 90) { f.t = rand(3, 5) - G.threat * 0.25; shoot(f, 38, 1.1); }
    } else {
      // stay on the road grid: line up on one axis, then the other
      const rx = roadPos(clamp(Math.round(f.p.x / PITCH + N / 2), 0, N)), rz = roadPos(clamp(Math.round(f.p.z / PITCH + N / 2), 0, N)); if (Math.abs(f.p.x - rx) < 1 && Math.abs(f.p.z - rz) < 1) f.axis = Math.abs(dx) > Math.abs(dz) ? 0 : 1;
      let mx = 0, mz = 0; if (d > 34) { if (f.axis) { mz = Math.sign(dz); f.p.x = damp(f.p.x, rx, 3, dt); } else { mx = Math.sign(dx); f.p.z = damp(f.p.z, rz, 3, dt); } }
      f.p.x = clamp(f.p.x + mx * 9 * dt, -HALF + 4, HALF - 4); f.p.z = clamp(f.p.z + mz * 9 * dt, -HALF + 4, HALF - 4); if (mx || mz) f.body.rotation.y += angDiff(f.body.rotation.y, Math.atan2(mx, mz)) * Math.min(1, dt * 4); f.top.rotation.y += angDiff(f.top.rotation.y, Math.atan2(dx, dz)) * Math.min(1, dt * 3);
      if (f.t < 0 && d < 110) { f.t = rand(3.4, 5.4) - G.threat * 0.2; shoot(f, 62, 0.15); }
      if (d < 5 && hero.p.y < 3 && hero.speed > 10) hurtFoe(f, 60);
    }
  }
  for (const s of shots) if (s.on) {
    s.t -= dt; const p = s.m.position; _v.set(hero.p.x, hero.p.y + 5, hero.p.z).sub(p); const d = _v.length(), sp = s.v.length(); if (s.home && s.t > 1.2) s.v.addScaledVector(_v.normalize(), 46 * s.home * dt).setLength(sp); p.addScaledVector(s.v, dt); s.m.lookAt(_v.copy(p).add(s.v)); glow(p.x, p.y, p.z, 0, 0, 0, 1.8, 0.2, 0xff9a3c); if (Math.random() < 0.5) dust(p.x, p.y, p.z, 0, 0, 0, 1.6, 0.7, 0xe8e0d6);
    if (d < 4.3) { hurtHero(s.dmg); endShot(s); } else if (s.t < 0 || p.y < 0.3 || solidAt(p.x, p.y, p.z)) endShot(s);
  }
}
function shoot(f, sp, home) { const s = shots.find((q) => !q.on); if (!s) return; s.on = true; s.m.visible = true; s.t = 3.4; s.home = home; s.dmg = f.air ? 7 : 12; s.m.position.copy(f.p); s.m.position.y += f.air ? -0.6 : 2.8; const lead = 0.45; s.v.set(hero.p.x + hero.v.x * lead, hero.p.y + 5, hero.p.z + hero.v.z * lead).sub(s.m.position).setLength(sp); s.m.position.addScaledVector(s.v, 0.07); Sound.launch(f.p.x, f.p.z); }
function endShot(s) { s.on = false; s.m.visible = false; const p = s.m.position; for (let i = 0; i < 6; i++) glow(p.x, p.y, p.z, rand(-9, 9), rand(-4, 9), rand(-9, 9), rand(3, 6), 0.4, 0xff8a2e); dust(p.x, p.y, p.z, 0, 4, 0, 6, 1, 0x4a4240); hitBuildings(p, 3, 0.45, _v.copy(s.v).normalize().clone(), true); Sound.boom(0.35, p.x, p.z); }
function hurtFoe(f, dmg) { if (!f.on) return; f.hp -= dmg; sparks(f.p.x, f.p.y + 1, f.p.z, 6); if (f.hp > 0) return; f.on = false; f.g.visible = false; f.wait = rand(6, 11); G.objects++; G.foes++; const pts = f.air ? 1200 : 2000; award(pts, 4); say(f.air ? 'DRONE SCRAPPED' : 'TANK CRUSHED', pts); blast(new THREE.Vector3().copy(f.p), 7, 0.8, null); Sound.boom(0.9, f.p.x, f.p.z); for (let i = 0; i < 8; i++) chip(f.p.x, f.p.y + 1, f.p.z, rand(-18, 18), rand(5, 20), rand(-18, 18), rand(0.6, 1.4), 0x59626a); }
function struckEnemy(p, r) { for (const f of foes) if (f.on && Math.hypot(f.p.x - p.x, f.p.y + 1 - p.y, f.p.z - p.z) < r) { hurtFoe(f, 200); return true; } return false; }
