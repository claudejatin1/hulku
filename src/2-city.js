/* ---------- the city: ground, buildings made of breakable cells, props ---------- */
const N = 7, BLOCK = 44, ROAD = 18, PITCH = BLOCK + ROAD, HALF = (N * PITCH + ROAD) / 2;
const blockPos = (i) => (i - (N - 1) / 2) * PITCH;
const roadPos = (k) => (k - N / 2) * PITCH;
const PARKS = new Set(['1,4', '5,2']);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _e = new THREE.Euler();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const QID = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);

function buildGround() {
  const S = 1024, k = S / PITCH;
  const tex = canvasTex(S, S, (g) => {
    g.fillStyle = '#5e5c60'; g.fillRect(0, 0, S, S); speckle(g, S, S, 9000, 0.12);
    const r = (ROAD / 2) * k; // half road at each edge
    g.fillStyle = '#b9ada0'; g.fillRect(r, r, S - 2 * r, S - 2 * r);
    g.fillStyle = '#e2d8c8'; g.fillRect(r, r, S - 2 * r, 5); g.fillRect(r, S - r - 5, S - 2 * r, 5); g.fillRect(r, r, 5, S - 2 * r); g.fillRect(S - r - 5, r, 5, S - 2 * r);
    g.strokeStyle = 'rgba(60,45,35,.24)'; g.lineWidth = 2;
    for (let p = r; p <= S - r; p += 2.6 * k) { g.beginPath(); g.moveTo(p, r); g.lineTo(p, S - r); g.moveTo(r, p); g.lineTo(S - r, p); g.stroke(); }
    const i = r + 4.6 * k; g.fillStyle = '#978b80'; g.fillRect(i, i, S - 2 * i, S - 2 * i);
    g.save(); g.beginPath(); g.rect(r, r, S - 2 * r, S - 2 * r); g.clip(); speckle(g, S, S, 7000, 0.1); g.restore();
    // double centre line and lane dashes (tile edge is the middle of the road)
    g.fillStyle = '#f0b93a'; g.fillRect(3, r * 2, 4, S - 4 * r); g.fillRect(S - 7, r * 2, 4, S - 4 * r); g.fillRect(r * 2, 3, S - 4 * r, 4); g.fillRect(r * 2, S - 7, S - 4 * r, 4);
    g.fillStyle = 'rgba(240,235,225,.85)';
    for (let p = r * 2; p < S - r * 2; p += 62) for (const o of [r * 0.9, S - r * 0.9]) { g.fillRect(o - 2, p, 4, 30); g.fillRect(p, o - 2, 30, 4); }
    for (let j = 0; j < 5; j++) { // zebra crossings
      const o = 10 + j * (r / 5);
      for (const [a, b] of [[r + 6, 46], [S - r - 52, 46]]) { g.fillRect(o, a, 15, b); g.fillRect(S - o - 15, a, 15, b); g.fillRect(a, o, b, 15); g.fillRect(a, S - o - 15, b, 15); }
    }
    g.fillStyle = 'rgba(20,18,20,.5)'; for (let j = 0; j < 14; j++) { g.beginPath(); g.ellipse(srand() * S, srand() < 0.5 ? r * 0.5 : S - r * 0.5, 9, 9, 0, 0, 7); g.fill(); }
  }, { aniso: LOW ? 6 : 12 });
  const geo = new THREE.PlaneGeometry(N * PITCH, N * PITCH); tex.repeat.set(N, N);
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // promenade ring, sea wall and water: the city is an island, so its edge makes sense
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 + 26, 8, HALF * 2 + 26), new THREE.MeshLambertMaterial({ color: 0x57545a })); skirt.position.y = -4.06; skirt.receiveShadow = true; scene.add(skirt);
  const wallG = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([x, z]) => new THREE.BoxGeometry(x ? 2 : HALF * 2 + 26, 2.4, z ? 2 : HALF * 2 + 26).translate(x * (HALF + 12), 1, z * (HALF + 12)));
  const wall = new THREE.Mesh(mergeGeometries(wallG), new THREE.MeshLambertMaterial({ color: 0xc9b49a })); wall.castShadow = !LOW; scene.add(wall);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(1180, 40), new THREE.MeshLambertMaterial({ color: 0x3d7386 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -5; scene.add(sea);
  const hills = []; // far mainland silhouettes
  for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283, r = 620 + srand() * 180, w = 40 + srand() * 90, h = 30 + srand() * srand() * 190; hills.push(new THREE.BoxGeometry(w, h, 40).rotateY(-a + 1.57).translate(Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r)); }
  scene.add(new THREE.Mesh(mergeGeometries(hills), new THREE.MeshBasicMaterial({ color: 0xc99c84, fog: false })));
  for (const p of PARKS) {
    const [i, j] = p.split(',').map(Number);
    const gtex = canvasTex(256, 256, (g) => { g.fillStyle = '#6d8a45'; g.fillRect(0, 0, 256, 256); speckle(g, 256, 256, 5000, 0.18, '30,50,10', '200,220,120'); g.strokeStyle = '#d3bd97'; g.lineWidth = 15; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, 256); g.moveTo(256, 0); g.lineTo(0, 256); g.stroke(); g.beginPath(); g.arc(128, 128, 48, 0, 7); g.stroke(); });
    const l = new THREE.Mesh(new THREE.PlaneGeometry(BLOCK - 7, BLOCK - 7), new THREE.MeshLambertMaterial({ map: gtex })); l.rotation.x = -Math.PI / 2; l.position.set(blockPos(i), 0.06, blockPos(j)); l.receiveShadow = true; scene.add(l);
  }
}

/* ---------- buildings ---------- */
const buildings = [];
const HS = 16, HN = 32, hash = Array.from({ length: HN * HN }, () => []);
const hKey = (x, z) => { const i = Math.floor(x / HS + HN / 2), j = Math.floor(z / HS + HN / 2); return i < 0 || j < 0 || i >= HN || j >= HN ? -1 : j * HN + i; };
const cube = new THREE.BoxGeometry(1, 1, 1);

class Building {
  /* shape(x,y,z) -> 0 none, or a visual scale; roof gear uses scale < 1 */
  constructor(o) {
    Object.assign(this, { tough: 1, lat: 3, kind: 'tower' }, o);
    const { nx, ny, nz } = this, n = nx * ny * nz;
    this.cells = new Uint8Array(n); this.dmg = new Float32Array(n); this.inst = new Int32Array(n).fill(-1); this.floorN = new Int32Array(ny);
    const list = [];
    for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      const s = this.shape(x, y, z); if (!s) continue;
      const i = this.id(x, y, z); this.inst[i] = list.length; list.push({ i, x, y, z, s }); this.floorN[y]++;
    }
    this.list = list; this.total = list.length; this.alive = this.total; this.falls = [];
    const geo = cube.clone(), ext = new Float32Array(list.length * 4); this.ds = new Float32Array(list.length * 2);
    const has = (x, y, z) => x >= 0 && z >= 0 && x < nx && z < nz && this.inst[this.id(x, y, z)] >= 0 && this.list[this.inst[this.id(x, y, z)]].s >= 1;
    const mesh = this.mesh = new THREE.InstancedMesh(geo, cityMats[this.style], list.length);
    const tint = new THREE.Color(this.tint);
    this.base = list.map((c, k) => {
      const plain = this.kind === 'skyway' || c.s < 1, f = plain ? 3 : c.y === 0 && this.kind !== 'landmark' ? 4 : 1;
      ext.set(plain ? [3, 3, 3, 3] : [has(c.x + 1, c.y, c.z) ? 0 : f, has(c.x - 1, c.y, c.z) ? 0 : f, has(c.x, c.y, c.z + 1) ? 0 : f, has(c.x, c.y, c.z - 1) ? 0 : f], k * 4);
      this.ds[k * 2 + 1] = srand();
      const sc = new THREE.Vector3(this.cw * c.s, this.ch * (c.s < 1 ? (this.kind === 'skyway' ? 1 : c.s) : 1), this.cd * c.s);
      const p = new THREE.Vector3(this.x + (c.x + 0.5) * this.cw, c.y * this.ch + sc.y / 2, this.z + (c.z + 0.5) * this.cd);
      mesh.setColorAt(k, c.s < 1 && this.kind !== 'skyway' ? _c.set(0x9c948a) : tint);
      return { p, sc };
    });
    geo.setAttribute('aExt', new THREE.InstancedBufferAttribute(ext, 4));
    this.dsAttr = new THREE.InstancedBufferAttribute(this.ds, 2); this.dsAttr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aDS', this.dsAttr);
    mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh);
    this.w = nx * this.cw; this.d = nz * this.cd; this.h = ny * this.ch; this.cx = this.x + this.w / 2; this.cz = this.z + this.d / 2;
    this.reset(); mesh.computeBoundingSphere(); mesh.boundingSphere.radius *= 1.3;
    const seen = new Set();
    for (let x = this.x; x < this.x + this.w + HS; x += HS / 2) for (let z = this.z; z < this.z + this.d + HS; z += HS / 2) {
      const key = hKey(Math.min(x, this.x + this.w), Math.min(z, this.z + this.d)); if (key >= 0 && !seen.has(key)) { seen.add(key); hash[key].push(this); }
    }
    buildings.push(this);
  }
  id(x, y, z) { return (y * this.nz + z) * this.nx + x; }
  reset() {
    this.alive = this.total; this.falls.length = 0; this.down = false; this.dmg.fill(0); this.floorA = Int32Array.from(this.floorN); this.mesh.visible = true;
    this.list.forEach((c, k) => { this.cells[c.i] = 1; this.ds[k * 2] = 0; this.mesh.setMatrixAt(k, _m.compose(this.base[k].p, QID, this.base[k].sc)); });
    this.mesh.instanceMatrix.needsUpdate = this.dsAttr.needsUpdate = true;
  }
  cellAt(x, y, z) {
    const i = Math.floor((x - this.x) / this.cw), j = Math.floor(y / this.ch), k = Math.floor((z - this.z) / this.cd);
    if (i < 0 || j < 0 || k < 0 || i >= this.nx || j >= this.ny || k >= this.nz) return -1;
    const id = this.id(i, j, k); return this.cells[id] ? id : -1;
  }
  /* damage every cell within r of p. returns number of cells destroyed */
  hit(p, r, power, dir, quiet) {
    if (this.down || p.x < this.x - r || p.x > this.x + this.w + r || p.z < this.z - r || p.z > this.z + this.d + r || p.y > this.h + r) return 0;
    const x0 = Math.max(0, Math.floor((p.x - r - this.x) / this.cw)), x1 = Math.min(this.nx - 1, Math.floor((p.x + r - this.x) / this.cw));
    const y0 = Math.max(0, Math.floor((p.y - r) / this.ch)), y1 = Math.min(this.ny - 1, Math.floor((p.y + r) / this.ch));
    const z0 = Math.max(0, Math.floor((p.z - r - this.z) / this.cd)), z1 = Math.min(this.nz - 1, Math.floor((p.z + r - this.z) / this.cd));
    let gone = 0, touched = 0;
    for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
      const i = this.id(x, y, z); if (!this.cells[i]) continue;
      const k = this.inst[i], b = this.base[k];
      // distance from the hit to the box itself, not its centre
      const dx = Math.max(0, Math.abs(p.x - b.p.x) - this.cw / 2), dy = Math.max(0, Math.abs(p.y - b.p.y) - this.ch / 2), dz = Math.max(0, Math.abs(p.z - b.p.z) - this.cd / 2);
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz); if (dist > r) continue;
      touched++; this.dmg[i] += (power * (1 - (dist / r) * 0.75)) / this.tough;
      this.ds[k * 2] = Math.min(1, this.dmg[i]); this.dsAttr.needsUpdate = true;
      if (this.dmg[i] >= 1) { this.kill(i, dir, power); gone++; }
    }
    if (touched && !quiet) { award(touched * 5, 0.05); }
    if (gone) { award(gone * 60, gone * 0.35); this.settle(dir); mapDirty = true; }
    return gone;
  }
  kill(i, dir, power, silent) {
    const k = this.inst[i], b = this.base[k];
    this.cells[i] = 0; this.alive--; G.cellsGone++; this.floorA[this.list[k].y]--;
    this.mesh.setMatrixAt(k, ZERO); this.mesh.instanceMatrix.needsUpdate = true;
    if (!silent) burstCell(b.p, this.tint, dir, power, this.style);
  }
  /* anything no longer held up from the ground falls; a gutted floor drops everything above it */
  settle(dir) {
    if (this.down) return;
    const { nx, ny, nz, cells } = this, plane = nx * nz, best = this._best || (this._best = new Uint8Array(cells.length)); best.fill(255);
    const buckets = []; for (let i = 0; i <= this.lat; i++) buckets.push([]);
    for (let i = 0; i < plane; i++) if (cells[i]) { best[i] = 0; buckets[0].push(i); }
    for (let c = 0; c <= this.lat; c++) for (let q = 0; q < buckets[c].length; q++) {
      const i = buckets[c][q]; if (best[i] !== c) continue;
      const y = (i / plane) | 0, r = i - y * plane, z = (r / nx) | 0, x = r - z * nx;
      const go = (j, cost) => { if (cells[j] && cost <= this.lat && cost < best[j]) { best[j] = cost; buckets[cost].push(j); } };
      if (y < ny - 1) go(i + plane, c); if (y > 0) go(i - plane, c + 1);
      if (x > 0) go(i - 1, c + 1); if (x < nx - 1) go(i + 1, c + 1); if (z > 0) go(i - nx, c + 1); if (z < nz - 1) go(i + nx, c + 1);
    }
    let cut = -1;
    if (this.kind !== 'skyway') for (let y = 0; y < ny - 1; y++) if (this.floorA[y] < this.floorN[y] * 0.6 && this.floorN[y] > 1) { cut = y; break; }
    if (cut < 0 && this.kind !== 'skyway' && this.alive < this.total * 0.3) cut = 0;
    const loose = [];
    for (let k = 0; k < this.list.length; k++) { const c = this.list[k]; if (cells[c.i] && (best[c.i] === 255 || (cut >= 0 && c.y >= cut))) loose.push(k); }
    if (loose.length) this.drop(loose, cut >= 0, dir);
  }
  drop(loose, major, dir) {
    let base = Infinity, top = 0; const pv = new THREE.Vector3();
    for (const k of loose) { const c = this.list[k]; this.cells[c.i] = 0; this.floorA[c.y]--; this.alive--; G.cellsGone++; base = Math.min(base, this.base[k].p.y - this.ch / 2); top = Math.max(top, this.base[k].p.y); pv.add(this.base[k].p); }
    pv.divideScalar(loose.length); pv.y = base;
    const d = dir && (dir.x || dir.z) ? new THREE.Vector3(dir.x, 0, dir.z).normalize() : new THREE.Vector3(rand(-1, 1), 0, rand(-1, 1)).normalize();
    const tall = major && top - base > 20;
    this.falls.push({ list: loose, y: 0, v: major ? 1 : 3, ang: 0, av: 0, aa: tall ? rand(0.10, 0.2) : rand(0.02, 0.12), axis: new THREE.Vector3(d.z, 0, -d.x), pv, major, base, n: loose.length, t: 0 });
    award(loose.length * 40, major ? 5 : 1);
    if (major) this.razed(top);
  }
  razed(top) {
    if (this.counted) return; this.counted = true;
    G.buildings++; const sky = this.h > 60, pts = Math.round((1000 + this.total * 45) / 100) * 100;
    award(pts, sky ? 12 : 6); say(sky ? 'SKYSCRAPER DOWN' : 'BUILDING DOWN', pts, sky);
    G.health = Math.min(100, G.health + (sky ? 14 : 5)); addShake(sky ? 1.5 : 0.8, this.cx, this.cz); Sound.collapse(sky ? 1.4 : 0.8, this.cx, this.cz);
    if (sky) { G.slow = 0.4; G.slowT = 0.7; }
  }
  update(dt) {
    for (let fi = this.falls.length - 1; fi >= 0; fi--) {
      const f = this.falls[fi]; f.t += dt; f.v += 25 * dt; f.y += f.v * dt; f.av += f.aa * dt; f.ang += f.av * dt;
      _q.setFromAxisAngle(f.axis, f.ang); let left = 0, struck = 0;
      const samples = f.major ? 4 : 1;
      for (let a = 0; a < f.list.length; a++) {
        const k = f.list[a], b = this.base[k];
        _v.copy(b.p).sub(f.pv).applyQuaternion(_q).add(f.pv); _v.y -= f.y;
        if (_v.y < 1.2) {
          this.mesh.setMatrixAt(k, ZERO); 
          if (Math.random() < 0.55) burstCell(_v2.set(_v.x, 2, _v.z), this.tint, null, 0.7, this.style);
          if (Math.random() < 0.3) addRubble(_v.x + rand(-3, 3), _v.z + rand(-3, 3), this.tint);
          if (Math.random() < 0.1) blastSmall(_v.x, _v.z, 7);
          continue;
        }
        f.list[left++] = k; this.mesh.setMatrixAt(k, _m.compose(_v, _q, b.sc));
        if (struck < samples && Math.random() < 0.025) { // topple into the neighbours
          struck++; const o = solidAt(_v.x, _v.y, _v.z);
          if (o && o.b !== this) { o.b.hit(_v2.copy(_v), 5.5, f.major ? 0.8 : 0.4, _v.clone().sub(f.pv).setY(0).normalize()); Sound.glass(_v.x, _v.z); }
        }
      }
      f.list.length = left; this.mesh.instanceMatrix.needsUpdate = true;
      if (f.major) { // crush the floors underneath as the mass comes down
        const low = f.base - f.y;
        for (let k = 0; k < this.list.length; k++) { const c = this.list[k]; if (this.cells[c.i] && this.base[k].p.y > low) this.kill(c.i, null, 0.8, Math.random() < 0.6); }
        if (Math.random() < 0.7) for (let q = 0; q < 2; q++) dust(this.cx + rand(-0.6, 0.6) * this.w, rand(1, 6), this.cz + rand(-0.6, 0.6) * this.d, rand(-9, 9), rand(2, 9), rand(-9, 9), rand(9, 17), rand(1.6, 3), 0xb9a48f);
        mapDirty = true;
      }
      if (!left) { this.falls.splice(fi, 1); }
    }
    if (!this.alive && !this.falls.length) { this.down = true; this.mesh.visible = false; }
  }
}
let mapDirty = true;

const _hit = { b: null, i: 0 };
function solidAt(x, y, z) {
  const key = hKey(x, z); if (key < 0 || y < 0) return null;
  const l = hash[key]; for (let a = 0; a < l.length; a++) { const i = l[a].cellAt(x, y, z); if (i >= 0) { _hit.b = l[a]; _hit.i = i; return _hit; } }
  return null;
}
/* highest standing surface under a point, at or below y */
function floorAt(x, y, z) {
  const key = hKey(x, z); if (key < 0) return 0; let top = 0;
  for (const b of hash[key]) {
    const i = Math.floor((x - b.x) / b.cw), k = Math.floor((z - b.z) / b.cd); if (i < 0 || k < 0 || i >= b.nx || k >= b.nz) continue;
    for (let j = Math.min(b.ny - 1, Math.floor((y + 0.05) / b.ch)); j >= 0; j--) { const id = b.id(i, j, k); if (b.cells[id]) { const c = b.base[b.inst[id]]; const t = c.p.y + c.sc.y / 2; if (t <= y + 0.05) { top = Math.max(top, t); break; } } }
  }
  return top;
}
function hitBuildings(p, r, power, dir, quiet) { let n = 0; for (const b of buildings) n += b.hit(p, r, power, dir, quiet); return n; }

const TINTS = [[0xffffff, 0xcfe6ea, 0xb7d3e0], [0xffffff, 0xe7d3bb, 0xd7dcd6], [0xffffff, 0xe0b294, 0xf0d7b4, 0xc78f86], [0xffffff, 0xf3cfa6, 0xe4d9c4], [0xffffff, 0xb0a3a0, 0x9fb4ba]];
function towerShape(nx, ny, nz, type) {
  const roof = ny - 1, gx = (srand() * nx) | 0, gz = (srand() * nz) | 0;
  return (x, y, z) => {
    if (y === roof) return ((x === gx && z === gz) || (x === nx - 1 - gx && z === nz - 1 - gz && nx > 2)) && type !== 'setback' && type !== 'spire' ? 0.55 : 0;
    const f = y / (ny - 1), edge = Math.min(x, z, nx - 1 - x, nz - 1 - z);
    if (type === 'setback') return edge >= (f > 0.82 ? 2 : f > 0.55 ? 1 : 0) || (nx < 5 && f > 0.82 && edge >= 1) ? 1 : 0;
    if (type === 'spire') return edge >= (f > 0.9 ? 2 : f > 0.72 ? 1 : 0) ? 1 : 0;
    if (type === 'L') return x < nx / 2 || z < nz / 2 || y < ny * 0.35 ? 1 : 0;
    if (type === 'twin') return y < 3 || x < 2 || x > nx - 3 || (y > ny * 0.55 && y < ny * 0.55 + 2 && z > 0 && z < nz - 1) ? 1 : 0;
    return 1;
  };
}
function addTower(cx, cz, nx, nz, floors, style, type, kind) {
  const cw = 5, ch = 4.5, ny = floors + 1;
  return new Building({ x: cx - (nx * cw) / 2, z: cz - (nz * cw) / 2, nx, ny, nz, cw, ch, cd: cw, style, tint: spick(TINTS[style]), shape: towerShape(nx, ny, nz, type), tough: floors > 14 ? 1.4 : floors < 5 ? 1 : 1.2, kind: kind || 'tower' });
}
function buildCity() {
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    if (PARKS.has(i + ',' + j)) continue;
    const x = blockPos(i), z = blockPos(j), dc = Math.hypot(i - 3, j - 3);
    if (i === 3 && j === 3) { addTower(x, z, 6, 6, 27, 0, 'spire', 'landmark'); continue; }
    const core = Math.max(0, 1 - dc / 4.4), r = srand();
    if (dc < 2.3 && r < 0.62) { // one big tower on a block
      const type = spick(['setback', 'box', 'twin', 'setback']), fl = 13 + ((srand() * 9 + core * 5) | 0);
      addTower(x, z, 6, type === 'twin' ? 4 : 5, fl, spick([0, 0, 1, 3, 4]), type);
    } else if (r < 0.5) { // two slabs
      const v = srand() < 0.5;
      for (const s of [-1, 1]) addTower(x + (v ? s * 9.5 : 0), z + (v ? 0 : s * 9.5), v ? 3 : 6, v ? 6 : 3, 4 + ((srand() * 6 + core * 7) | 0), spick([1, 2, 3, 4]), spick(['box', 'box', 'L']));
    } else { // four corner buildings
      for (const a of [-1, 1]) for (const b of [-1, 1]) if (srand() < 0.94) addTower(x + a * 9.5, z + b * 9.5, 3, 3, 3 + ((srand() * 5 + core * 7) | 0), spick([1, 2, 2, 3, 4]), 'box');
    }
  }
  // the skyway: an elevated highway down one avenue, held up by pillars that can be knocked out
  const L = 20, cw = (N * PITCH) / (L * 4);
  for (let s = 0; s < 4; s++) new Building({
    x: roadPos(1) - 7.5, z: -(N * PITCH) / 2 + s * L * cw, nx: 3, ny: 5, nz: L, cw: 5, ch: 3, cd: cw, style: 5, tint: 0xd8cfc2, kind: 'skyway', lat: 4, tough: 0.9,
    shape: (x, y, z) => (y === 3 ? 1 : y < 3 ? (x === 1 && z % 5 === 2 ? 0.5 : 0) : (x !== 1 && z % 5 === 0 ? 0.12 : 0)),
  });
  G.cellsTotal = buildings.reduce((n, b) => n + b.total, 0);
}

/* ---------- small street props, all instanced ---------- */
function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const cyl = (a, b, h, x, y, z, c, s = 7) => paint(new THREE.CylinderGeometry(a, b, h, s).translate(x, y, z), c);
const ball = (r, x, y, z, c, d = 0) => paint(new THREE.IcosahedronGeometry(r, d).translate(x, y, z), c);
const PROPS = {
  tree: { pts: 60, r: 1.6, h: 5, geo: () => [cyl(0.22, 0.34, 2.6, 0, 1.3, 0, 0x6b4a34), ball(1.7, 0, 3.8, 0, 0x5f8a3e), ball(1.25, 0.9, 3.1, 0.4, 0x779b45), ball(1.2, -0.8, 3.3, -0.5, 0x4e7838)] },
  lamp: { pts: 80, r: 0.8, h: 7, geo: () => [cyl(0.1, 0.17, 7, 0, 3.5, 0, 0x39424a), box(0.14, 0.14, 2.2, 0, 6.95, 1, 0x39424a), box(0.42, 0.16, 0.9, 0, 6.85, 1.9, 0xffe2a0)] },
  signal: { pts: 100, r: 0.8, h: 6, geo: () => [cyl(0.12, 0.17, 5.6, 0, 2.8, 0, 0x2f363c), box(0.12, 0.12, 4.2, 0, 5.5, 2, 0x2f363c), box(0.5, 1.4, 0.5, 0, 5, 3.9, 0xe0a52c), box(0.3, 0.3, 0.54, 0, 5.45, 3.92, 0xe5432e), box(0.3, 0.3, 0.54, 0, 5, 3.92, 0x7a5a1a), box(0.3, 0.3, 0.54, 0, 4.55, 3.92, 0x3fbf6b)] },
  bench: { pts: 40, r: 1.1, h: 1, geo: () => [box(2.4, 0.14, 0.7, 0, 0.55, 0, 0x9a6a42), box(2.4, 0.6, 0.12, 0, 0.95, -0.34, 0x9a6a42), box(0.14, 0.55, 0.6, -1, 0.27, 0, 0x30363a), box(0.14, 0.55, 0.6, 1, 0.27, 0, 0x30363a)] },
  hydrant: { pts: 40, r: 0.5, h: 1, geo: () => [cyl(0.24, 0.28, 0.85, 0, 0.42, 0, 0xd8432f), ball(0.27, 0, 0.9, 0, 0xd8432f), box(0.8, 0.2, 0.2, 0, 0.6, 0, 0xefe2cc)] },
  kiosk: { pts: 120, r: 1.8, h: 3, geo: () => [box(2.8, 2.3, 2.2, 0, 1.15, 0, 0x3a7d76), box(3.3, 0.22, 2.9, 0, 2.5, 0.2, 0xe8683f), box(2.2, 0.9, 0.1, 0, 1.55, 1.12, 0xf5e4bd)] },
  bin: { pts: 30, r: 0.5, h: 1, geo: () => [cyl(0.4, 0.34, 1.1, 0, 0.55, 0, 0x476257)] },
};
const props = [];
const vcMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
function buildProps() {
  const at = {}; for (const k in PROPS) at[k] = [];
  const put = (k, x, z, r = 0, s = 1) => at[k].push({ x, z, r, s });
  const E = BLOCK / 2 - 1.4;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = blockPos(i), z = blockPos(j);
    for (let s = 0; s < 4; s++) { // four sides of each block
      const c = Math.cos(s * Math.PI / 2), n = Math.sin(s * Math.PI / 2), P = (a, b) => [x + a * c - b * n, z + a * n + b * c], yaw = -s * Math.PI / 2;
      put('lamp', ...P(-8, E), yaw); if (srand() < 0.7) put('tree', ...P(3, E - 0.6), srand() * 6, 0.8 + srand() * 0.5); if (srand() < 0.55) put('tree', ...P(13, E - 0.6), srand() * 6, 0.8 + srand() * 0.5);
      if (srand() < 0.5) put('bench', ...P(8, E - 0.8), yaw); if (srand() < 0.35) put('hydrant', ...P(-14, E)); if (srand() < 0.16) put('kiosk', ...P(-2.5, E - 1.6), yaw); if (srand() < 0.4) put('bin', ...P(17, E));
      if (s % 2 === 0) put('signal', ...P(E, E), yaw);
    }
    if (PARKS.has(i + ',' + j)) for (let t = 0; t < 26; t++) { const a = srand() * 6.28, r = 6 + srand() * 13; put('tree', x + Math.cos(a) * r, z + Math.sin(a) * r, a, 1 + srand() * 0.9); }
  }
  for (const k in PROPS) {
    const T = PROPS[k], mesh = new THREE.InstancedMesh(mergeGeometries(T.geo()), vcMat, at[k].length); mesh.castShadow = k !== 'bin' && k !== 'hydrant'; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
    at[k].forEach((a, i) => props.push({ T, k, mesh, i, home: new THREE.Vector3(a.x, 0, a.z), r: a.r, s: a.s, p: new THREE.Vector3(), q: new THREE.Quaternion(), v: new THREE.Vector3(), w: new THREE.Vector3(), st: 0, t: 0 }));
  }
  resetProps();
}
function drawProp(o, s = o.s) { o.mesh.setMatrixAt(o.i, _m.compose(o.p, o.q, _s.set(s, s, s))); o.mesh.instanceMatrix.needsUpdate = true; }
function resetProps() { for (const o of props) { o.st = 0; o.p.copy(o.home); o.q.setFromEuler(_e.set(0, o.r, 0)); drawProp(o); } }
/* st: 0 standing, 1 flying, 2 gone */
function knockProp(o, vx, vy, vz) {
  if (o.st) return; o.st = 1; o.t = rand(2.5, 4.5); o.v.set(vx + rand(-4, 4), vy, vz + rand(-4, 4)); o.w.set(rand(-7, 7), rand(-4, 4), rand(-7, 7));
  G.objects++; award(o.T.pts, 0.5);
  if (o.k === 'hydrant') fountains.push({ p: o.home, t: 7 }); if (o.k === 'lamp' || o.k === 'signal') sparks(o.p.x, 3, o.p.z, 8);
  if (o.k === 'tree') for (let i = 0; i < 5; i++) chip(o.p.x, 4, o.p.z, vx * 0.4 + rand(-6, 6), rand(4, 12), vz * 0.4 + rand(-6, 6), 0.35, 0x6f9440);
  Sound.clank(o.p.x, o.p.z);
}
const fountains = [];
function updateProps(dt) {
  for (const o of props) if (o.st === 1) {
    o.t -= dt; o.v.y -= 30 * dt; o.p.addScaledVector(o.v, dt);
    if (o.p.y < 0.2) { o.p.y = 0.2; o.v.y *= -0.35; o.v.x *= 0.7; o.v.z *= 0.7; o.w.multiplyScalar(0.6); }
    _q.setFromEuler(_e.set(o.w.x * dt, o.w.y * dt, o.w.z * dt)); o.q.premultiply(_q);
    if (o.t < 0) { o.st = 2; drawProp(o, 0); } else drawProp(o, o.s * Math.min(1, o.t * 2));
  }
  for (let i = fountains.length - 1; i >= 0; i--) { const f = fountains[i]; f.t -= dt; if (f.t < 0) { fountains.splice(i, 1); continue; } dust(f.p.x, 0.5, f.p.z, rand(-1.5, 1.5), rand(13, 18), rand(-1.5, 1.5), 1.6, 0.8, 0xdff2f7, 16); }
}
