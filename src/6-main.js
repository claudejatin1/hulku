/* ---------- scoring, HUD, input, fullscreen, game loop ---------- */
const isTouch = () => document.body.classList.contains('touch');
const buzz = (ms) => { try { if (isTouch() && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* not supported */ } };
function addShake(v, x, z) { if (x !== undefined) v *= clamp(1.2 - Math.hypot(x - hero.p.x, z - hero.p.z) / 130, 0, 1); G.shake = Math.min(1.6, G.shake + v * 0.75); }
let stopT = 0; const hitStop = (t) => { stopT = Math.max(stopT, t); };
const RANKS = [[12, 'WRECKING'], [30, 'QUAKE'], [60, 'CATACLYSM'], [110, 'EXTINCTION EVENT']];
function award(pts, heat) {
  if (G.mode !== 'play') return; const before = G.combo; G.combo += heat; G.comboT = 4.2; const m = Math.min(10, 1 + Math.floor(G.combo / 7)); if (m > G.mult) UI.bump(); G.mult = m; G.bestMult = Math.max(G.bestMult, m); G.score += pts * m;
  for (const [n, t] of RANKS) if (before < n && G.combo >= n) say(t + ' x' + m, 0, n > 50);
  if (G.raging <= 0) { G.rage += pts * 0.0022; if (G.rage >= 100) startRage(); }
}
function startRage() { G.rage = 100; G.raging = 15; say('RAGE MODE', 0, true); Sound.rage(); addShake(1); shockwave(hero.p.clone(), 26, 1.1, 0xffa030); hero.cd.roar = 0; G.health = Math.min(100, G.health + 25); document.body.classList.add('raging'); buzz(120); }

/* ---- HUD ---- */
const mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = 240; const mapK = 240 / (HALF * 2 + 26);
const toMap = (v) => (v + HALF + 13) * mapK;
function drawMapBase() {
  const g = mapBase.getContext('2d'); g.fillStyle = '#10171a'; g.fillRect(0, 0, 240, 240); g.fillStyle = '#2a3438'; const b = (BLOCK - 1) * mapK;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { g.fillStyle = PARKS.has(i + ',' + j) ? '#355a2c' : '#273034'; g.fillRect(toMap(blockPos(i)) - b / 2, toMap(blockPos(j)) - b / 2, b, b); }
  for (const o of buildings) { const k = o.alive / o.total; if (o.kind === 'skyway') g.fillStyle = `rgba(150,160,160,${0.25 + 0.5 * k})`; else if (k <= 0.02) g.fillStyle = '#5a2a18'; else g.fillStyle = k > 0.92 ? '#93a5a8' : k > 0.6 ? '#c9a558' : '#d9693a'; g.fillRect(toMap(o.x), toMap(o.z), o.w * mapK, o.d * mapK); }
}
const mini = $('map'), mg2 = mini.getContext('2d');
function drawMap() {
  if (mapDirty) { drawMapBase(); mapDirty = false; } const S = mini.width, z = 1.25 * (S / 160); mg2.setTransform(1, 0, 0, 1, 0, 0); mg2.fillStyle = '#0a0f10'; mg2.fillRect(0, 0, S, S);
  mg2.translate(S / 2, S / 2); mg2.rotate(view.yaw + Math.PI); mg2.scale(z, z); mg2.translate(-toMap(hero.p.x), -toMap(hero.p.z)); mg2.drawImage(mapBase, 0, 0);
  for (const c of cars) if (c.st < 2) { mg2.fillStyle = '#f3efe2'; mg2.fillRect(toMap(c.b.position.x) - 0.8, toMap(c.b.position.z) - 0.8, 1.6, 1.6); }
  for (const f of foes) if (f.on) { mg2.fillStyle = '#ff4b3a'; mg2.beginPath(); mg2.arc(toMap(f.p.x), toMap(f.p.z), 2.8, 0, 7); mg2.fill(); }
  // the ring turns with the view; the diamond sits on the target, or on the ring when it is further away
  const turn = view.yaw + Math.PI, mark = $('mark'), b = goal.target; $('ring').style.transform = `rotate(${turn}rad)`; mark.style.display = b ? '' : 'none';
  if (b) { const u = mapK * z * 84 / S, x = (b.cx - hero.p.x) * u, y = (b.cz - hero.p.z) * u, c = Math.cos(turn), s = Math.sin(turn), d = Math.hypot(x, y), k = d > 38 ? 48 / d : 1; mark.setAttribute('transform', `translate(${56 + (x * c - y * s) * k} ${56 + (x * s + y * c) * k})`); }
  mg2.setTransform(1, 0, 0, 1, S / 2, S / 2); mg2.rotate(view.yaw - hero.yaw); mg2.fillStyle = '#a6ff3d'; mg2.beginPath(); mg2.moveTo(0, -S * 0.065); mg2.lineTo(S * 0.045, S * 0.045); mg2.lineTo(0, S * 0.02); mg2.lineTo(-S * 0.045, S * 0.045); mg2.fill();
}
/* ---- objectives: one at a time, marked on the compass and by a pillar of light ---- */
const TOWER_NAMES = ['Quarry House', 'Calder Tower', 'Slate Exchange', 'Granite Point', 'Mason Hall', 'Keystone Plaza', 'Lintel Court', 'Buttress Bank', 'Cairn Heights', 'Plumbline Place', 'Capstone One', 'Gravel Row', 'Millstone Square', 'Foundry Lofts'];
const goal = { n: 0, target: null }, beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 320, 12, 1, true).translate(0, 160, 0), new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.34, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
beacon.visible = false; scene.add(beacon);
const GOALS = { cars: [5, (n) => `Wreck ${n} vehicles`], hits: [2, (n) => `Wreck ${n} vehicles by throwing them`], foes: [2, (n) => `Destroy ${n} drones or tanks`] };
function pickTower() { // a standing building a short run ahead, tall ones preferred
  let best = null, score = 1e9;
  for (const b of buildings) { if (b.kind === 'skyway' || b.counted || b.h < 22) continue; const dx = b.cx - hero.p.x, dz = b.cz - hero.p.z, d = Math.hypot(dx, dz) || 1, ahead = (dx * Math.sin(view.yaw) + dz * Math.cos(view.yaw)) / d, s = Math.abs(d - 75) - Math.min(b.h, 60) * 0.4 - ahead * 35; if (s < score) { score = s; best = b; } }
  return best;
}
function nextGoal() {
  let kind = ['tower', 'cars', 'tower', 'hits', 'tower', 'foes'][goal.n % 6]; if (kind === 'foes' && G.threat < 1) kind = 'tower';
  goal.n++; goal.pts = 8000 + goal.n * 2500; goal.target = kind === 'tower' ? pickTower() : null;
  if (goal.target) { goal.text = 'Bring down ' + (goal.target.kind === 'landmark' ? 'the great spire' : TOWER_NAMES[buildings.indexOf(goal.target) % TOWER_NAMES.length]); return; }
  if (kind === 'tower') kind = 'cars'; const [base, text] = GOALS[kind]; goal.key = kind; goal.from = G[kind]; goal.need = base + Math.min(4, goal.n >> 2); goal.text = text(goal.need);
}
function updateGoal() {
  const b = goal.target, k = b ? (b.counted ? 1 : Math.min(0.97, (1 - b.alive / b.total) / 0.4)) : (G[goal.key] - goal.from) / goal.need;
  if (k >= 1) { say('OBJECTIVE DONE', goal.pts, true); award(goal.pts, 3); G.health = Math.min(100, G.health + 15); G.goals++; Sound.ui(); const e = $('obj'); e.classList.remove('done'); void e.offsetWidth; e.classList.add('done'); nextGoal(); return; }
  setT('objT', goal.text); setW('objBar', Math.max(0, k)); beacon.visible = !!b;
  if (b) { beacon.position.set(b.cx, 0, b.cz); setT('objD', Math.round(Math.hypot(b.cx - hero.p.x, b.cz - hero.p.z)) + ' m'); } else setT('objD', G[goal.key] - goal.from + '/' + goal.need);
}
const fmt = (n) => Math.round(n).toLocaleString('en-US'); const cache = {}; const setT = (id, v) => { if (cache[id] !== v) { cache[id] = v; $(id).textContent = v; } }; const setW = (id, v) => { v = Math.round(v * 200) / 200; if (cache[id] !== v) { cache[id] = v; $(id).style.transform = `scaleX(${v})`; } };
let shown = 0, mapT = 0;
const UI = {
  bump() { const e = $('mult'); e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); }, hurt() { const e = $('hurt'); e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); },
  update(dt) {
    shown = Math.abs(G.score - shown) < 3 ? G.score : lerp(shown, G.score, Math.min(1, dt * 9)); setT('score', fmt(shown)); setT('mult', 'x' + G.mult); setW('comboBar', G.combo > 0 ? clamp(G.comboT / 4.2, 0, 1) : 0); updateGoal(); setT('objs', fmt(G.objects));
    setW('hpBar', G.health / 100); setW('rageBar', G.raging > 0 ? G.raging / 15 : G.rage / 100); const d = G.cellsGone / G.cellsTotal; setW('cityBar', Math.min(1, d / GOAL)); setT('cityPct', Math.floor(Math.min(1, d / GOAL) * 100) + '%'); setT('threat', '▲'.repeat(G.threat) + '△'.repeat(5 - G.threat));
    $('hud').classList.toggle('low', G.health < 28); $('b-throw').classList.toggle('armed', !!hero.held); $('b-roar').style.setProperty('--cd', hero.cd.roar / 7); setT('throwT', hero.held ? 'HURL' : 'THROW'); mapT -= dt; if (mapT < 0) { mapT = 0.08; drawMap(); }
  },
};
let sayT = 0; const sayQ = [];
function say(text, pts, big) { if (G.mode !== 'play') return; if (sayQ.length > 2) { if (!big) return; sayQ.shift(); } sayQ.push([text, pts, big]); }
function updateSay(dt) { sayT -= dt; if (sayT > 0 || !sayQ.length) return; const [t, p, b] = sayQ.shift(); sayT = b ? 0.85 : 0.5; const e = document.createElement('div'); e.className = 'shout' + (b ? ' big' : ''); e.textContent = t; if (p) { const s = document.createElement('span'); s.textContent = '+' + fmt(p); e.append(s); } for (const o of $('shouts').children) o.classList.add('gone'); $('shouts').append(e); setTimeout(() => e.remove(), 1500); }

/* ---- layout and fullscreen ---- */
let resScale = 1;
function resize() {
  const vv = window.visualViewport, w = Math.round(window.innerWidth), h = Math.round(vv && !document.fullscreenElement && vv.scale === 1 ? Math.max(vv.height, document.documentElement.clientHeight && window.innerHeight) : window.innerHeight);
  const cap = settings.quality === 'low' ? 0.9 : settings.quality === 'high' ? 2 : LOW ? 1.5 : 1.75; renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap) * resScale); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  dustP.mat.uniforms.uH.value = glowP.mat.uniforms.uH.value = h * renderer.getPixelRatio(); document.body.classList.toggle('portrait', h > w); document.documentElement.style.setProperty('--vh', h + 'px'); joyReset();
}
let rt; const queueResize = () => { resize(); clearTimeout(rt); rt = setTimeout(resize, 260); }; // iOS reports the final size late
addEventListener('resize', queueResize); addEventListener('orientationchange', queueResize); if (window.visualViewport) visualViewport.addEventListener('resize', queueResize);
const FS = {
  get el() { return document.fullscreenElement || document.webkitFullscreenElement || null; },
  get native() { const d = document.documentElement; return !!(d.requestFullscreen || d.webkitRequestFullscreen) && (document.fullscreenEnabled || document.webkitFullscreenEnabled || false); },
  get standalone() { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches; },
  fill: false,
  get on() { return !!this.el || this.fill; },
  async enter(quiet) {
    if (this.on) return; const d = document.documentElement;
    if (this.native) { try { await (d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : d.webkitRequestFullscreen()); try { await screen.orientation.lock('landscape'); } catch (e) { /* desktop and iPad refuse */ } return; } catch (e) { /* blocked by an embedding page: use the fill mode */ } }
    if (quiet && (this.standalone || !IPHONE)) return; this.setFill(true); if (!this.standalone && !(quiet && settings.sawSwipe)) this.help();
  },
  async exit() { try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { /* not locked */ } if (this.el) await (document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen()); if (this.fill) this.setFill(false); },
  toggle() { return this.on ? this.exit() : this.enter(); },
  /* fill mode: the page becomes taller than the screen so a swipe tucks the browser bars away, while the game stays pinned */
  setFill(v) { this.fill = v; document.documentElement.classList.toggle('fill', v); if (!v) { scrollTo(0, 0); $('swipe').hidden = true; } this.sync(); },
  help() { const framed = window.self !== window.top; $('swipeWhy').textContent = framed ? 'This page is open inside another app or site, which controls the bars around it. Open the game in its own browser tab for the full screen.' : IPHONE ? 'Safari on iPhone does not let websites hide its bars by themselves. Swipe up here to tuck them away.' : 'This browser blocks fullscreen for this page. Swipe up here to tuck its bars away.'; $('swipeHome').hidden = framed || !IPHONE; $('swipe').hidden = false; settings.sawSwipe = true; saveSettings(); this.resumeAfter = G.mode === 'play'; pause(); },
  sync() { const on = this.on; for (const b of document.querySelectorAll('[data-fs]')) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Enter fullscreen'); const t = b.querySelector('b'); if (t) t.textContent = on ? 'EXIT FULLSCREEN' : 'FULLSCREEN'; } document.body.classList.toggle('nofs', this.standalone && !this.native); queueResize(); },
};
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => FS.sync());

/* ---- input ---- */
const keys = {}; const KEYMAP = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run' };
addEventListener('keydown', (e) => {
  if (e.target.matches && e.target.matches('input,select')) return; const c = e.code; if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c) && G.mode === 'play') e.preventDefault(); if (KEYMAP[c]) keys[KEYMAP[c]] = true; if (e.repeat) return;
  if (c === 'KeyF') FS.toggle(); if (c === 'KeyM') toggleMute(); if (c === 'KeyP' || (c === 'Escape' && !document.pointerLockElement)) { if (G.mode === 'play') pause(); else if (G.mode === 'pause') resume(); }
  if (G.mode !== 'play') return; setTouch(false); if (c === 'Space') input.jump = input.jumpHeld = true; if (c === 'KeyE') input.grab = true; if (c === 'KeyR') input.roar = true; if (c === 'KeyQ') input.smash = true;
});
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false; if (e.code === 'Space') input.jumpHeld = false; });
function dropInputs() { for (const k in keys) keys[k] = false; Object.assign(input, { x: 0, y: 0, jump: false, jumpHeld: false, punch: false, punchHeld: false, smash: false, grab: false, roar: false, run: false }); runOn = false; $('b-run').classList.remove('on'); joyReset(); }
addEventListener('blur', () => { if (G.mode === 'play') pause(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.mode === 'play') pause(); Sound.suspend(); } else Sound.resume(); });
function setTouch(v) { if (isTouch() !== v) { document.body.classList.toggle('touch', v); joyReset(); } }
function turn(dx, dy, k) { view.yaw -= dx * k * settings.sens; view.pitch = clamp(view.pitch + dy * k * 0.75 * settings.sens * (settings.invertY ? -1 : 1), -0.75, 1.15); view.idle = 0; }
const lock = () => { try { const r = canvas.requestPointerLock && canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* drag still works */ } };
document.addEventListener('pointerlockchange', () => { const on = !!document.pointerLockElement; if (view.locked && !on && G.mode === 'play') pause(); view.locked = on; });
const stage = $('stage'); let mouseDrag = false;
stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || G.mode !== 'play') return; setTouch(false); if (!document.pointerLockElement) lock(); mouseDrag = true; if (e.button === 0) input.punch = input.punchHeld = true; if (e.button === 2) input.smash = true; });
addEventListener('mousemove', (e) => { if (G.mode === 'play' && (document.pointerLockElement || mouseDrag)) turn(clamp(e.movementX, -160, 160), clamp(e.movementY, -160, 160), 0.0024); });
addEventListener('mousedown', (e) => { if (G.mode === 'play' && !isTouch()) { if (e.button === 2) input.smash = true; if (e.button === 0 && document.pointerLockElement) input.punch = input.punchHeld = true; } });
addEventListener('pointerup', (e) => { if (e.pointerType === 'mouse') { mouseDrag = false; input.punchHeld = false; } }); addEventListener('mouseup', () => { mouseDrag = false; input.punchHeld = false; });
stage.addEventListener('wheel', (e) => { view.dist = clamp(view.dist + e.deltaY * 0.012, 13, 34); e.preventDefault(); }, { passive: false });

const joy = $('joy'), nub = $('nub'); let joyId = null, joyC = [0, 0], runOn = false;
function joyReset() { joyId = null; input.x = input.y = 0; joy.style.left = joy.style.top = ''; joy.classList.remove('on'); nub.style.transform = ''; }
const looks = new Map();
$('padL').addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !isTouch()) return; e.preventDefault(); if (joyId !== null) return; joyId = e.pointerId; e.currentTarget.setPointerCapture(joyId); const r = joy.offsetWidth / 2, m = r + 6; joyC = [clamp(e.clientX, m, innerWidth), clamp(e.clientY, m, innerHeight - m)]; joy.style.left = joyC[0] - r + 'px'; joy.style.top = joyC[1] - r + 'px'; joy.classList.add('on'); joyMove(e); });
function joyMove(e) { const r = joy.offsetWidth * 0.4; let dx = e.clientX - joyC[0], dy = e.clientY - joyC[1]; const d = Math.hypot(dx, dy), k = d > r ? r / d : 1; dx *= k; dy *= k; nub.style.transform = `translate(${dx}px,${dy}px)`; input.x = dx / r; input.y = -dy / r; }
$('padL').addEventListener('pointermove', (e) => { if (e.pointerId === joyId) joyMove(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('padL').addEventListener(n, (e) => { if (e.pointerId === joyId) joyReset(); });
/* a swipe turns the camera wherever it starts on the right, buttons included */
function lookable(el) { el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !isTouch()) return; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) { /* synthetic */ } looks.set(e.pointerId, [e.clientX, e.clientY]); }); el.addEventListener('pointermove', (e) => { const l = looks.get(e.pointerId); if (!l) return; turn(e.clientX - l[0], e.clientY - l[1], 0.0052); l[0] = e.clientX; l[1] = e.clientY; }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => looks.delete(e.pointerId)); }
lookable($('padR'));
const HOLD = { 'b-jump': [() => { input.jump = input.jumpHeld = true; }, () => { input.jumpHeld = false; }], 'b-punch': [() => { input.punch = input.punchHeld = true; }, () => { input.punchHeld = false; }], 'b-smash': [() => { input.smash = true; }], 'b-throw': [() => { input.grab = true; }], 'b-roar': [() => { input.roar = true; }], 'b-run': [() => { runOn = !runOn; $('b-run').classList.toggle('on', runOn); }] };
for (const id in HOLD) { const el = $(id), [dn, up] = HOLD[id]; lookable(el); el.addEventListener('pointerdown', () => { if (G.mode !== 'play') return; el.classList.add('dn'); dn(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(n, () => { el.classList.remove('dn'); if (up) up(); }); }
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') setTouch(true); }, true);
/* no accidental scrolling, zooming or callouts while playing */
document.addEventListener('touchmove', (e) => { if (!(e.target.closest && e.target.closest('.scroll'))) e.preventDefault(); }, { passive: false }); for (const n of ['gesturestart', 'dblclick', 'selectstart']) document.addEventListener(n, (e) => { if (!(e.target.closest && e.target.closest('input'))) e.preventDefault(); });
function readKeys() { if (!isTouch()) { input.x = (keys.r ? 1 : 0) - (keys.l ? 1 : 0); input.y = (keys.u ? 1 : 0) - (keys.d ? 1 : 0); input.run = !!keys.run; } else input.run = runOn; const m = Math.hypot(input.x, input.y); if (m > 1) { input.x /= m; input.y /= m; } }

/* ---- camera ---- */
const camP = new THREE.Vector3(0, 30, 40), camT = new THREE.Vector3(); let camD = 21, menuA = 0.4;
function updateCamera(dt) {
  if (G.mode === 'menu' || G.mode === 'load') { // low, slow orbit around him behind the title
    menuA = hero.yaw + 0.5 + Math.sin(G.time * 0.16) * 0.22; const port = camera.aspect < 1, r = port ? 21 : 14.5; camT.set(hero.p.x, hero.p.y + (port ? 7.5 : 6.2), hero.p.z); camera.position.set(camT.x + Math.sin(menuA) * r, 2.8, camT.z + Math.cos(menuA) * r);
    camera.lookAt(camT.x, camT.y, camT.z); if (!port) camera.setViewOffset(innerWidth, innerHeight, -innerWidth * 0.2, 0, innerWidth, innerHeight); else camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.1, innerWidth, innerHeight); camP.copy(camera.position); return;
  }
  if (camera.view && camera.view.enabled) camera.clearViewOffset(); const h = hero; view.idle = (view.idle || 0) + dt;
  if (view.idle > (isTouch() ? 0.7 : 2.5) && h.speed > 8 && isTouch()) { const d = angDiff(view.yaw, h.yaw); if (Math.abs(d) < 2.2) view.yaw += d * Math.min(1, dt * 1.1); view.pitch = damp(view.pitch, 0.24, 0.8, dt); }
  const port = camera.aspect < 1, want = view.dist * (port ? 1.12 : 1) * (1 + 0.14 * rageK()) + clamp(h.speed - 20, 0, 40) * 0.12; const cp = Math.cos(view.pitch), dx = -Math.sin(view.yaw) * cp, dy = Math.sin(view.pitch) + 0.12, dz = -Math.cos(view.yaw) * cp;
  _v.set(h.p.x, h.p.y + 7.6 * h.scale, h.p.z); camT.x = damp(camT.x, _v.x, 16, dt); camT.y = damp(camT.y, _v.y, h.ground ? 9 : 13, dt); camT.z = damp(camT.z, _v.z, 16, dt);
  let free = want; for (let d = 4; d < want + 1.5; d += 1.1) if (solidAt(camT.x + dx * d, camT.y + dy * d, camT.z + dz * d)) { free = Math.max(5.5, d - 2); break; } camD = free < camD ? damp(camD, free, 18, dt) : damp(camD, free, 3.5, dt);
  camera.position.set(camT.x + dx * camD, Math.max(1.1, camT.y + dy * camD), camT.z + dz * camD); const near = clamp((14 - camD) / 8, 0, 1);
  camera.lookAt(camT.x - dx * 9, camT.y - dy * 5 + 1.2 + near * 2, camT.z - dz * 9);
  G.shake = Math.max(0, G.shake - dt * (1.5 + G.shake * 2.2)); const s = G.shake * G.shake * settings.shake; if (s > 0.0005) { const t = G.time * 38; camera.position.x += Math.sin(t * 1.1) * s * 1.5; camera.position.y += Math.sin(t * 1.7 + 1) * s * 1.5; camera.rotation.z += Math.sin(t * 1.3 + 2) * s * 0.035; }
  const fov = (port ? 74 : 60) + clamp(h.speed - 20, 0, 40) * 0.32 + rageK() * 5; view.fov = damp(view.fov, fov, 5, dt); if (Math.abs(camera.fov - view.fov) > 0.05) { camera.fov = view.fov; camera.updateProjectionMatrix(); }
}
function updateSun() { const s = 160 / sun.shadow.mapSize.x, f = 22, x = Math.round((hero.p.x + Math.sin(view.yaw) * f) / s) * s, z = Math.round((hero.p.z + Math.cos(view.yaw) * f) / s) * s; sun.target.position.set(x, 0, z); sun.position.set(x, 0, z).addScaledVector(SUN_DIR, 230); sky.position.set(camera.position.x, 0, camera.position.z); }

/* ---- screens ---- */
const GOAL = 0.75; // share of the city that has to fall to win
const screens = ['menu', 'how', 'settings', 'pause', 'over']; let back = 'menu';
function show(id) { for (const s of screens) $(s).hidden = s !== id; document.body.dataset.mode = G.mode; }
function startGame() {
  Sound.init(); Sound.ui(); resetWorld(); G.mode = 'play'; show(null); dropInputs(); Sound.levels(); if (isTouch()) { if (settings.autoFS) FS.enter(true); } else lock(); setTimeout(() => Sound.roar(0.8), 250); hero.act = 'roar'; hero.actT = 0.96; $('tip').hidden = false; $('tip').textContent = isTouch() ? 'Left thumb moves. Swipe right side to look. Hold JUMP to clear a skyscraper.' : 'Hold Space to clear a skyscraper. Right-click in mid-air for a meteor landing.'; clearTimeout(startGame.t); startGame.t = setTimeout(() => { $('tip').hidden = true; }, 7000);
}
function pause() { if (G.mode !== 'play') return; G.mode = 'pause'; dropInputs(); if (document.pointerLockElement) document.exitPointerLock(); show('pause'); Sound.levels(); }
function resume() { if (G.mode !== 'pause') return; G.mode = 'play'; show(null); Sound.init(); Sound.levels(); if (!isTouch()) lock(); }
function endGame(won) {
  if (G.mode !== 'play') return; G.mode = 'over'; dropInputs(); if (document.pointerLockElement) document.exitPointerLock(); const best = G.score > settings.best; if (best) { settings.best = Math.round(G.score); saveSettings(); }
  document.body.classList.remove('raging'); $('overT').textContent = won ? 'The mountain is yours' : G.health <= 0 ? 'Stone again' : 'The king withdraws'; $('overS').textContent = won ? 'Port Calder is rubble again, and rubble belongs to the mountain.' : G.health <= 0 ? 'The defence force won this round. Kharvold hardens, and waits.' : 'The city gets a night to rebuild.'; $('fScore').textContent = fmt(G.score); $('fBest').textContent = best ? 'New best score' : 'Best ' + fmt(settings.best); $('fB').textContent = fmt(G.buildings); $('fC').textContent = fmt(G.cars); $('fO').textContent = fmt(G.objects); $('fM').textContent = 'x' + G.bestMult; $('fD').textContent = Math.round((G.cellsGone / G.cellsTotal) * 100) + '%'; $('keep').hidden = !won; Sound.levels(); setTimeout(() => { if (G.mode === 'over') show('over'); }, won ? 1400 : 700);
}
function menuPose() { hero.p.set(31, 0, 205); hero.yaw = 0; } // facing the sun, city behind
function toMenu() { if (document.pointerLockElement) document.exitPointerLock(); resetWorld(); menuPose(); G.mode = 'menu'; show('menu'); $('menuBest').textContent = settings.best ? 'Best score ' + fmt(settings.best) : ''; Sound.levels(); }
function toggleMute() { settings.muted = !settings.muted; saveSettings(); syncMute(); Sound.init(); Sound.levels(); } function syncMute() { for (const b of document.querySelectorAll('[data-mute]')) { b.classList.toggle('on', settings.muted); b.setAttribute('aria-label', settings.muted ? 'Unmute sound' : 'Mute sound'); } }
const press = (id, f) => $(id).addEventListener('click', () => { Sound.init(); Sound.ui(); f(); });
press('play', startGame); press('toHow', () => { back = 'menu'; show('how'); }); press('toSet', () => { back = 'menu'; show('settings'); }); press('howBack', () => show(back)); press('setBack', () => show(back)); press('resume', resume); press('pSet', () => { back = 'pause'; show('settings'); }); press('pHow', () => { back = 'pause'; show('how'); }); press('restart', startGame); press('quit', () => { G.mode = 'play'; endGame(false); }); press('again', startGame); press('oMenu', toMenu); press('keep', () => { G.mode = 'play'; show(null); Sound.levels(); if (!isTouch()) lock(); }); press('pauseB', pause); press('swipeOk', () => { $('swipe').hidden = true; if (FS.resumeAfter) { FS.resumeAfter = false; resume(); } });
for (const b of document.querySelectorAll('[data-fs]')) b.addEventListener('click', () => { Sound.init(); FS.toggle(); }); for (const b of document.querySelectorAll('[data-mute]')) b.addEventListener('click', toggleMute);
for (const [id, k] of [['s-sens', 'sens'], ['s-music', 'music'], ['s-sfx', 'sfx'], ['s-shake', 'shake']]) { $(id).value = settings[k]; $(id).addEventListener('input', (e) => { settings[k] = +e.target.value; saveSettings(); Sound.levels(); }); }
for (const [id, k] of [['s-inv', 'invertY'], ['s-fs', 'autoFS']]) { $(id).checked = settings[k]; $(id).addEventListener('change', (e) => { settings[k] = e.target.checked; saveSettings(); }); }
$('s-q').value = settings.quality; $('s-q').addEventListener('change', (e) => { settings.quality = e.target.value; resScale = 1; saveSettings(); applyQuality(); });
function applyQuality() { const on = settings.quality !== 'low'; if (sun.castShadow !== on) sun.castShadow = on; resize(); }

function resetWorld() {
  Object.assign(G, { score: 0, combo: 0, comboT: 0, mult: 1, bestMult: 1, objects: 0, cars: 0, hits: 0, foes: 0, goals: 0, buildings: 0, rage: 0, raging: 0, health: 100, hurtT: 9, cellsGone: 0, threat: 0, slow: 1, slowT: 0, shake: 0, won: false }); shown = 0; sayQ.length = 0; $('shouts').textContent = ''; document.body.classList.remove('raging'); stopT = 0;
  if (hero.held) { if (hero.held.c) hero.held.c.held = false; hero.held = null; } hero.p.set(roadPos(3), 0, blockPos(5) - 8); hero.v.set(0, 0, 0); hero.yaw = Math.PI; Object.assign(hero, { ground: true, act: null, dive: false, land: 0, jumpT: 0, wall: 0, fallTop: 0, combo: 0, flash: 0, speed: 0 }); hero.cd.roar = hero.cd.smash = hero.cd.punch = 0; view.yaw = Math.PI; view.pitch = 0.2; camT.set(hero.p.x, 8, hero.p.z);
  for (const b of buildings) { b.counted = false; b.reset(); } resetProps(); fountains.length = 0; for (const c of cars) { c.st = 5; c.thrown = false; } for (const c of cars) placeCar(c); for (const o of peds) placePed(o); for (const f of foes) { f.on = false; f.g.visible = false; f.wait = 2; } for (const s of shots) { s.on = false; s.m.visible = false; }
  for (const c of chunks) if (c.on) { c.on = false; world.removeBody(c.b); } for (const c of chips) c.on = false; for (let i = 0; i < TOTAL; i++) debris.setMatrixAt(i, ZERO); debris.instanceMatrix.needsUpdate = true; for (const w of waves) { w.on = false; w.m.visible = false; } for (const m of cracks) m.visible = false; dustP.clear(); glowP.clear(); mapDirty = true; goal.n = 0; nextGoal(); beacon.visible = false;
}

/* ---- loop ---- */
function simulate(dt) {
  G.time += dt; G.debrisBudget = LOW ? 9 : 18; const live = G.mode === 'play' || G.mode === 'over';
  if (G.mode === 'play') { readKeys(); updateHero(dt); updateFoes(dt); G.hurtT += dt; if (G.hurtT > 5) G.health = Math.min(100, G.health + 3.5 * dt);
    G.comboT -= dt; if (G.comboT <= 0) { G.combo = 0; G.mult = 1; } if (G.raging > 0) { G.raging -= dt; if (G.raging <= 0) { G.raging = 0; G.rage = 0; document.body.classList.remove('raging'); } }
    if (!G.won && G.cellsGone / G.cellsTotal >= GOAL) { G.won = true; award(100000, 0); endGame(true); } }
  else if (G.mode === 'over') { hero.v.set(0, Math.min(0, hero.v.y) - 40 * dt, 0); hero.p.y = Math.max(footing(hero.p.x, hero.p.y, hero.p.z), hero.p.y + hero.v.y * dt); hero.speed = 0; hero.land = G.health <= 0 ? 0.4 : 0; hero.act = null; if (hero.held) release(0, 0, 0); }
  if (live) { world.step(1 / 60, dt, 3); for (const b of buildings) if (b.falls.length) b.update(dt); } else if (G.mode === 'menu') world.step(1 / 60, dt, 1);
  updateCars(dt); updatePeds(dt); if (live) { updateProps(dt); updateDebris(dt); updateWaves(dt); dustP.update(dt); glowP.update(dt); } animateHero(dt);
}
let lastT = 0, acc = 0, frames = 0, slowN = 0, halt = false;
function advance(raw) { // one displayed frame of game time
  let dt = Math.min(raw, 0.066); if (stopT > 0) { stopT -= raw; dt *= 0.06; } if (G.slowT > 0) { G.slowT -= raw; dt *= lerp(1, G.slow, clamp(G.slowT * 3, 0, 1)); }
  if (G.mode !== 'pause') { const n = dt > 0.034 ? 2 : 1; for (let i = 0; i < n; i++) simulate(dt / n); } updateCamera(raw); updateSun(); sky.material.uniforms.uRage.value = damp(sky.material.uniforms.uRage.value, rageK(), 3, raw); if (G.mode === 'play') { UI.update(raw); updateSay(raw); }
}
function frame(now) {
  requestAnimationFrame(frame); if (halt) return; const raw = Math.max(0.001, Math.min(0.1, (now - lastT) / 1000)); lastT = now; advance(raw); renderer.render(scene, camera);
  // adaptive resolution: hold the frame rate by trading pixels
  if (settings.quality === 'auto' && G.mode === 'play') { acc += raw; if (++frames >= 45) { const ms = (acc / frames) * 1000; if (ms > 23 && resScale > 0.55) { resScale = Math.max(0.55, resScale * 0.86); resize2(); slowN = 0; } else if (ms > 27 && ++slowN > 3 && sun.castShadow) { sun.castShadow = false; } else if (ms < 17.4 && resScale < 1 && ++resize2.up > 5) { resScale = Math.min(1, resScale * 1.1); resize2(); resize2.up = -20; } acc = frames = 0; } }
}
function resize2() { const cap = LOW ? 1.5 : 1.75; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, cap) * resScale); dustP.mat.uniforms.uH.value = glowP.mat.uniforms.uH.value = innerHeight * renderer.getPixelRatio(); } resize2.up = 0;
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); $('loadMsg').textContent = 'The graphics were reset by your device. Reload the page to play on.'; $('load').hidden = false; });

async function boot() {
  const steps = [['Laying out streets', buildGround], ['Raising the skyline', buildCity], ['Planting street lamps', buildProps], ['Starting the traffic', () => { buildCars(); buildPeds(); buildFoes(); }], ['Waking the king', () => { buildHero(); if (TOUCH) document.body.classList.add('touch'); applyQuality(); resetWorld(); menuPose(); }], ['Warming up the lights', () => { G.mode = 'menu'; simulate(0.016); updateCamera(0.016); updateSun(); renderer.compile(scene, camera); renderer.render(scene, camera); }]];
  for (let i = 0; i < steps.length; i++) { $('loadMsg').textContent = steps[i][0]; $('loadBar').style.transform = `scaleX(${(i + 0.4) / steps.length})`; await new Promise((r) => setTimeout(r, 30)); steps[i][1](); }
  $('loadBar').style.transform = 'scaleX(1)'; $('load').hidden = true; syncMute(); FS.sync(); $('menuBest').textContent = settings.best ? 'Best score ' + fmt(settings.best) : ''; show('menu'); lastT = performance.now(); requestAnimationFrame(frame);
}
/* for automated tests: window.KHARVOLD.tick(seconds) runs the real game loop without drawing */
window.KHARVOLD = { goal, beacon, rig, camera, scene, renderer, updateSun, animateHero, Sound, world, G, hero, input, view, buildings, cars, props, peds, foes, keys, settings, FS, chunks, set halt(v) { halt = v; }, tick(s) { for (let t = 0; t < s; t += 1 / 60) advance(1 / 60); }, draw() { renderer.render(scene, camera); return renderer.info.render; } };
boot().catch((e) => { console.error(e); $('loadMsg').textContent = 'This device could not start the 3D view. Update the browser or try another one.'; });
