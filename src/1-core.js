/* ---------- core: settings, maths, renderer, scene, textures ---------- */
const { THREE, CANNON, mergeGeometries } = LIB;
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
const pick = (a) => a[(Math.random() * a.length) | 0];
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
/* seeded random so the city is the same place every time */
let _seed = 20931;
const srand = () => { _seed = (_seed * 16807) % 2147483647; return (_seed - 1) / 2147483646; };
const spick = (a) => a[(srand() * a.length) | 0];

const TOUCH = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(any-pointer: fine)').matches);
const IPHONE = /iPhone|iPod/.test(navigator.userAgent);

const SAVE_KEY = 'kharvold.settings.v1';
const settings = { quality: 'auto', sens: 1, music: 0.55, sfx: 0.9, shake: 1, invertY: false, muted: false, autoFS: true, best: 0 };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SAVE_KEY) || localStorage.getItem('vorruk.settings.v1') || '{}' /* the game's old name */)); } catch (e) { /* private mode */ }
const saveSettings = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(settings)); } catch (e) { /* private mode */ } };

const LOW = TOUCH; // smaller pools on phones
const MAX = {
  bodies: LOW ? 46 : 110, chips: LOW ? 260 : 620, dust: LOW ? 420 : 1100, glow: LOW ? 360 : 900,
  rubble: LOW ? 420 : 900, cars: LOW ? 44 : 64, peds: LOW ? 50 : 90, cracks: 26,
};

/* game state shared by every system */
const G = {
  mode: 'load', time: 0, score: 0, combo: 0, comboT: 0, mult: 1, bestMult: 1, objects: 0, cars: 0, buildings: 0,
  rage: 0, raging: 0, health: 100, hurtT: 9, cellsTotal: 1, cellsGone: 0, threat: 0, slow: 1, slowT: 0, shake: 0, won: false, debrisBudget: 0,
};

const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1500);
const FOG = new THREE.Color(0xe3b48f);
scene.fog = new THREE.Fog(FOG, 130, 560);

const hemi = new THREE.HemisphereLight(0xc6daf0, 0x8d7461, 2.3);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a3, 3.1);
const SUN_DIR = new THREE.Vector3(-0.62, 0.72, 0.42).normalize();
sun.castShadow = true;
sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 420 });
sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.25;
scene.add(sun, sun.target);

/* sky dome */
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uSun: { value: SUN_DIR }, uRage: { value: 0 } },
  vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 vP; uniform vec3 uSun; uniform float uRage;
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);} 
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} 
    void main(){ vec3 d=normalize(vP); float y=max(d.y,0.);
      vec3 c=mix(vec3(.89,.62,.43),vec3(.42,.58,.70),smoothstep(0.,.32,y)); c=mix(c,vec3(.13,.27,.47),smoothstep(.25,.95,y));
      float s=max(dot(d,uSun),0.); c+=vec3(1.,.72,.38)*(pow(s,420.)*3.+pow(s,9.)*.32);
      vec2 q=d.xz/(y+.12)*1.4; float cl=n(q)*.55+n(q*2.3)*.3+n(q*5.1)*.15; cl=smoothstep(.5,.85,cl)*smoothstep(.02,.22,y);
      c=mix(c,vec3(1.,.83,.68),cl*.65); c=mix(c,c*vec3(1.2,.62,.55),uRage*.55);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
}));
scene.add(sky);

/* ---------- canvas textures ---------- */
function canvasTex(w, h, draw, opts = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: false }); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!opts.data) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = opts.aniso || 4;
  return t;
}
function speckle(g, w, h, n, a, dark = '0,0,0', light = '255,255,255') {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${srand() < 0.5 ? dark : light},${srand() * a})`;
    const s = 1 + srand() * 3; g.fillRect(srand() * w, srand() * h, s, s);
  }
}
/* a window is painted with half alpha: the shader reads that as "this is glass" */
function pane(g, x, y, w, h, col) {
  g.clearRect(x, y, w, h); g.fillStyle = `rgba(${col},0.5)`; g.fillRect(x, y, w, h);
}
const FACADES = [
  (g, S) => { // glass curtain wall
    g.fillStyle = '#6f8894'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 4; i++) { pane(g, i * 64 + 3, 6, 58, 170, '58,104,128'); pane(g, i * 64 + 3, 184, 58, 64, '44,78,98'); }
  },
  (g, S) => { // ribbon-window office
    g.fillStyle = '#d6cdbd'; g.fillRect(0, 0, S, S); speckle(g, S, S, 900, 0.07);
    g.fillStyle = 'rgba(70,55,40,.28)'; g.fillRect(0, 62, S, 5); g.fillRect(0, 200, S, 6);
    for (let i = 0; i < 3; i++) pane(g, i * 85 + 4, 68, 78, 126, '50,74,88');
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 206, S, 4);
  },
  (g, S) => { // brick apartments
    g.fillStyle = '#b5654a'; g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 10) for (let x = (y / 10 % 2) * 11 - 11; x < S; x += 22) {
      g.fillStyle = `rgba(${srand() < 0.5 ? '60,20,10' : '255,190,150'},${srand() * 0.22})`; g.fillRect(x + 1, y + 1, 20, 8);
    }
    for (let i = 0; i < 2; i++) {
      const x = 28 + i * 118; g.fillStyle = '#e8dcc6'; g.fillRect(x - 8, 50, 98, 146);
      pane(g, x, 58, 38, 126, '54,66,76'); pane(g, x + 44, 58, 38, 126, '54,66,76');
      g.fillStyle = '#4a3a34'; g.fillRect(x - 12, 196, 106, 9);
    }
  },
  (g, S) => { // art-deco stone
    g.fillStyle = '#dcbf92'; g.fillRect(0, 0, S, S); speckle(g, S, S, 1200, 0.08);
    for (const x of [0, 112, 224]) { g.fillStyle = '#efd9b2'; g.fillRect(x, 0, 32, S); g.fillStyle = 'rgba(90,60,30,.3)'; g.fillRect(x + 32, 0, 5, S); }
    for (const x of [46, 158]) { pane(g, x, 40, 54, 150, '46,60,66'); g.fillStyle = '#3f6a62'; g.fillRect(x, 196, 54, 44); g.fillStyle = '#d8a94c'; g.fillRect(x + 22, 200, 10, 36); }
  },
  (g, S) => { // dark steel grid
    g.fillStyle = '#3c434c'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) pane(g, i * 128 + 12, j * 128 + 14, 104, 100, '92,112,118');
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, 0, S, 5); g.fillRect(0, 0, 5, S); g.fillRect(126, 0, 4, S);
  },
  (g, S) => { // poured concrete, used by the skyway and roof gear
    g.fillStyle = '#b4afa6'; g.fillRect(0, 0, S, S); speckle(g, S, S, 2600, 0.12);
    g.fillStyle = 'rgba(40,40,40,.25)'; g.fillRect(0, 0, S, 4); g.fillRect(0, S / 2, S, 3);
  },
];
const shopTex = canvasTex(256, 256, (g, S) => {
  g.fillStyle = '#5b5550'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#ece2cf'; g.fillRect(0, 34, S, 30); g.fillStyle = '#26302f';
  for (const [x, w] of [[20, 70], [98, 24], [150, 86]]) g.fillRect(x, 43, w, 12);
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#d9563e' : '#f3e7d3'; g.fillRect(i * 16, 68, 16, 30); }
  pane(g, 10, 104, 104, 128, '96,120,116'); pane(g, 178, 104, 68, 128, '96,120,116');
  g.fillStyle = '#2d3c3a'; g.fillRect(124, 100, 44, 156); pane(g, 131, 110, 30, 100, '110,130,120');
}, { aniso: 8 });
const crackTex = canvasTex(256, 256, (g, S) => { // darker = cracks earlier
  g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
  const branch = (x, y, a, len, w, v) => {
    for (let i = 0; i < len; i++) {
      const nx = x + Math.cos(a) * 9, ny = y + Math.sin(a) * 9;
      g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = w;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(nx + ox, ny + oy); g.stroke(); }
      x = nx; y = ny; a += (srand() - 0.5) * 1.1;
      if (srand() < 0.2 && w > 1) branch(x, y, a + (srand() < 0.5 ? 1 : -1) * 0.9, len * 0.5, w * 0.6, Math.min(230, v + 45));
    }
  };
  for (let i = 0; i < 9; i++) branch(srand() * S, srand() * S, srand() * 6.28, 16, 3.4, 20 + i * 20);
}, { data: true });

/* one material per facade, all patched for glass, storefronts, cracks and torn-open interiors */
function cityMaterial(tex) {
  const m = new THREE.MeshLambertMaterial({ map: tex });
  m.onBeforeCompile = (s) => {
    s.uniforms.uCrack = { value: crackTex }; s.uniforms.uShop = { value: shopTex };
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 aExt; attribute vec2 aDS; varying float vFace; varying vec2 vDS; varying vec3 vWP; varying vec3 vWN;`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vFace = normal.x>.5?aExt.x:normal.x<-.5?aExt.y:normal.z>.5?aExt.z:normal.z<-.5?aExt.w:(aExt.x>2.5?3.:2.);
        vDS=aDS; vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz; vWN=normal;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uCrack; uniform sampler2D uShop; varying float vFace; varying vec2 vDS; varying vec3 vWP; varying vec3 vWN;
        float h1(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.5);} float vGlow;`)
      .replace('#include <map_fragment>', `
        vec2 uv=vMapUv; vec4 tx=texture2D(map,uv); vec3 base=tx.rgb; float glass=0.; vGlow=0.;
        if(vFace<.5){ // torn-open interior: slab, rebar, dark room
          float slab=step(uv.y,.14)+step(.93,uv.y); float bar=step(.86,fract(uv.x*9.))*step(uv.y,.2);
          base=mix(vec3(.13,.11,.11)+.10*uv.y,vec3(.50,.46,.42),min(slab,1.)); base=mix(base,vec3(.42,.2,.12),bar);
        } else if(vFace<1.5){ glass=1.-smoothstep(.6,.9,tx.a); base=tx.rgb*mix(diffuseColor.rgb,vec3(1.),glass*.6); }
        else if(vFace<2.5){ base=vec3(.47,.45,.44)*(.85+.3*h1(floor(vWP.xz*.8))); }
        else if(vFace<3.5){ base=tx.rgb*diffuseColor.rgb; }
        else { vec4 sh=texture2D(uShop,uv); glass=1.-smoothstep(.6,.9,sh.a); base=sh.rgb*mix(diffuseColor.rgb,vec3(1.),.45); }
        float d=vDS.x, sd=floor(vDS.y*251.+.5); float broken=step(.34,d)*step(h1(floor(uv*vec2(4.,3.))+sd),d*1.25);
        if(glass>.01){ vec3 r=reflect(normalize(vWP-cameraPosition),normalize(vWN)); 
          vec3 sk=mix(vec3(.80,.50,.32),vec3(.30,.47,.62),smoothstep(-.05,.5,r.y)); float fr=.28+.5*pow(1.-abs(dot(normalize(vWP-cameraPosition),vWN)),3.);
          base=mix(base,mix(base,sk,fr),glass); 
          float lit=step(.80,h1(floor(uv*vec2(3.,1.))+sd)); vGlow=lit*glass*(1.-broken);
          base=mix(base,vec3(.03),glass*broken); }
        float cr=texture2D(uCrack,uv*.85+vDS.y).r; float k=smoothstep(cr-.03,cr+.03,d*.95)*step(.02,d);
        base=mix(base,vec3(.045,.035,.035),k*.92); base*=1.-d*.28;
        diffuseColor.rgb=base;`)
      .replace('#include <color_fragment>', '')
      .replace('#include <map_fragment>', '')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.66,.28)*vGlow*.62;');
    // instance colour has to be applied before the facade code reads diffuseColor
    s.fragmentShader = s.fragmentShader.replace('vec2 uv=vMapUv;', '#include <color_fragment>\n vec2 uv=vMapUv;');
  };
  return m;
}
const cityMats = FACADES.map((f) => cityMaterial(canvasTex(256, 256, (g, S) => f(g, S))));
