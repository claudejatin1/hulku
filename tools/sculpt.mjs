// Sculpts Kharvold's body from blended muscle shapes and writes src/3b-mesh.js.  npm run sculpt
// Signed-distance shapes -> surface nets. Facing +z, about 10.5 units tall, arms and legs in a neutral pose for rigging.
import { writeFileSync } from 'node:fs';
const parts = { body: [], head: [], hand1: [], 'hand-1': [] }; let P = parts.body;
const add = (f, k, box, sub = 0) => P.push({ f, k, box, sub });
const L = (a) => Math.hypot(...a), S = (a, b) => a.map((v, i) => v - b[i]), M = (a, t) => a.map((v) => v * t), A = (a, b) => a.map((v, i) => v + b[i]), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), N = (a) => M(a, 1 / (L(a) || 1)), X = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const bx = (pts, r) => [0, 1, 2].map((i) => [Math.min(...pts.map((p) => p[i])) - r, Math.max(...pts.map((p) => p[i])) + r]);
function cone(a, b, r1, r2, k = 0.12, sub) { const d = S(b, a), dd = dot(d, d); add((x, y, z) => { const px = x - a[0], py = y - a[1], pz = z - a[2]; let t = (px * d[0] + py * d[1] + pz * d[2]) / dd; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(px - d[0] * t, py - d[1] * t, pz - d[2] * t) - (r1 + (r2 - r1) * t); }, k, bx([a, b], Math.max(r1, r2) + 0.5), sub); }
/* ellipsoid with its own axes: u = long axis, v = thick axis */
function ell(c, r, k = 0.12, u = [0, 1, 0], v = [0, 0, 1], sub) { u = N(u); let w = N(X(u, v)); v = X(w, u); const m = Math.max(...r); add((x, y, z) => { const q = [x - c[0], y - c[1], z - c[2]], a = dot(q, w) / r[0], b = dot(q, u) / r[1], d = dot(q, v) / r[2], l = Math.sqrt(a * a + b * b + d * d); if (l < 1e-4) return -Math.min(...r); const g = Math.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (d / r[2]) ** 2); return (l * (l - 1)) / g; }, k, bx([c], m + 0.5), sub); }
const mus = (a, b, w, t, off = [0, 0, 0], k = 0.09, v = [0, 0, 1], over = 0.56) => { const d = S(b, a); ell(A(mix(a, b, 0.5), off), [w, L(d) * over, t], k, d, v); };

/* ---- torso, leaning forward a little ---- */
ell([0, 7.45, 0.0], [1.75, 1.45, 1.12], 0.2); ell([0, 6.2, 0.05], [1.18, 1.3, 0.85], 0.3); ell([0, 5.15, 0], [1.25, 0.75, 0.95], 0.3);
for (const s of [1, -1]) {
  ell([s * 0.86, 7.82, 0.95], [0.98, 0.66, 0.46], 0.07, [s * 0.28, 1, 0.12], [s * 0.25, -0.1, 1]); ell([s * 1.35, 8.1, 0.72], [0.62, 0.42, 0.42], 0.12, [s * 0.5, 1, 0], [s * 0.4, 0, 1]);
  cone([s * 0.3, 9.05, -0.25], [s * 1.85, 8.5, -0.2], 0.5, 0.42, 0.18); cone([s * 0.12, 8.42, 0.82], [s * 1.7, 8.5, 0.5], 0.12, 0.13, 0.12);
  ell([s * 1.52, 7.05, -0.25], [0.55, 1.35, 0.85], 0.12, [s * 0.28, 1, 0]); 
  for (let i = 0; i < 4; i++) ell([s * (1.5 - i * 0.09), 7.12 - i * 0.33, 0.52 - i * 0.02], [0.17, 0.36, 0.2], 0.05, [s * 0.6, 0.55, -0.75], [s, 0, 0.7]);
  for (let i = 0; i < 4; i++) ell([s * 0.34, 6.98 - i * 0.46, 1.0 - i * 0.045], [0.34, i === 3 ? 0.36 : 0.235, 0.2], 0.045, [0, 1, 0.08]);
  mus([s * 1.25, 6.75, 0.35], [s * 0.85, 5.2, 0.55], 0.4, 0.42, [0, 0, 0], 0.1); ell([s * 0.7, 7.5, -0.95], [0.75, 0.95, 0.35], 0.12); cone([s * 0.3, 5.2, -0.75], [s * 0.35, 7.6, -1.0], 0.3, 0.26, 0.12);
}
cone([0, 8.35, -0.12], [0, 9.2, 0.25], 0.72, 0.6, 0.15); for (const s of [1, -1]) cone([s * 0.48, 9.2, 0.15], [s * 0.13, 8.45, 0.78], 0.17, 0.12, 0.07);
/* ---- arms: [shoulder, elbow, wrist, hand forward, back-of-hand] ---- */
const ARM = { 1: { E: [2.98, 6.2, -0.08], W: [3.42, 4.2, 0.16], u: [0.92, 0, 0.3] }, [-1]: { E: [-2.98, 6.2, -0.08], W: [-3.42, 4.2, 0.16], u: [-0.92, 0, 0.3] } };
for (const s of [1, -1]) {
  const { E, W } = ARM[s], sh = [s * 2.2, 8.1, 0], ax = N(S(E, sh)), out = N([s, 0.15, 0]), front = N(X(X(ax, [0, 0, 1]), ax)), bk = M(front, -1), side = N(X(ax, front));
  ell([s * 2.3, 8.02, 0.1], [0.68, 0.85, 0.72], 0.1, A(ax, [0, 0, 0]), out); mus(A(sh, [s * -0.1, 0.35, 0.5]), A(mix(sh, E, 0.5), [0, 0, 0.12]), 0.42, 0.36, [0, 0, 0.05], 0.06); mus(A(sh, [s * 0.05, 0.3, -0.5]), A(mix(sh, E, 0.5), [0, 0, -0.1]), 0.42, 0.36, [0, 0, 0], 0.06); mus(A(sh, [s * 0.35, 0.42, 0]), mix(sh, E, 0.55), 0.42, 0.42, M(out, 0.18), 0.06);
  cone(mix(sh, E, 0.1), E, 0.55, 0.42, 0.1); mus(mix(sh, E, 0.3), mix(sh, E, 1.0), 0.5, 0.5, M(front, 0.32), 0.06, front, 0.6); mus(mix(sh, E, 0.2), mix(sh, E, 0.95), 0.4, 0.44, A(M(bk, 0.32), M(side, 0.2)), 0.06, front); mus(mix(sh, E, 0.2), mix(sh, E, 0.85), 0.38, 0.42, A(M(bk, 0.32), M(side, -0.2)), 0.06, front); ell(A(E, M(bk, 0.2)), [0.3, 0.3, 0.3], 0.12);
  const fd = N(S(W, E)), o1 = N(X(fd, front)), at = (t, q, r) => A(mix(E, W, t), A(M(q, r), [0, 0, 0])), up = N(X(o1, fd)); cone(E, W, 0.5, 0.36, 0.12);
  mus(at(-0.12, up, 0.12), at(0.72, up, 0.05), 0.36, 0.42, M(up, 0.2), 0.06, up); mus(at(-0.02, o1, 0.12), at(0.75, o1, 0.05), 0.36, 0.42, M(o1, 0.24), 0.06, o1); mus(at(-0.02, o1, -0.12), at(0.75, o1, -0.05), 0.36, 0.42, M(o1, -0.24), 0.06, o1); mus(at(0.05, up, -0.1), at(0.8, up, -0.05), 0.34, 0.4, M(up, -0.2), 0.06, up); cone(at(0.6, up, 0.16), at(1, up, 0.13), 0.1, 0.09, 0.05); cone(at(0.6, o1, 0.2), at(1, o1, 0.12), 0.09, 0.09, 0.05);
  // huge clenched hand
  P = parts['hand' + s]; const f = N(S(W, E)), r = N(X(f, ARM[s].u)), u = N(X(r, f)), H = (a, b, c) => A(W, A(M(f, a), A(M(u, b), M(r, c)))), th = s === 1 ? 1 : -1; // r points to thumb side after th
  ell(H(0.5, -0.05, 0), [0.62, 0.62, 0.34], 0.14, f, u); cone(H(-0.45, 0, 0), H(0.4, 0, 0), 0.36, 0.45, 0.15);
  for (let i = 0; i < 4; i++) { const c = (i - 1.5) * 0.32 * th, q = [0.02, 0.06, 0.03, -0.04][i], a = H(0.98 + q, 0.13 + q * 0.6, -c), b = H(1.2 + q, -0.36, -c * 0.97), d = H(0.72 + q, -0.6, -c * 0.92), e = H(0.55, -0.35, -c * 0.9); cone(H(0.3, 0.12, -c * 0.6), a, 0.13, 0.17, 0.07); cone(a, b, 0.2, 0.18, 0.025); cone(b, d, 0.185, 0.165, 0.025); cone(d, e, 0.16, 0.14, 0.025); }
  const t = th; cone(H(0.15, -0.18, 0.42 * t), H(0.62, -0.42, 0.66 * t), 0.25, 0.21, 0.1); cone(H(0.62, -0.42, 0.66 * t), H(1.08, -0.68, 0.42 * t), 0.2, 0.19, 0.03); cone(H(1.08, -0.68, 0.42 * t), H(1.13, -0.76, -0.02 * t), 0.18, 0.14, 0.03); P = parts.body;
}
/* ---- legs in a wide stance ---- */
for (const s of [1, -1]) {
  const Hp = [s * 0.78, 4.95, 0], K = [s * 1.12, 2.78, 0.1], An = [s * 1.28, 0.62, -0.08], d = N(S(K, Hp)); cone(Hp, K, 0.95, 0.56, 0.15); mus(mix(Hp, K, 0.05), mix(Hp, K, 0.98), 0.5, 0.5, [s * 0.05, 0, 0.45], 0.06); mus(mix(Hp, K, 0.05), mix(Hp, K, 0.95), 0.54, 0.6, [s * 0.5, 0, 0.15], 0.06); mus(mix(Hp, K, 0.5), mix(Hp, K, 1.02), 0.4, 0.4, [s * -0.33, 0, 0.34], 0.05); mus(mix(Hp, K, 0.0), mix(Hp, K, 0.75), 0.45, 0.55, [s * -0.38, 0, 0], 0.08); mus(mix(Hp, K, 0.1), mix(Hp, K, 1), 0.55, 0.45, [0, 0, -0.4], 0.08);
  ell(A(K, [0, 0, 0.34]), [0.27, 0.32, 0.2], 0.06); cone(K, An, 0.52, 0.36, 0.12); mus(mix(K, An, 0.03), mix(K, An, 0.68), 0.45, 0.5, [s * 0.24, 0, -0.34], 0.06); mus(mix(K, An, 0.03), mix(K, An, 0.72), 0.43, 0.5, [s * -0.27, 0, -0.3], 0.06); mus(mix(K, An, 0.05), mix(K, An, 0.9), 0.25, 0.26, [s * 0.1, 0, 0.26], 0.06); cone(mix(K, An, 0.7), A(An, [0, -0.2, -0.32]), 0.18, 0.15, 0.08);
  const T = [s * 0.3, 0, 1.35]; ell(A(An, [T[0] * 0.35, -0.3, 0.45]), [0.44, 0.95, 0.3], 0.14, [T[0], -0.18, T[2]], [0, 1, 0]); cone(An, A(An, [0, -0.35, -0.25]), 0.36, 0.3, 0.12); for (let i = 0; i < 5; i++) { const q = (i - 2) * 0.2, r = i === (s > 0 ? 0 : 4) ? 0.2 : 0.145, b = A(An, [T[0] * 0.95 + q, -0.45, T[2] * (1 - Math.abs(i - (s > 0 ? 1 : 3)) * 0.06)]); cone(A(An, [T[0] * 0.55 + q * 0.8, -0.36, T[2] * 0.6]), b, r, r, 0.04); }
}
/* ---- head: heavy brow, scowl, broken nose, square jaw ---- */
P = parts.head; cone([0, 8.6, -0.05], [0, 9.2, 0.25], 0.62, 0.58, 0.15);
const hz = 0.18, h = (x, y, z) => [x, 9.72 + y, z + hz];
ell(h(0, 0.18, 0.1), [0.66, 0.82, 0.76], 0.15); ell(h(0, -0.38, 0.38), [0.52, 0.4, 0.48], 0.14); ell(h(0, -0.62, 0.66), [0.26, 0.2, 0.2], 0.1);
for (const s of [1, -1]) { cone(h(s * 0.56, -0.12, 0.2), h(s * 0.42, -0.55, 0.42), 0.17, 0.16, 0.1); ell(h(s * 0.4, -0.1, 0.62), [0.17, 0.2, 0.17], 0.07, [s * 0.9, 0.35, -0.4]); cone(h(s * 0.08, 0.1, 0.89), h(s * 0.52, 0.27, 0.62), 0.135, 0.13, 0.05); cone(h(s * 0.1, -0.3, 0.86), h(s * 0.38, -0.12, 0.7), 0.075, 0.07, 0.05); ell(h(s * 0.63, -0.02, 0.05), [0.1, 0.2, 0.15], 0.04); ell(h(s * 0.12, -0.23, 0.9), [0.08, 0.08, 0.09], 0.04); cone(h(s * 0.03, 0.16, 0.93), h(s * 0.1, 0.42, 0.84), 0.04, 0.03, 0.04); }
cone(h(0, 0.12, 0.84), h(0.02, -0.18, 1.06), 0.085, 0.12, 0.05); cone(h(-0.26, -0.44, 0.76), h(0.26, -0.44, 0.76), 0.1, 0.1, 0.08);
for (const s of [1, -1]) ell(h(s * 0.25, 0.015, 0.84), [0.06, 0.15, 0.16], 0.045, [s, 0.34, -0.3], [0, 0, 1], 1);
ell(h(0, -0.43, 0.94), [0.085, 0.27, 0.18], 0.04, [1, 0, 0], [0, 0, 1], 1);

function sd(x, y, z) { let d = 9; for (const p of P) { const b = p.box; if (x < b[0][0] || x > b[0][1] || y < b[1][0] || y > b[1][1] || z < b[2][0] || z > b[2][1]) continue; const e = p.f(x, y, z), k = p.k; if (p.sub) { const h = Math.max(k - Math.abs(d + e), 0) / k; d = Math.max(d, -e) + h * h * k * 0.25; } else { const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; } } return d; }
function nets(cell, box) {
  const n = box.map(([a, b]) => Math.ceil((b - a) / cell) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), id = (i, j, k) => (k * ny + j) * nx + i; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[id(i, j, k)] = sd(box[0][0] + i * cell, box[1][0] + j * cell, box[2][0] + k * cell);
  const vid = new Int32Array(nx * ny * nz).fill(-1), vs = [], F = []; const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]], Eg = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const c = C.map(([a, b, d]) => V[id(i + a, j + b, k + d)]); let m = 0, p = [0, 0, 0]; for (const [a, b] of Eg) if (c[a] < 0 !== c[b] < 0) { const t = c[a] / (c[a] - c[b]); for (let q = 0; q < 3; q++) p[q] += C[a][q] + (C[b][q] - C[a][q]) * t; m++; } if (m) { vid[id(i, j, k)] = vs.length; vs.push([box[0][0] + (i + p[0] / m) * cell, box[1][0] + (j + p[1] / m) * cell, box[2][0] + (k + p[2] / m) * cell]); } }
  const quad = (a, b, c, d, fl) => { if (Math.min(a, b, c, d) < 0) return; fl ? F.push(a, c, b, a, d, c) : F.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const v = V[id(i, j, k)] < 0; if (v !== V[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !v); if (v !== V[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !v); if (v !== V[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !v); }
  return { vs, F };
}
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), e = 0.02, out = {};
const BOX = { body: [[-4.3, 4.3], [-0.2, 9.4], [-2, 2.4]], head: [[-1, 1], [8.5, 10.9], [-1, 1.6]], hand1: [[2.4, 4.7], [2.4, 4.9], [-1.1, 1.6]], 'hand-1': [[-4.7, -2.4], [2.4, 4.9], [-1.1, 1.6]] }, CELL = { body: 0.135, head: 0.068, hand1: 0.1, 'hand-1': 0.1 };
for (const name in parts) {
  P = parts[name]; const { vs, F } = nets(CELL[name], BOX[name]), n = vs.length, pos = new Int16Array(n * 3), nor = new Int8Array(n * 3), ao = new Uint8Array(n);
  vs.forEach(([x, y, z], i) => { const m = N([sd(x + e, y, z) - sd(x - e, y, z), sd(x, y + e, z) - sd(x, y - e, z), sd(x, y, z + e) - sd(x, y, z - e)]); for (let q = 0; q < 3; q++) { pos[i * 3 + q] = Math.round(vs[i][q] * 2500); nor[i * 3 + q] = Math.round(m[q] * 127); } let o = 0; for (const [d, w] of [[0.08, 2.6], [0.2, 1.3], [0.45, 0.5]]) o += Math.max(0, d - sd(x + m[0] * d, y + m[1] * d, z + m[2] * d)) * w / 0.45; ao[i] = Math.round(255 * Math.max(0.25, 1 - o)); });
  out[name] = { p: b64(pos), n: b64(nor), a: b64(ao), i: b64(new Uint16Array(F)) }; console.log(name, n, 'verts', F.length / 3, 'tris');
}
writeFileSync(new URL('../src/3b-mesh.js', import.meta.url), '/* generated by tools/sculpt.mjs: positions x2500 int16, normals int8, shading uint8, indices uint16 */\nconst MESH = ' + JSON.stringify(out) + ';\n');
