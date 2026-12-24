/* ---------- Kharvold, the Buried King: a colossal basalt warrior ---------- */
function rock(rx, ry, rz, x, y, z, hex, opt = {}) { // lumpy ellipsoid
  const g = new THREE.IcosahedronGeometry(1, opt.d ?? 2), p = g.attributes.position, amp = opt.n ?? 0.09;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), n = 1 + amp * (Math.sin(a * 7.1 + b * 3.7 + x) + Math.sin(b * 8.3 - c * 5.9 + y) + Math.sin(c * 9.7 + a * 4.1)) * 0.6; p.setXYZ(i, a * rx * n, b * ry * n, c * rz * n); }
  if (opt.rx) g.rotateX(opt.rx); if (opt.rz) g.rotateZ(opt.rz); g.translate(x, y, z); g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(g, hex);
}
function spike(r, h, x, y, z, rx, rz, hex, sides = 5) { const g = new THREE.ConeGeometry(r, h, sides).translate(0, h / 2, 0).rotateX(rx).rotateZ(rz).translate(x, y, z).toNonIndexed(); g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(g, hex); }
function tidy(list) { return mergeGeometries(list.map((g) => { const q = g.index ? g.toNonIndexed() : g; if (q.attributes.uv) q.deleteAttribute('uv'); return q; })); }
const V3 = (a) => new THREE.Vector3(...a);
function mus(a, b, r, hex, o = {}) { // a muscle: fat ellipsoid between two points
  const A = V3(a), B = V3(b), d = B.clone().sub(A), L = d.length(), g = rock(r * (o.w || 1), L / 2 * (o.over || 1.22), r, 0, 0, 0, hex, { d: o.d ?? 2, n: o.n ?? 0.05 });
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); const m = A.add(B).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); return g;
}
const slab = (w, h, d, x, y, z, hex, rx = 0, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z); g.deleteAttribute('uv'); return paint(g, hex); };
const tube = (r1, r2, h, x, y, z, hex, rx = 0, rz = 0, n = 9) => { const g = new THREE.CylinderGeometry(r1, r2, h, n).toNonIndexed(); g.rotateX(rx).rotateZ(rz).translate(x, y, z); g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(g, hex); };
function lock3(a, b, r, hex) { const A = V3(a), d = V3(b).sub(A), L = d.length(), g = new THREE.ConeGeometry(r, L, 5).translate(0, L / 2, 0).toNonIndexed(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...a); g.computeVertexNormals(); g.deleteAttribute('uv'); return paint(g, hex); }
const VS = (a, b) => a.map((v, i) => v - b[i]), VA = (a, b) => a.map((v, i) => v + b[i]), VM = (a, t) => a.map((v) => v * t), VL = (a) => Math.hypot(...a), VN = (a) => VM(a, 1 / (VL(a) || 1)), VX = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], VMIX = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const spline = (p, t) => { const n = p.length - 1, f = Math.min(n - 1e-6, t * n), i = f | 0, u = f - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(n, i + 2)]; return b.map((_, q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * u + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * u * u + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * u * u * u)); };
function strand(p, r, hex, seg = 9, sides = 5, flat = 1) { // tapered lock along a curve
  const v = [], ring = [], pt = []; for (let i = 0; i <= seg; i++) pt.push(spline(p, i / seg)); let up = [0.31, 0.2, 0.93];
  for (let i = 0; i <= seg; i++) { const d = VN(VS(pt[Math.min(seg, i + 1)], pt[Math.max(0, i - 1)])), s = VN(VX(d, up)); up = VN(VX(s, d)); const R = r(i / seg); ring.push(Array.from({ length: sides }, (_, k) => { const a = k / sides * 6.283; return VA(pt[i], VA(VM(s, Math.cos(a) * R), VM(up, Math.sin(a) * R * flat))); })); }
  for (let i = 0; i < seg; i++) for (let k = 0; k < sides; k++) { const a = ring[i][k], b = ring[i][(k + 1) % sides], c = ring[i + 1][k], d = ring[i + 1][(k + 1) % sides]; v.push(...a, ...c, ...b, ...b, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.computeVertexNormals(); return paint(g, hex);
}
function braid(p, r, hexes, n = 11, out = []) { for (let i = 0; i < n; i++) { const t = i / n, a = spline(p, t), b = spline(p, Math.min(1, t + 1.25 / n)), d = VN(VS(b, a)), s = VN(VX(d, [0.1, 0.1, 1])), R = r * (1 - t * 0.45), q = i % 2 ? 1 : -1; out.push(mus(VA(a, VM(s, q * R * 0.55)), VA(b, VM(s, -q * R * 0.25)), R * 0.72, hexes[i % hexes.length], { d: 1, n: 0.03, over: 1.35 })); } const e = p[p.length - 1], d = VN(VS(e, p[p.length - 2])); out.push(ringAt(VA(e, VM(d, -0.05)), d, r * 0.62, 0.09, BRZ, 9)); for (let i = 0; i < 4; i++) out.push(lock3(e, VA(e, VA(VM(d, 0.55), [(i - 1.5) * 0.07, 0, (i % 2) * 0.08])), r * 0.38, hexes[0])); return out; }
function ringAt(c, axis, R, r, hex, seg = 14, tubeSeg = 4) { const g = new THREE.TorusGeometry(R, r, tubeSeg, seg).toNonIndexed(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), V3(VN(axis)))); g.translate(...c); g.deleteAttribute('uv'); g.computeVertexNormals(); return paint(g, hex); }
function cuff(a, b, r1, r2, hex, n = 16) { const A = V3(a), d = V3(b).sub(A), h = d.length(), g = new THREE.CylinderGeometry(r2, r1, h, n, 1).toNonIndexed(); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...VMIX(a, b, 0.5)); g.deleteAttribute('uv'); g.computeVertexNormals(); return paint(g, hex); }
function chain(p, n, r, hex, out) { for (let i = 0; i < n; i++) { const a = spline(p, i / n), b = spline(p, Math.min(1, (i + 1) / n)), d = VN(VS(b, a)), side = VN(VX(d, [0.2, 0.1, 1])), ax = i % 2 ? side : VX(side, d); const g = new THREE.TorusGeometry(r, r * 0.3, 5, 9).toNonIndexed(); g.scale(0.72, 1.15, 1); const m = new THREE.Matrix4().makeBasis(V3(VX(d, ax)), V3(d), V3(ax)); g.applyMatrix4(m); g.translate(...a); g.deleteAttribute('uv'); g.computeVertexNormals(); out.push(paint(g, hex)); } }
function shard(c, w, h, d, hex, rot, seed) { const g = new THREE.BoxGeometry(w, h, d, 2, 3, 2).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = (q) => ((Math.sin(x * 12.9 * q + y * 78.2 + z * 37.7 * q + seed * 5.1) * 43758.5) % 1) * 0.085, t = Math.max(0, y / h) * 0.75; p.setXYZ(i, x * (1 - t) + n(1) * w * 1.4, y + n(2) * h * 0.8, z * (1 - t * 0.7) + n(3) * d * 1.4); } g.computeVertexNormals(); g.rotateX(rot[0]).rotateZ(rot[2]).rotateY(rot[1]).translate(...c); g.deleteAttribute('uv'); return paint(g, hex); }

const BRZ = 0xc08a45, BRZ2 = 0x8f6230, STONE = 0xa9a49b, STONE2 = 0x8a857d, HAIR = [0xf1ece0, 0xdcd5c6, 0xfaf6ec, 0xc9c1b1], IRON = 0x6d6a68, CLOTH = 0x6d1f26, LEATH = 0x4b3328;

const heat = { value: 0.2 }, hurtGlow = { value: 0 };
const gearMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const emberMat = new THREE.MeshBasicMaterial({ color: 0xff8a1e });
/* basalt skin. The slow-changing noise is baked per vertex, only the vein lines are worked out per pixel */
const skinMat = new THREE.MeshLambertMaterial({ color: 0x5f5a5e });
skinMat.onBeforeCompile = (s) => {
  s.uniforms.uHeat = heat; s.uniforms.uHurt = hurtGlow;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ao; attribute vec4 aVein; varying float vAO; varying vec4 vVein; varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAO=ao; vVein=aVein; vO=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
    varying float vAO; varying vec4 vVein; varying vec3 vO; uniform float uHeat,uHurt;
    vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453)*.8+.1;}
    float edge(vec3 x){vec3 n=floor(x),f=fract(x),o=step(f,vec3(.5));float a=8.,b=8.;for(int k=0;k<8;k++){vec3 g=vec3(float(k&1),float((k>>1)&1),float((k>>2)&1))-o;vec3 r=g+h3(n+g)-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(b)-sqrt(a);}`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      float cd=edge(vVein.xyz),core=(1.-smoothstep(.008,.034,cd))*vVein.w,halo=(1.-smoothstep(0.,.2,cd))*vVein.w;
      vec3 gq=floor(vO*9.); float grit=fract(sin(dot(gq,vec3(12.9,78.2,37.7)))*43758.5);
      diffuseColor.rgb*=(.9+.16*grit)*mix(.33,1.1,vAO); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.02,.02),(1.-smoothstep(.03,.1,cd))*vVein.w*.7);`)
    .replace('#include <emissivemap_fragment>', `float rimv=1.-max(0.,dot(normalize(vNormal),normalize(vViewPosition)));
      totalEmissiveRadiance+=vec3(1.,.30,.025)*(core*2.3+halo*halo*.26)*(.12+uHeat*1.35)+vec3(.30,.32,.38)*pow(rimv,4.)*.35+vec3(.7,.06,.03)*uHurt;`);
};
const bytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0)).buffer;
const BONE = {}; // name -> { b: bone, at: position in the sculpt }
function skinGeo(name) {
  const M = MESH[name], P = new Int16Array(bytes(M.p)), Nn = new Int8Array(bytes(M.n)), A = new Uint8Array(bytes(M.a)), n = A.length, p = new Float32Array(n * 3), nr = new Float32Array(n * 3), ao = new Float32Array(n), vein = new Float32Array(n * 4);
  const hsh = (x, y, z) => { const q = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return q - Math.floor(q); }, ns = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k); let r = 0; for (let q = 0; q < 8; q++) { const u = q & 1, v = (q >> 1) & 1, w = q >> 2; r += hsh(i + u, j + v, k + w) * (u ? a : 1 - a) * (v ? b : 1 - b) * (w ? c : 1 - c); } return r; };
  for (let i = 0; i < n * 3; i++) { p[i] = P[i] / 2500; nr[i] = Nn[i] / 127; }
  for (let i = 0; i < n; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2], w = (o) => ns(x * 1.7 + o, y * 1.7 + o, z * 1.7 + o); ao[i] = A[i] / 255; vein[i * 4] = (x * 1.05 + 0.35 * w(0)) * 1.12; vein[i * 4 + 1] = (y * 0.62 + 0.35 * w(9)) * 1.12; vein[i * 4 + 2] = (z * 1.05 + 0.35 * w(5)) * 1.12;
    const sm = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; let reg = sm(0.38, 0.6, ns(x * 0.62 + 3.1, y * 0.62 + 3.1, z * 0.62 + 3.1) + 0.16 * sm(6, 8.4, y) + (Math.abs(x) > 2.4 ? 0.14 : 0)); if (name === 'head') reg *= 0.5; vein[i * 4 + 3] = reg * (1 - 0.8 * sm(1.2, 0.3, y)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nr, 3)); g.setAttribute('ao', new THREE.BufferAttribute(ao, 1)); g.setAttribute('aVein', new THREE.BufferAttribute(vein, 4)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(M.i)), 1)); return g;
}
function bone(name, parent, at) { const b = new THREE.Bone(), o = parent ? BONE[parent].at : [0, 0, 0]; b.position.set(at[0] - o[0], at[1] - o[1], at[2] - o[2]); if (parent) BONE[parent].b.add(b); BONE[name] = { b, at }; return b; }
/* everything is modelled in place, then hung on a bone */
function hang(name, geo, mat, shadow = true) { const m = new THREE.Mesh(geo, mat), a = BONE[name].at; m.position.set(-a[0], -a[1], -a[2]); m.castShadow = shadow; m.receiveShadow = true; BONE[name].b.add(m); return m; }
const ELB = 6.2, S0 = 0.84; // elbow height, sculpt units to metres
const hero = { p: new THREE.Vector3(0, 0, 0), v: new THREE.Vector3(), yaw: 0, speed: 0, ground: true, run: false, act: null, actT: 0, combo: 0, comboT: 0, held: null, cd: { roar: 0, smash: 0, punch: 0 }, jumpT: 0, dive: false, fallTop: 0, ph: 0, scale: 1, land: 0, smashed: 0, wall: 0, pose: {} };
const rig = {};
function buildHero() {
  const root = rig.root = new THREE.Group(), body = rig.body = new THREE.Group(); body.scale.setScalar(S0); root.add(body); scene.add(root);
  bone('hips', null, [0, 5.0, 0]); body.add(BONE.hips.b); bone('torso', 'hips', [0, 5.7, 0]); bone('head', 'torso', [0, 9.05, 0.1]); bone('beard', 'head', [0, 9.2, 0.75]); bone('mane', 'head', [0, 10.1, -0.3]);
  for (const s of [1, -1]) { bone('arm' + s, 'torso', [s * 2.2, 8.05, 0]); bone('fore' + s, 'arm' + s, [s * 2.98, ELB, -0.08]); bone('thigh' + s, 'hips', [s * 0.8, 4.85, 0]); bone('shin' + s, 'thigh' + s, [s * 1.12, 2.78, 0.1]); bone('foot' + s, 'shin' + s, [s * 1.28, 0.62, -0.08]); }
  bone('paul', 'torso', [2.1, 8.2, 0]); for (const [n, x, z] of [['kf', 0, 0.95], ['kb', 0, -0.95], ['kl', 1.25, 0], ['kr', -1.25, 0]]) bone(n, 'hips', [x, 5.3, z]);
  /* the skinned body: weights come from soft planes across each joint */
  const g = skinGeo('body'), p = g.attributes.position, n = p.count, names = ['hips', 'torso', 'arm1', 'fore1', 'arm-1', 'fore-1', 'thigh1', 'shin1', 'foot1', 'thigh-1', 'shin-1', 'foot-1'], si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), sm = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), s = x > 0 ? 1 : -1, ax = Math.abs(x), o = s > 0 ? 2 : 4, l = s > 0 ? 6 : 9, w = {}, put = (k, v) => { if (v > 0.001) w[k] = (w[k] || 0) + v; };
    const line = 1.68 + (8.7 - y) * 0.2, arm = y > 3.4 ? sm(-0.3, 0.32, ax - line) * (y < 6 ? (ax > 2.25 ? 1 : 0) : 1) : 0; const el = sm(0.38, -0.38, y - ELB - (ax - 2.98) * 0.35); put(o, arm * (1 - el)); put(o + 1, arm * el);
    const rest = 1 - arm, leg = sm(5.15, 4.3, y) * sm(-0.12, 0.25, ax + (4.6 - y) * 0.4), up = sm(5.2, 6.4, y) * (1 - leg), kn = sm(3.15, 2.4, y), an = sm(0.95, 0.5, y); put(1, rest * up); put(0, rest * (1 - leg) * (1 - up / Math.max(1e-4, 1 - leg || 1))); put(l, rest * leg * (1 - kn)); put(l + 1, rest * leg * kn * (1 - an)); put(l + 2, rest * leg * kn * an);
    const e = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 4), t = e.reduce((a, b) => a + b[1], 0) || 1; if (!e.length) e.push([0, 1]); e.forEach(([k, v], q) => { si[i * 4 + q] = +k; sw[i * 4 + q] = v / t; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); body.updateMatrixWorld(true); root.updateMatrixWorld(true);
  const sk = new THREE.SkinnedMesh(g, skinMat); sk.castShadow = sk.receiveShadow = true; sk.frustumCulled = false; body.add(sk); sk.updateMatrixWorld(true); sk.bind(new THREE.Skeleton(names.map((q) => BONE[q].b)));
  hang('head', skinGeo('head'), skinMat); hang('fore1', skinGeo('hand1'), skinMat); hang('fore-1', skinGeo('hand-1'), skinMat);
  dressHero();
  Object.assign(rig, { hips: BONE.hips.b, torso: BONE.torso.b, head: BONE.head.b, beard: BONE.beard.b, mane: BONE.mane.b, paul: BONE.paul.b, arm: {}, fore: {}, thigh: {}, shin: {}, foot: {} }); for (const k of ['arm', 'fore', 'thigh', 'shin', 'foot']) for (const s of [1, -1]) rig[k][s] = BONE[k + s].b;
}
function dressHero() {
  const L = {}, G_ = (k) => L[k] || (L[k] = []), E_ = {}, Em = (k) => E_[k] || (E_[k] = []), W = 0xffffff, many = LOW ? 0 : 1;
  /* face */
  const hd = G_('head'); for (let i = -3; i <= 3; i++) hd.push(slab(0.07, 0.1, 0.06, i * 0.074, 9.31, 1.09 - Math.abs(i) * 0.017, 0xe9e2d0), slab(0.066, 0.08, 0.06, i * 0.07, 9.235, 1.07 - Math.abs(i) * 0.017, 0xd9d0bb));
  for (const s of [1, -1]) { Em('head').push(rock(0.075, 0.042, 0.05, s * 0.255, 9.725, 0.955, W, { d: 1, n: 0 }));
    for (let i = 0; i < 6; i++) { const t = i / 5; hd.push(strand([[s * (0.1 + t * 0.36), 9.9 + t * 0.13, 1.11 - t * 0.13], [s * (0.24 + t * 0.4), 10.0 + t * 0.14, 1.09 - t * 0.17], [s * (0.36 + t * 0.42), 10.0 + t * 0.12, 1.0 - t * 0.2]], (q) => 0.055 * (1 - q * 0.8), HAIR[i % 3], 3, 4)); }
    for (let i = 0; i < 6; i++) hd.push(strand([[s * (0.04 + i * 0.04), 9.47 - i * 0.004, 1.17 - i * 0.012], [s * (0.26 + i * 0.045), 9.4 - i * 0.02, 1.14 - i * 0.02], [s * (0.47 + i * 0.03), 9.12 - i * 0.05, 1.02 - i * 0.03], [s * (0.5 + i * 0.035), 8.72 - i * 0.07, 1.1 - i * 0.03]], (q) => 0.082 * (1 - q * 0.75), HAIR[(i + 1) % 4], 5, 4)); }
  /* beard with its braids */
  const bd = G_('beard'); for (let row = 0; row < 2 + many; row++) for (let i = 0; i < 15; i++) { const a = (i / 14 - 0.5) * 2.5, R = 0.56 - row * 0.05, x = Math.sin(a) * R, z = 0.5 + Math.cos(a) * (0.55 - row * 0.05), y = 9.13 + Math.abs(a) * 0.32 - row * 0.1, len = 1.35 - Math.abs(a) * 0.42 + ((i * 7) % 5) * 0.05; bd.push(strand([[x, y, z], [x * 1.12, y - 0.3, z + 0.17], [x * 0.95, y - len * 0.65, z + 0.24 - row * 0.06], [x * 0.62, y - len, z + 0.3 - row * 0.08]], (q) => 0.115 * (1 - q * 0.78), HAIR[(i + row) % 4], 4, 4)); }
  braid([[0, 8.75, 1.28], [0.02, 8.1, 1.62], [-0.05, 7.4, 1.66], [0.04, 6.65, 1.5]], 0.25, HAIR, 11, bd); for (const s of [1, -1]) braid([[s * 0.4, 8.75, 1.1], [s * 0.58, 8.2, 1.45], [s * 0.62, 7.75, 1.5], [s * 0.55, 7.25, 1.55]], 0.155, HAIR, 8, bd);
  /* mane */
  const mn = G_('mane'), cols = LOW ? 13 : 17; for (let row = 0; row < 3 + many; row++) for (let i = 0; i < cols; i++) { const a = (i / (cols - 1) - 0.5) * (3.7 + row * 0.12), back = Math.cos(a), R = 0.62 + row * 0.02, sx = Math.sin(a), y = 10.45 - row * 0.25 + back * 0.05, z = 0.12 - Math.max(-0.45, back) * 0.55, w = 1.15 + ((i * 5 + row * 3) % 7) * 0.07, L0 = 2.9 - row * 0.2 + ((i * 11 + row * 5) % 6) * 0.17; mn.push(strand([[sx * R, y, z], [sx * (R + 0.42), y - 0.3, z - 0.32], [sx * 1.35 * w, y - 1.35, z - 0.75], [sx * 1.6 * w, y - L0 * 0.8, -1.1 - back * 0.35], [sx * 1.35 * w, y - L0 - 0.5, -1.25 - back * 0.3]], (q) => (LOW ? 0.24 : 0.2) * (0.7 + q * 0.7) * (1 - q * q * 0.85), HAIR[(i + row * 2) % 4], 6, 4)); }
  for (const s of [1, -1]) for (let i = 0; i < 5; i++) hd.push(strand([[s * 0.6, 10.2 - i * 0.12, 0.42 - i * 0.09], [s * (0.86 + i * 0.03), 9.7, 0.4 - i * 0.12], [s * (0.95 + i * 0.09), 9.0, 0.5 - i * 0.2], [s * (1.05 + i * 0.12), 8.35, 0.75 - i * 0.24]], (q) => 0.13 * (1 - q * 0.6), HAIR[(i + 2) % 4], 5, 4));
  braid([[-0.72, 9.75, 0.5], [-1.0, 9.0, 0.8], [-1.12, 8.2, 1.3], [-1.05, 7.2, 1.5]], 0.2, HAIR, 11, hd); braid([[0.7, 9.6, 0.5], [0.85, 9.0, 0.85], [0.98, 8.4, 1.25], [1.02, 7.75, 1.5]], 0.16, HAIR, 9, hd); for (let k = -1; k <= 1; k++) braid([[k * 0.35, 9.8, -0.75], [k * 0.6, 8.8, -1.55], [k * 0.75, 7.6, -1.75], [k * 0.7, 6.1, -1.55]], 0.27, HAIR, 13, mn);
  /* the broken crown, grown into the brow */
  for (let i = 0; i < 15; i++) { const a = -2.75 + i * 0.393, tall = [0.45, 0.36, 0.6, 0.4, 0.14, 0.66, 0.8, 1.0, 0.55, 0.12, 0.74, 0.5, 0.68, 0.38, 0.5][i], x = Math.sin(a) * 0.72, z = 0.26 + Math.cos(a) * 0.76; hd.push(shard([x, 10.2 + tall * 0.33 + (Math.cos(a) < 0 ? 0.1 : 0), z], 0.36, tall + 0.32, 0.3, i % 3 ? STONE : STONE2, [Math.cos(a) * 0.1 + 0.16, a, 0], i + 1)); if (i !== 9 && i % 2) Em('head').push(slab(0.035, tall * 0.55, 0.03, Math.sin(a) * 0.9, 10.22 + tall * 0.2, 0.26 + Math.cos(a) * 0.95, W, 0, a, 0.2)); }
  for (let i = 0; i < 9; i++) { const a = -1.2 + i * 0.3; hd.push(shard([Math.sin(a) * 0.67, 10.13 - (i % 2) * 0.05, 0.28 + Math.cos(a) * 0.71], 0.24, 0.24, 0.2, STONE2, [0, a, (i % 3 - 1) * 0.25], i + 40)); }
  /* one stone shoulder guard on its own bone, so it rides up with the arm */
  const pl = G_('paul'); for (let k = 0; k < 4; k++) { const y = 9.05 - k * 0.56, R = 0.62 + k * 0.27, X0 = 2.0 + k * 0.28; for (let i = 0; i < 6; i++) { const a = -1.15 + i * 0.68 - (k % 2) * 0.2; pl.push(shard([X0 + Math.cos(a - 0.3) * R * 0.75, y - Math.abs(Math.sin(a - 0.3)) * 0.14, Math.sin(a - 0.3) * R * 1.18 + 0.02], 0.95 + k * 0.05, 0.62, 0.5, (i + k) % 3 ? STONE : STONE2, [0.1, 1.57 - (a - 0.3), 0], k * 9 + i)); } }
  pl.push(shard([2.25, 9.75, 0.1], 0.95, 1.5, 0.9, STONE, [0, 0.4, -0.22], 71), shard([2.9, 9.25, 0.55], 0.7, 1.05, 0.6, STONE2, [0.25, 0.8, -0.55], 72), shard([2.85, 9.2, -0.55], 0.7, 1.15, 0.6, STONE, [-0.35, 0.2, -0.5], 73)); Em('paul').push(slab(0.05, 0.7, 0.05, 3.05, 8.55, 0.98, W, 0.1, 0.4, 0.25), slab(0.05, 0.5, 0.05, 2.6, 8.05, 1.28, W, 0, 0.2, -0.4), slab(0.05, 0.6, 0.05, 2.32, 9.6, 0.56, W, -0.1, 0, 0.3));
  const tr = G_('torso'), path = [[1.75, 8.75, 0.55], [1.2, 8.25, 1.32], [0.1, 7.3, 1.42], [-1.0, 6.55, 1.02], [-1.5, 6.1, 0.35]]; for (let i = 0; i < 12; i++) { const t = i / 12, a = spline(path, t), b = spline(path, t + 0.05); tr.push(slab(0.46, 0.34, 0.09, ...a, i % 2 ? LEATH : 0x5c4032, 0, (a[0] > 0 ? 0.45 : -0.45) * Math.min(1, Math.abs(a[0])), Math.atan2(b[1] - a[1], b[0] - a[0]))); if (i % 3 === 1) tr.push(rock(0.085, 0.085, 0.06, a[0], a[1], a[2] + 0.07, BRZ, { d: 0, n: 0 })); }
  /* bronze forearm bands hide the wrist seam */
  for (const s of [1, -1]) { const E = [s * 2.98, 6.2, -0.08], Wr = [s * 3.42, 4.2, 0.16], d = VN(VS(Wr, E)), c = (t) => VMIX(E, Wr, t), R = (t) => lerp(0.84, 0.54, t), f = G_('fore' + s); f.push(cuff(c(0.44), c(1.0), R(0.44), R(1.0), BRZ2, 14)); for (const t of [0.44, 0.72, 1.0]) f.push(ringAt(c(t), d, R(t) + 0.01, 0.085, BRZ, 16)); const s1 = VN(VX(d, [0.2, 0.1, 1])), u1 = VX(s1, d); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; for (const t of [0.58, 0.86]) f.push(rock(0.085, 0.085, 0.085, ...VA(c(t), VA(VM(s1, Math.cos(a) * (R(t) + 0.01)), VM(u1, Math.sin(a) * (R(t) + 0.01)))), t < 0.6 ? BRZ : 0xdcaa5e, { d: 0, n: 0 })); }
    const K = [s * 1.12, 2.78, 0.1], An = [s * 1.28, 0.62, -0.08]; for (let i = 0; i < 4; i++) G_('shin' + s).push(ringAt(VA(VMIX(K, An, 0.6 + i * 0.1), [0, 0, -0.05]), VN(VS(An, K)), 0.45 - i * 0.012, 0.1, i % 2 ? LEATH : 0x5c4032, 12, 4)); }
  /* belt, and a war kilt in four swinging panels */
  const el = (a, rx, rz) => [Math.sin(a) * rx, 0, Math.cos(a) * rz], hp = G_('hips'), side = (a) => { a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) < 0.8 ? 'kf' : Math.abs(a) > 2.34 ? 'kb' : a > 0 ? 'kl' : 'kr'; };
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, q = el(a, 1.42, 1.08); hp.push(slab(0.5, 0.46, 0.16, q[0], 5.42, q[2], i % 2 ? LEATH : 0x5c4032, 0, a, 0)); if (i % 2) hp.push(slab(0.3, 0.3, 0.1, q[0] * 1.06, 5.42, q[2] * 1.08, i % 4 === 1 ? BRZ : BRZ2, 0, a, 0.785)); }
  const flap = (a, y, len, w, hex, tilt, k) => { const r = 1.28 + k * 0.1, q = el(a, r + tilt * len * 0.45, r * 0.8 + tilt * len * 0.45); G_(side(a)).push(slab(w, len, 0.1, q[0], y - len / 2, q[2], hex, -tilt, a, 0)); };
  for (let i = 0; i < 20; i++) flap(i / 20 * 6.283 + 0.1, 5.25, 2.15 + ((i * 7) % 4) * 0.13, 0.62, i % 3 ? CLOTH : 0x541820, 0.17, 0); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 + 0.05; flap(a, 5.3, 1.55 + (i % 2) * 0.16, 0.44, i % 2 ? LEATH : 0x3c2a22, 0.24, 1.2); const q = el(a, 1.744, 1.504); G_(side(a)).push(slab(0.38, 0.17, 0.06, q[0] * 1.04, 3.98 - (i % 2) * 0.16, q[2] * 1.05, BRZ2, -0.24, a, 0)); }
  for (const [a, w, l] of [[0, 0.8, 1.75], [0.62, 0.6, 1.25], [-0.62, 0.6, 1.25], [1.25, 0.6, 1.2], [-1.25, 0.6, 1.2], [2.0, 0.65, 1.2], [-2.0, 0.65, 1.2]]) { const q = el(a, 1.66, 1.42); G_(side(a)).push(shard([q[0], 5.2 - l / 2, q[2]], w, l, 0.2, STONE2, [-0.2 + 3.14, a, 0], a * 7 + 3)); }
  hp.push(ringAt([0, 5.42, 1.3], [0, 0.05, 1], 0.42, 0.09, BRZ, 16), tube(0.36, 0.4, 0.16, 0, 5.42, 1.28, BRZ2, 1.57, 0, 12)); for (let i = 0; i < 5; i++) hp.push(shard([(i - 2) * 0.12, 5.42 + (i % 2 ? 0.02 : 0.08), 1.42], 0.1, 0.34 + (2 - Math.abs(i - 2)) * 0.09, 0.08, STONE, [0, 0, 0], i + 90));
  for (const [a, b, dr] of [[-1.35, -0.25, 1.0], [0.3, 1.45, 1.15], [1.7, 2.8, 0.9], [-2.8, -1.7, 0.9]]) { const q = el(a, 1.7, 1.38), r = el(b, 1.7, 1.38), m = el((a + b) / 2, 2.1, 1.88); chain([[q[0], 5.35, q[2]], [(q[0] + m[0]) / 2, 5.35 - dr * 0.8, (q[2] + m[2]) / 2 + 0.06], [m[0], 5.35 - dr * 1.05, m[2] + 0.06], [(r[0] + m[0]) / 2, 5.35 - dr * 0.8, (r[2] + m[2]) / 2 + 0.06], [r[0], 5.35, r[2]]], LOW ? 12 : 16, LOW ? 0.2 : 0.15, IRON, G_(side((a + b) / 2))); }
  for (const k in L) hang(k, tidy(L[k]), gearMat); for (const k in E_) hang(k, tidy(E_[k]), emberMat, false);
}

/* arms: a = swing (minus is forward), b = out to the side, e = elbow. legs: t = thigh (minus is forward), k = knee */
const P0 = () => ({ lean: 0.1, tw: 0, sink: 0, hop: 0, hx: -0.02, ht: 0, jaw: 0, a1: -0.05, b1: -0.08, e1: -0.42, a_1: -0.05, b_1: -0.08, e_1: -0.42, t1: -0.12, k1: 0.2, s1: 0.1, t_1: 0.05, k_1: 0.12, s_1: 0.1, roll: 0 });
const pose = P0();
function animateHero(dt) {
  const h = hero, T = P0(); let k = 11; const sp = h.speed, a = h.act, t = h.actT; h.ph += dt * (sp > 1 ? 3.4 + sp * 0.2 : 1.6); const s = Math.sin(h.ph), c = Math.cos(h.ph), crouch = (n) => { T.t1 = -0.75 * n - 0.12; T.k1 = 1.35 * n + 0.2; T.t_1 = -0.62 * n + 0.05; T.k_1 = 1.5 * n + 0.12; T.s1 = T.s_1 = 0.1 + 0.16 * n; };
  if (!h.ground) {
    if (h.dive) Object.assign(T, { lean: 1.0, a1: -2.1, a_1: -2.1, b1: -0.3, b_1: -0.3, e1: -0.35, e_1: -0.35, t1: 0.35, t_1: 0.15, k1: 0.9, k_1: 1.2, hx: -0.7, jaw: 0.6 });
    else if (h.v.y > 0) Object.assign(T, { lean: 0.08, a1: -2.75, a_1: 0.45, b1: -0.05, b_1: 0.25, e1: -0.25, e_1: -0.7, t1: -1.15, k1: 1.5, t_1: 0.3, k_1: 0.35, hx: -0.4, jaw: 0.4 });
    else Object.assign(T, { lean: 0.35, a1: -0.9, a_1: -0.9, b1: 0.95, b_1: 0.95, e1: -0.6, e_1: -0.6, t1: -0.95, t_1: -0.6, k1: 1.25, k_1: 1.35, hx: 0.15, jaw: 0.3 });
  } else if (sp > 26) { // sprint: driving knees and fists
    Object.assign(T, { lean: 0.55, tw: 0.24 * s, hop: 0.22 * Math.abs(c), a1: 0.15 + 1.15 * s, a_1: 0.15 - 1.15 * s, b1: 0.05, b_1: 0.05, e1: -1.55, e_1: -1.55, t1: -0.45 - 0.95 * s, t_1: -0.45 + 0.95 * s, k1: 0.45 + 1.25 * Math.max(0, c), k_1: 0.45 + 1.25 * Math.max(0, -c), hx: -0.4, jaw: 0.3 }); k = 20;
  } else if (sp > 1) { // heavy stride
    const m = clamp(sp / 16, 0.45, 1); Object.assign(T, { lean: 0.18, tw: 0.15 * s * m, roll: 0.04 * c, a1: 0.05 + 0.62 * s * m, a_1: 0.05 - 0.62 * s * m, e1: -0.55, e_1: -0.55, t1: -0.14 - 0.58 * s * m, t_1: -0.14 + 0.58 * s * m, k1: 0.22 + 0.85 * m * Math.max(0, c), k_1: 0.22 + 0.85 * m * Math.max(0, -c), hx: -0.08 }); k = 17;
  } else { T.lean += 0.025 * s; T.b1 += 0.03 * s; T.b_1 += 0.03 * s; T.hx -= 0.02 * s; T.ht = 0.12 * Math.sin(h.ph * 0.31); }
  if (h.land > 0) { const l = Math.min(1, h.land * 2.6); crouch(1.15 * l); T.lean = lerp(T.lean, 0.75, l); T.a1 = lerp(T.a1, 0.75, l); T.b1 = lerp(T.b1, 0.75, l); T.a_1 = lerp(T.a_1, -1.25, l); T.e_1 = lerp(T.e_1, -0.1, l); T.hx = lerp(T.hx, -0.55, l); k = 26; }
  if (h.held && a !== 'throw') Object.assign(T, { lean: Math.min(T.lean, 0.12), a1: -2.95, a_1: -2.95, b1: -0.1, b_1: -0.1, e1: -0.3, e_1: -0.3 });
  if (a === 'punch') { const n = h.combo % 3, S = n === 1 ? -1 : 1, w = t < 0.09, m = S < 0 ? '_1' : '1', o = S < 0 ? '1' : '_1'; k = w ? 34 : 46;
    if (n === 2) { if (w) { crouch(0.8); Object.assign(T, { lean: 0.6, a1: 0.7, a_1: 0.7, e1: -1.5, e_1: -1.5 }); } else Object.assign(T, { lean: -0.15, a1: -2.6, a_1: -2.6, b1: -0.15, b_1: -0.15, e1: -0.5, e_1: -0.5, hop: 0.3, jaw: 0.6, hx: -0.35 }); }
    else { T.lean = w ? 0.12 : 0.38; T.tw = w ? S * -0.7 : S * 0.75; T.ht = -T.tw * 0.6; T['a' + m] = w ? 0.75 : -1.72; T['e' + m] = w ? -2.1 : -0.04; T['b' + m] = w ? 0.25 : -0.45; T['a' + o] = -0.5; T['e' + o] = -1.9; T.jaw = 0.4; T.t1 = S > 0 ? 0.35 : -0.75; T.t_1 = S > 0 ? -0.75 : 0.35; T.k1 = S > 0 ? 0.3 : 0.8; T.k_1 = S > 0 ? 0.8 : 0.3; } }
  if (a === 'smash') { const w = t < 0.24; k = w ? 20 : 44; if (w) Object.assign(T, { lean: -0.28, a1: -2.75, a_1: -2.75, b1: -0.3, b_1: -0.3, e1: -0.9, e_1: -0.9, hop: 0.25, hx: -0.15, jaw: 0.7 }); else { crouch(1.2); Object.assign(T, { lean: 1.05, a1: -1.75, a_1: -1.75, b1: -0.3, b_1: -0.3, e1: -0.05, e_1: -0.05, hx: -0.7, jaw: 0.5 }); } }
  if (a === 'roar') { crouch(0.35); Object.assign(T, { lean: -0.22, a1: 0.35, a_1: 0.35, b1: 0.75 + 0.04 * Math.sin(t * 60), b_1: 0.75 + 0.04 * Math.sin(t * 60), e1: -1.25, e_1: -1.25, hx: -0.35 + 0.05 * Math.sin(t * 70), jaw: 1 }); }
  if (a === 'throw') { k = 34; Object.assign(T, t < 0.1 ? { lean: -0.3, a1: -3.1, a_1: -3.1, e1: -0.7, e_1: -0.7 } : { lean: 0.6, a1: -1.9, a_1: -1.9, e1: 0, e_1: 0, jaw: 0.6 }); }
  if (a === 'grab') { k = 26; crouch(1.0); Object.assign(T, { lean: 0.95, a1: -1.6, a_1: -1.6, b1: 0.05, b_1: 0.05, e1: -0.3, e_1: -0.3 }); }
  for (const n in T) pose[n] = damp(pose[n], T[n], k, dt);
  const R = rig, o = pose, leg = (q) => 2.09 * Math.cos(o['t' + q]) + 2.17 * Math.cos(o['t' + q] + o['k' + q]) + 0.62 + 0.12;
  R.hips.position.y = h.ground ? Math.max(leg(1), leg('_1')) + o.hop - o.sink : lerp(5, Math.max(leg(1), leg('_1')), 0.6); // feet stay on the ground
  R.torso.rotation.set(o.lean, o.tw, o.roll); R.head.rotation.set(o.hx - o.lean * 0.35, o.ht - o.tw * 0.5, 0); R.beard.rotation.x = 0.3 * o.jaw - o.lean * 0.45 - Math.min(0, o.hx) * 0.35;
  const back = clamp(sp * 0.011, 0, 0.55) + (h.ground ? 0 : clamp(-h.v.y * 0.012, -0.15, 0.9)); h.sway = damp(h.sway || 0, back, 5, dt); R.mane.rotation.set(Math.max(-0.1, h.sway) + 0.03 * Math.sin(G.time * 5) - o.lean * 0.2, 0, 0.03 * Math.sin(G.time * 3.1));
  for (const q of [1, -1]) { const m = q > 0 ? '1' : '_1'; R.arm[q].rotation.set(o['a' + m], 0, q * o['b' + m]); R.fore[q].rotation.x = o['e' + m]; R.thigh[q].rotation.set(o['t' + m], 0, q * o['s' + m]); R.shin[q].rotation.x = o['k' + m]; R.foot[q].rotation.set(h.ground ? -(o['t' + m] + o['k' + m]) : 0.35, 0, -q * o['s' + m]); }
  R.paul.rotation.set(o.a1 * 0.2, 0, clamp(o.b1, 0, 1) * 0.5 + clamp(-o.a1 - 1, 0, 2) * 0.22);
  const K = BONE, fl = 0.05 * Math.sin(G.time * 7); K.kf.b.rotation.x = clamp(Math.min(o.t1, o.t_1) * 0.85, -1.2, 0) + fl * 0.5; K.kb.b.rotation.x = clamp(Math.max(o.t1, o.t_1) * 0.8 + sp * 0.006, 0, 0.9) + fl; K.kl.b.rotation.set(o.t1 * 0.45, 0, 0.08 + o.s1 * 0.5); K.kr.b.rotation.set(o.t_1 * 0.45, 0, -0.08 - o.s_1 * 0.5);
  h.scale = damp(h.scale, G.raging > 0 ? 1.18 : 1, 5, dt); R.root.scale.setScalar(h.scale); R.root.position.copy(h.p); R.root.rotation.y = h.yaw;
  const rg = G.raging > 0; heat.value = damp(heat.value, rg ? 1.35 + 0.2 * Math.sin(G.time * 14) : 0.08 + (G.rage / 100) * 0.7 + 0.04 * Math.sin(G.time * 2.5), 8, dt); emberMat.color.setRGB(1, 0.34 + heat.value * 0.12, 0.03 + heat.value * 0.07).multiplyScalar(0.75 + heat.value * 0.7);
  h.flash = Math.max(0, (h.flash || 0) - dt * 4); hurtGlow.value = h.flash * 0.8; gearMat.emissive.setRGB(h.flash * 0.35, 0, 0);
}

