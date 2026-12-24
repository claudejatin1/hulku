/* ---------- sound: everything is synthesised, there are no audio files ---------- */
const Sound = (() => {
  let ac, master, sfx, music, noise, dist, timer, step = 0, next = 0; const last = {};
  function init() {
    if (ac) { if (ac.state !== 'running') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older iOS */ }
    ac = new AC(); const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 7; comp.release.value = 0.18; master = ac.createGain(); master.connect(comp); comp.connect(ac.destination); sfx = ac.createGain(); music = ac.createGain(); sfx.connect(master); music.connect(master);
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    dist = ac.createWaveShaper(); const c = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; c[i] = Math.tanh(x * 4.5); } dist.curve = c; const dg = ac.createGain(); dg.gain.value = 0.5; dist.connect(dg); dg.connect(sfx);
    levels(); ac.resume(); next = ac.currentTime + 0.1; timer = setInterval(tick, 40);
  }
  function levels() { if (!ac) return; const t = ac.currentTime; master.gain.setTargetAtTime(settings.muted ? 0 : 1, t, 0.02); sfx.gain.setTargetAtTime(settings.sfx, t, 0.02); music.gain.setTargetAtTime(settings.music * 0.55 * (G.mode === 'pause' ? 0.35 : 1), t, 0.1); }
  const ok = (id, gap) => { if (!ac || settings.muted) return false; const t = ac.currentTime; if (last[id] && t - last[id] < gap) return false; last[id] = t; return true; };
  const far = (x, z) => (x === undefined ? 1 : clamp(1.15 - Math.hypot(x - hero.p.x, z - hero.p.z) / 190, 0.05, 1));
  function env(v, a, d, out) { const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out || sfx); return g; }
  function hiss(v, d, f0, f1, type = 'lowpass', q = 0.8, a = 0.004, out) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), t = ac.currentTime; s.buffer = noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); s.connect(f); f.connect(env(v, a, d, out)); s.start(t, Math.random()); s.stop(t + d + a + 0.05); }
  function tone(v, d, f0, f1, type = 'sine', a = 0.003, out) { const o = ac.createOscillator(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + d); o.connect(env(v, a, d, out)); o.start(t); o.stop(t + d + a + 0.05); }
  function growl(v, d, base, bend) { // two detuned saws, throat noise and a moving formant
    const t = ac.currentTime, f = ac.createBiquadFilter(), g = env(v, 0.07, d, dist); f.type = 'bandpass'; f.Q.value = 1.6; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(780, t + d * 0.35); f.frequency.linearRampToValueAtTime(240, t + d); f.connect(g);
    for (const m of [1, 1.013, 0.502]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base * m, t); o.frequency.linearRampToValueAtTime(base * bend * m, t + d * 0.3); o.frequency.linearRampToValueAtTime(base * 0.6 * m, t + d); const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 23 + m * 6; lg.gain.value = base * 0.2; l.connect(lg); lg.connect(o.frequency); o.connect(f); o.start(t); l.start(t); o.stop(t + d + 0.1); l.stop(t + d + 0.1); }
    hiss(v * 0.35, d, 900, 300, 'bandpass', 1, 0.06);
  }
  /* music: 100 bpm in D phrygian, layers join as the rampage grows */
  const BASS = [26, 0, 26, 0, 27, 0, 26, 0, 26, 0, 29, 0, 27, 26, 0, 24], LEAD = [50, 0, 0, 53, 0, 51, 0, 0, 50, 0, 57, 0, 56, 0, 53, 51], ROOT = [0, 0, 1, -2]; const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  function note(t, n, d, v, type, cut, det = 0) { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = type; o.frequency.value = hz(n); o.detune.value = det; f.type = 'lowpass'; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(cut * 0.35, t + d); f.Q.value = 4; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(f); f.connect(g); g.connect(music); o.start(t); o.stop(t + d + 0.02); }
  function drum(t, v, f0, f1, d) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * 0.6); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g); g.connect(music); o.start(t); o.stop(t + d); }
  function hit(t, v, hp, d) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = hp; f.Q.value = 0.7; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(g); g.connect(music); s.start(t, Math.random()); s.stop(t + d); }
  function tick() {
    if (!ac || ac.state !== 'running') return; if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05; const rage = G.raging > 0, s16 = 60 / (rage ? 116 : 100) / 4, play = G.mode === 'play', heat = play ? (rage ? 3 : G.mult >= 4 ? 2 : 1) : 0;
    while (next < ac.currentTime + 0.16) {
      const i = step % 16, bar = (step / 16) | 0, root = ROOT[(bar >> 1) % 4], t = next;
      if (heat || i % 4 === 0) if (BASS[i]) { note(t, BASS[i] + 12 + root, s16 * 1.7, heat ? 0.34 : 0.2, 'sawtooth', heat ? 620 : 260); if (heat) note(t, BASS[i] + root + 12, s16 * 1.7, 0.2, 'square', 300, 9); }
      if (i === 0 || (heat && (i === 6 || i === 10)) || (heat > 1 && i === 13)) drum(t, 0.85, 130, 38, 0.34); if (heat && (i === 4 || i === 12)) { hit(t, 0.4, 1700, 0.16); drum(t, 0.4, 230, 110, 0.13); } if (heat && i % 2 === 0) hit(t, i % 4 === 2 ? 0.13 : 0.06, 8200, 0.05); if (heat > 1 && i % 4 === 3) drum(t, 0.4, 190 - i * 6, 80, 0.18);
      if (i === 0 && bar % 2 === 0) for (const n of [38, 45, 50, 53]) note(t, n + root, s16 * 30, heat ? 0.05 : 0.075, 'sawtooth', 700, n); // low pad
      if (heat > 1 && bar % 4 > 1 && LEAD[i]) { note(t, LEAD[i] + root, s16 * 2.4, 0.11, 'sawtooth', 2100, -8); note(t, LEAD[i] + root, s16 * 2.4, 0.11, 'sawtooth', 2100, 8); } if (heat > 2 && i % 8 === 0) for (const n of [62, 65, 69]) note(t, n + root, s16 * 3, 0.07, 'sawtooth', 2600);
      if (!heat && bar % 2 && i % 4 === 2 && LEAD[i]) note(t, LEAD[i] + 12, s16 * 5, 0.05, 'triangle', 1600); step++; next += s16;
    }
  }
  const A = (id, gap, f) => (...a) => { if (ok(id, gap)) f(...a); };
  return {
    init, levels, get state() { return ac ? ac.state : 'none'; }, suspend() { if (ac && ac.state === 'running') ac.suspend(); }, resume() { if (ac) ac.resume(); },
    ui: A('ui', 0.03, () => tone(0.18, 0.08, 330, 520, 'square')),
    punch: A('punch', 0.05, (v) => { tone(0.95 * v, 0.24, 165, 36); hiss(0.75 * v, 0.13, 3400, 300); tone(0.3 * v, 0.06, 420, 90, 'square', 0.001, dist); }),
    whoosh: A('whoosh', 0.1, () => hiss(0.3, 0.24, 350, 1900, 'bandpass', 1.4, 0.06)),
    smash: A('smash', 0.1, (v) => { tone(1.2 * v, 0.95, 105, 21); hiss(0.95 * v, 0.75, 1900, 70); hiss(0.4, 0.2, 5200, 900, 'highpass'); tone(0.45, 0.35, 70, 28, 'square', 0.002, dist); }),
    boom: A('boom', 0.06, (v, x, z) => { v *= far(x, z); tone(0.95 * v, 0.6, 125, 25); hiss(1.0 * v, 0.75, 2600, 90); hiss(0.3 * v, 1.3, 420, 60, 'lowpass', 0.8, 0.05); }),
    collapse: A('collapse', 0.25, (v, x, z) => { v *= far(x, z); hiss(1.0 * v, 2.9, 520, 65, 'lowpass', 1, 0.3); tone(0.75 * v, 2.3, 55, 21, 'triangle', 0.1); for (let i = 0; i < 9; i++) setTimeout(() => { if (ac) { hiss(0.38 * v, 0.24, rand(300, 1500), 120); tone(0.35 * v, 0.3, rand(60, 120), 28); } }, 120 + i * rand(120, 230)); }),
    crumble: A('crumble', 0.07, (x, z) => { const v = far(x, z); hiss(0.6 * v, 0.42, 1300, 140); tone(0.45 * v, 0.24, 95, 34); }),
    glass: A('glass', 0.12, (x, z) => { const v = far(x, z); hiss(0.26 * v, 0.32, 5200, 8600, 'highpass'); for (let i = 0; i < 5; i++) { const f = rand(2300, 6200); tone(0.06 * v, rand(0.1, 0.4), f, f * 0.96, 'sine', 0.001 + i * 0.018); } }),
    crash: A('crash', 0.08, (v, x, z) => { v *= far(x, z); hiss(0.5 * v, 0.2, 3100, 700, 'bandpass', 0.9); for (const f of [211, 337, 523, 811]) tone(0.12 * v, 0.24, f * rand(0.9, 1.1), f * 0.82, 'square'); tone(0.45 * v, 0.14, 190, 55); }),
    clank: A('clank', 0.09, (x, z) => { const v = far(x, z), f = rand(480, 860); tone(0.17 * v, 0.24, f, f * 0.9, 'triangle'); tone(0.1 * v, 0.2, f * 2.7, f * 2.6, 'square'); hiss(0.18 * v, 0.08, 2600, 900); }),
    jump: A('jump', 0.1, () => { tone(0.75, 0.36, 60, 190); hiss(0.55, 0.52, 280, 2300, 'bandpass', 0.9, 0.02); tone(0.6, 0.2, 110, 34); growl(0.13, 0.35, 92, 1.4); }),
    land: A('land', 0.1, (v) => { tone(1.05 * v, 0.52, 115, 25); hiss(0.7 * v, 0.5, 1500, 90); }),
    step: A('step', 0.09, (v) => { tone(0.42 * v, 0.17, 82, 32); hiss(0.14 * v, 0.1, 650, 160); }),
    grunt: A('grunt', 0.25, () => growl(0.24, 0.34, 74, 1.25)), hurt: A('hurt', 0.2, () => { growl(0.24, 0.3, 125, 0.8); hiss(0.35, 0.14, 2100, 500); }),
    roar: A('roar', 0.4, (v) => { growl(0.72 * v, 1.65, 66, 1.65); tone(0.55 * v, 1.3, 72, 27, 'sawtooth', 0.12, dist); }),
    yelp: A('yelp', 0.35, (x, z) => { const f = rand(520, 860); tone(0.07 * far(x, z), 0.28, f, f * 1.7, 'triangle', 0.03); }), launch: A('launch', 0.1, (x, z) => hiss(0.22 * far(x, z), 0.42, 900, 3200, 'bandpass', 1.3, 0.02)),
    alarm: A('alarm', 2, () => { for (let i = 0; i < 4; i++) setTimeout(() => ac && tone(0.13, 0.26, i % 2 ? 470 : 620, i % 2 ? 465 : 610, 'square', 0.02), i * 290); }),
    rage: A('rage', 1, () => { growl(0.85, 2.1, 58, 2.0); tone(0.9, 1.5, 38, 170, 'sawtooth', 0.1, dist); hiss(0.6, 1.1, 180, 5200, 'bandpass', 1, 0.3); }),
  };
})();
