import * as THREE from 'three';

const canvas = document.querySelector('#game');
const ui = {
  soldiers: document.querySelector('#soldiers'),
  attack: document.querySelector('#attack'),
  rate: document.querySelector('#rate'),
  score: document.querySelector('#score'),
  progress: document.querySelector('#progress'),
  stage: document.querySelector('#stage'),
  bossWrap: document.querySelector('#boss-wrap'),
  bossName: document.querySelector('#boss-name'),
  bossFill: document.querySelector('#boss-fill'),
  bossHp: document.querySelector('#boss-hp'),
  squadCount: document.querySelector('#squad-count'),
  toast: document.querySelector('#toast'),
  floaters: document.querySelector('#floaters'),
  overlay: document.querySelector('#overlay'),
  overlayText: document.querySelector('#overlay-text'),
  start: document.querySelector('#start'),
  best: document.querySelector('#best'),
  pause: document.querySelector('#pause'),
  sound: document.querySelector('#sound'),
};

const params = new URLSearchParams(location.search);
const AUTOTEST = params.has('autotest');
const SIM_SPEED = AUTOTEST ? Math.min(8, Math.max(1, Number(params.get('speed')) || 1)) : 1;
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINAL_DISTANCE = 920;
const BOSS_DISTANCES = [260, 570, FINAL_DISTANCE];
const MAX_VISUAL_UNITS = 160;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x173f66);
scene.fog = new THREE.Fog(0x173f66, 48, 118);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 240);
const cameraBase = new THREE.Vector3(0, 20, 14.5);
camera.position.copy(cameraBase);
camera.lookAt(0, 0, -9);

scene.add(new THREE.HemisphereLight(0xcfe4ff, 0x2c3a55, 1.05));
const sun = new THREE.DirectionalLight(0xfff1d6, 3.0);
sun.position.set(-9, 22, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -17;
sun.shadow.camera.right = 17;
sun.shadow.camera.top = 26;
sun.shadow.camera.bottom = -26;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 60;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
sun.target.position.set(0, 0, -12);

function canvasTexture(draw, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  draw(c.getContext('2d'));
  const texture = new THREE.CanvasTexture(c);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const deckTexture = canvasTexture((g) => {
  g.fillStyle = '#e9e1d1';
  g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 2; x++) {
      g.fillStyle = (x + y) % 2 ? '#e3dac7' : '#ede4d3';
      g.fillRect(x * 256, y * 128, 256, 128);
    }
  }
  g.strokeStyle = 'rgba(140,126,102,.65)';
  g.lineWidth = 3;
  for (let y = 0; y <= 4; y++) { g.beginPath(); g.moveTo(0, y * 128); g.lineTo(512, y * 128); g.stroke(); }
  for (let x = 0; x <= 2; x++) { g.beginPath(); g.moveTo(x * 256, 0); g.lineTo(x * 256, 512); g.stroke(); }
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(160,148,124,${0.05 + Math.random() * 0.1})`;
    g.fillRect(Math.random() * 512, Math.random() * 512, 3 + Math.random() * 14, 2);
  }
}, 1, 30);

const waterTexture = canvasTexture((g) => {
  g.fillStyle = '#0b2f55';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    g.fillStyle = `rgba(120,180,230,${0.04 + Math.random() * 0.13})`;
    const w = 12 + Math.random() * 46;
    g.fillRect(Math.random() * 512, Math.random() * 512, w, 2);
  }
}, 10, 10);

const barrelTexture = canvasTexture((g) => {
  g.fillStyle = '#c97a2e';
  g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 8; x++) {
    g.fillStyle = x % 2 ? '#bd6f27' : '#d58536';
    g.fillRect(x * 64, 0, 64, 512);
    g.fillStyle = 'rgba(90,45,10,.65)';
    g.fillRect(x * 64, 0, 4, 512);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = 'rgba(120,62,16,.28)';
      g.fillRect(x * 64 + 8 + Math.random() * 44, Math.random() * 512, 3, 34 + Math.random() * 70);
    }
  }
}, 2, 1);

const materials = {
  blue: new THREE.MeshStandardMaterial({ color: 0x1b8fe8, roughness: 0.5 }),
  blueDark: new THREE.MeshStandardMaterial({ color: 0x0d5fc0, roughness: 0.55 }),
  cape: new THREE.MeshStandardMaterial({ color: 0x1593e6, roughness: 0.62 }),
  silver: new THREE.MeshStandardMaterial({ color: 0xe8eef4, roughness: 0.32, metalness: 0.55 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x9fb4c4, roughness: 0.4, metalness: 0.5 }),
  red: new THREE.MeshStandardMaterial({ color: 0xe51f38, roughness: 0.55 }),
  redDark: new THREE.MeshStandardMaterial({ color: 0xa30f27, roughness: 0.6 }),
  demon: new THREE.MeshStandardMaterial({ color: 0xd81f33, roughness: 0.62 }),
  mane: new THREE.MeshStandardMaterial({ color: 0x1c1a20, roughness: 0.9, flatShading: true }),
  skin: new THREE.MeshStandardMaterial({ color: 0xffc79a, roughness: 0.7 }),
  mask: new THREE.MeshStandardMaterial({ color: 0xfff6ec, roughness: 0.5 }),
  gun: new THREE.MeshStandardMaterial({ color: 0x2b2b30, roughness: 0.45, metalness: 0.3 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x8a5426, roughness: 0.8 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x9a6335, roughness: 0.85 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x5d3a1c, roughness: 0.9 }),
  barrelWood: new THREE.MeshStandardMaterial({ map: barrelTexture, roughness: 0.78 }),
  barrelEnd: new THREE.MeshStandardMaterial({ color: 0xe08a34, roughness: 0.8 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.35, metalness: 0.35 }),
  goldDark: new THREE.MeshStandardMaterial({ color: 0xc47f12, roughness: 0.45, metalness: 0.3 }),
  barrelBlue: new THREE.MeshStandardMaterial({ color: 0x1683ff, roughness: 0.48 }),
  barrelGold: new THREE.MeshStandardMaterial({ color: 0xffa703, roughness: 0.42 }),
  white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }),
  stone: new THREE.MeshStandardMaterial({ color: 0x8b9096, roughness: 0.92, flatShading: true }),
  stoneDark: new THREE.MeshStandardMaterial({ color: 0x646a72, roughness: 0.95, flatShading: true }),
  stoneLight: new THREE.MeshStandardMaterial({ color: 0xa8adb2, roughness: 0.9, flatShading: true }),
  water: new THREE.MeshStandardMaterial({ map: waterTexture, roughness: 0.32, metalness: 0.08 }),
  bullet: new THREE.MeshBasicMaterial({ color: 0xff7a00 }),
  glowRed: new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
};

const deck = new THREE.Mesh(
  new THREE.PlaneGeometry(10.8, 200),
  new THREE.MeshStandardMaterial({ map: deckTexture, roughness: 0.94 }),
);
deck.rotation.x = -Math.PI / 2;
deck.position.set(0, 0, -64);
deck.receiveShadow = true;
scene.add(deck);

const water = new THREE.Mesh(new THREE.PlaneGeometry(320, 260), materials.water);
water.rotation.x = -Math.PI / 2;
water.position.set(0, -3.4, -72);
scene.add(water);

for (const side of [-1, 1]) {
  const wall = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.4, 200), materials.stoneDark);
  wall.position.set(side * 5.85, -1.55, -64);
  scene.add(wall);
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.62, 200), materials.stone);
  parapet.position.set(side * 5.35, 0.31, -64);
  parapet.castShadow = true;
  parapet.receiveShadow = true;
  scene.add(parapet);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.16, 200), materials.stoneLight);
  trim.position.set(side * 5.35, 0.68, -64);
  scene.add(trim);
}

const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.78, 0.58, 1.05), materials.stone, 72);
postMesh.castShadow = true;
postMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(postMesh);

// Spiral barrel towers flanking the bridge, as in the reference video.
const scenery = [];
const towerBarrelGeo = new THREE.CylinderGeometry(0.44, 0.44, 1.0, 12);
function makeTower(side, z) {
  const group = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 2.05, 9.6, 18), materials.stoneDark);
  core.position.y = 3.4;
  core.castShadow = true;
  group.add(core);
  const barrelTransforms = [];
  const tiers = [
    { y: 1.15, r: 3.25 },
    { y: 3.75, r: 3.0 },
    { y: 6.35, r: 2.72 },
    { y: 8.85, r: 2.42 },
  ];
  for (const tier of tiers) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(tier.r, tier.r * 0.94, 0.34, 26), materials.stoneLight);
    disc.position.y = tier.y;
    disc.castShadow = true;
    disc.receiveShadow = true;
    group.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(tier.r, 0.17, 8, 36), materials.stoneDark);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = tier.y + 0.18;
    group.add(rim);
    const count = 9;
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + tier.y;
      barrelTransforms.push({
        x: Math.cos(angle) * (tier.r - 0.62),
        y: tier.y + 0.62,
        z: Math.sin(angle) * (tier.r - 0.62),
        angle,
      });
    }
  }
  const barrelsMesh = new THREE.InstancedMesh(towerBarrelGeo, materials.barrelWood, barrelTransforms.length);
  const m = new THREE.Object3D();
  const up = new THREE.Vector3(0, 1, 0);
  barrelTransforms.forEach((t, i) => {
    m.position.set(t.x, t.y, t.z);
    m.quaternion.setFromUnitVectors(up, new THREE.Vector3(Math.cos(t.angle), 0, Math.sin(t.angle)));
    m.scale.setScalar(1);
    m.updateMatrix();
    barrelsMesh.setMatrixAt(i, m.matrix);
  });
  barrelsMesh.castShadow = true;
  group.add(barrelsMesh);
  // Sloped chute from the tower base down to the bridge edge.
  const chute = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 1.5), materials.stone);
  chute.position.set(-side * 3.4, 0.55, 2.2);
  chute.rotation.z = side * 0.24;
  chute.castShadow = true;
  group.add(chute);
  const plaqueGold = makeLabel('+99', '#5d3400', 'rgba(255,190,20,.96)');
  plaqueGold.sprite.scale.set(2.3, 1.15, 1);
  plaqueGold.sprite.position.set(-side * 2.5, 7.6, 1.4);
  group.add(plaqueGold.sprite);
  const plaqueBlue = makeLabel('+1', '#ffffff', 'rgba(20,130,255,.96)');
  plaqueBlue.sprite.scale.set(2.0, 1.0, 1);
  plaqueBlue.sprite.position.set(-side * 2.7, 4.9, 1.5);
  group.add(plaqueBlue.sprite);
  group.position.set(side * 8.35, -0.6, z);
  scene.add(group);
  scenery.push(group);
  return group;
}
for (const z of [-16, -62, -108]) {
  makeTower(-1, z);
  makeTower(1, z - 7);
}

function makeLabel(text, color = '#ffffff', background = 'rgba(8,45,90,.72)') {
  const canvasEl = document.createElement('canvas');
  canvasEl.width = 384;
  canvasEl.height = 192;
  const texture = new THREE.CanvasTexture(canvasEl);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.scale.set(3.1, 1.55, 1);
  sprite.renderOrder = 20;
  const draw = (nextText, nextColor = color, nextBackground = background) => {
    const g = canvasEl.getContext('2d');
    g.clearRect(0, 0, 384, 192);
    if (nextBackground !== 'rgba(0,0,0,0)') {
      g.fillStyle = nextBackground;
      g.beginPath();
      g.roundRect(18, 28, 348, 118, 30);
      g.fill();
      g.lineWidth = 8;
      g.strokeStyle = 'rgba(255,255,255,.95)';
      g.stroke();
    } else {
      g.lineWidth = 10;
      g.strokeStyle = 'rgba(60,30,0,.85)';
    }
    g.fillStyle = nextColor;
    g.font = '900 74px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (nextBackground === 'rgba(0,0,0,0)') g.strokeText(nextText, 192, 89, 330);
    g.fillText(nextText, 192, 89, 330);
    texture.needsUpdate = true;
  };
  draw(text);
  return { sprite, draw, dispose: () => { texture.dispose(); sprite.material.dispose(); } };
}

const audio = {
  ctx: null,
  master: null,
  sfx: null,
  muted: localStorage.getItem('bridge-squad-muted') === '1',
  ensure() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.sfx = this.ctx.createGain();
      this.sfx.gain.value = 0.72;
      this.sfx.connect(this.master).connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  },
  tone(freq, duration = 0.08, type = 'square', volume = 0.08, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq * (0.94 + Math.random() * 0.12), t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + duration);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(this.sfx);
    osc.start(t);
    osc.stop(t + duration);
  },
  shoot() { this.tone(720, 0.045, 'square', 0.018, -360); },
  hit() { this.tone(180, 0.05, 'triangle', 0.035, -70); },
  pickup() { this.tone(660, 0.1, 'sine', 0.09, 440); setTimeout(() => this.tone(990, 0.12, 'sine', 0.07, 220), 65); },
  hurt() { this.tone(130, 0.16, 'sawtooth', 0.09, -60); },
  boom() { this.tone(82, 0.42, 'sawtooth', 0.16, -45); },
};
ui.sound.textContent = audio.muted ? 'שקט' : 'צליל';
ui.sound.setAttribute('aria-label', audio.muted ? 'הפעלת צליל' : 'כיבוי צליל');

const state = {
  mode: 'menu',
  time: 0,
  distance: 0,
  soldiers: 10,
  attack: 1,
  rate: 2.6,
  level: 1,
  score: 0,
  kills: 0,
  barrelsBroken: 0,
  squadX: 0,
  targetX: 0,
  squadVelocity: 0,
  fireTimer: 0,
  nextBarrels: 18,
  nextWave: 58,
  bossIndex: 0,
  boss: null,
  trauma: 0,
  hitStop: 0,
  hurtFlash: 0,
  best: Number(localStorage.getItem('bridge-squad-best') || 0),
};

const barrels = [];
const enemies = [];
const bullets = [];
const particles = [];
const input = { keys: new Set(), dragging: false, pointerId: null, startClientX: 0, startSquadX: 0 };

function formationPositions(count) {
  const visible = Math.min(Math.max(1, Math.round(count)), MAX_VISUAL_UNITS);
  const positions = [];
  for (let i = 0; i < visible; i++) {
    const r = 0.30 * Math.sqrt(i);
    const angle = i * 2.39996;
    positions.push({
      x: Math.cos(angle) * r,
      z: 5.3 + Math.sin(angle) * r * 0.92,
      row: i,
      col: 0,
    });
  }
  const radius = visible > 1 ? 0.30 * Math.sqrt(visible - 1) : 0;
  return { positions, halfWidth: Math.max(0.55, radius + 0.4), radius };
}

function instancedPart(geometry, material, count, shadow = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.castShadow = shadow;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(mesh);
  return mesh;
}

function createKnightMeshes(count) {
  return {
    cape: instancedPart(new THREE.ConeGeometry(0.52, 1.25, 9), materials.cape, count),
    torso: instancedPart(new THREE.CapsuleGeometry(0.25, 0.42, 4, 10), materials.silver, count),
    helmet: instancedPart(new THREE.SphereGeometry(0.25, 14, 11), materials.blue, count),
    plume: instancedPart(new THREE.BoxGeometry(0.16, 0.27, 0.5), materials.white, count),
    shield: instancedPart(new THREE.BoxGeometry(0.46, 0.62, 0.09), materials.blue, count),
    stock: instancedPart(new THREE.BoxGeometry(0.12, 0.13, 0.92), materials.leather, count, false),
    bow: instancedPart(new THREE.TorusGeometry(0.5, 0.06, 6, 14, Math.PI), materials.leather, count, false),
  };
}

function createEnemyMeshes(count) {
  return {
    robe: instancedPart(new THREE.ConeGeometry(0.44, 1.12, 9), materials.red, count),
    hood: instancedPart(new THREE.SphereGeometry(0.3, 13, 10), materials.redDark, count),
    mask: instancedPart(new THREE.SphereGeometry(0.2, 12, 9), materials.mask, count, false),
    mouth: instancedPart(new THREE.BoxGeometry(0.2, 0.05, 0.04), materials.gun, count, false),
    spear: instancedPart(new THREE.BoxGeometry(0.055, 0.055, 1.05), materials.gun, count, false),
  };
}

const playerMeshes = createKnightMeshes(MAX_VISUAL_UNITS);
const enemyMeshes = createEnemyMeshes(MAX_VISUAL_UNITS);
const bulletMesh = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.075, 0.85, 3, 7), materials.bullet, 280);
bulletMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(bulletMesh);
const particleMesh = new THREE.InstancedMesh(
  new THREE.SphereGeometry(0.11, 7, 5),
  new THREE.MeshBasicMaterial({ vertexColors: true }),
  320,
);
particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(particleMesh);

const dummy = new THREE.Object3D();
const tempVector = new THREE.Vector3();
const tempColor = new THREE.Color();

function stage() {
  return Math.min(4, 1 + Math.floor(state.distance / 240));
}

function toast(text, color = '#0757c9') {
  ui.toast.textContent = text;
  ui.toast.style.color = color;
  ui.toast.classList.remove('show');
  void ui.toast.offsetWidth;
  ui.toast.classList.add('show');
}

function floater(worldPosition, text, color = '#ffffff', size = 22) {
  const projected = worldPosition.clone().project(camera);
  if (projected.z > 1) return;
  const el = document.createElement('div');
  el.className = 'floater';
  el.textContent = text;
  el.style.left = `${(projected.x * 0.5 + 0.5) * innerWidth}px`;
  el.style.top = `${(-projected.y * 0.5 + 0.5) * innerHeight}px`;
  el.style.color = color;
  el.style.fontSize = `${size}px`;
  ui.floaters.append(el);
  setTimeout(() => el.remove(), 780);
}

function burst(position, color, amount = 10, speed = 4) {
  for (let i = 0; i < amount && particles.length < 320; i++) {
    particles.push({
      x: position.x, y: position.y, z: position.z,
      vx: (Math.random() - 0.5) * speed,
      vy: 1.5 + Math.random() * speed * 0.75,
      vz: (Math.random() - 0.5) * speed,
      life: 0.45 + Math.random() * 0.4,
      maxLife: 0.85,
      color,
      scale: 0.65 + Math.random() * 1.15,
    });
  }
}

function feedback(tier, position, color) {
  if (REDUCED_MOTION) {
    if (position) burst(position, color, tier === 'large' ? 14 : 6, 3);
    return;
  }
  if (tier === 'small') state.trauma = Math.min(1, state.trauma + 0.08);
  if (tier === 'medium') {
    state.trauma = Math.min(1, state.trauma + 0.28);
    state.hitStop = Math.max(state.hitStop, 0.035);
  }
  if (tier === 'large') {
    state.trauma = Math.min(1, state.trauma + 0.62);
    state.hitStop = Math.max(state.hitStop, 0.09);
  }
  if (position) burst(position, color, tier === 'large' ? 34 : tier === 'medium' ? 14 : 5, tier === 'large' ? 6 : 4);
}

function makeWoodenBarrel(scale = 1) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.12, 18), materials.barrelWood);
  body.rotation.x = Math.PI / 2;
  body.castShadow = true;
  group.add(body);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.62, 22), materials.barrelEnd);
  cap.position.z = 0.57;
  group.add(cap);
  const capRing = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.055, 7, 24), materials.woodDark);
  capRing.position.z = 0.58;
  group.add(capRing);
  const capCore = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), materials.woodDark);
  capCore.position.z = 0.585;
  group.add(capCore);
  for (const z of [-0.38, 0.38]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.05, 7, 26), materials.gun);
    band.position.z = z;
    group.add(band);
  }
  group.scale.setScalar(scale);
  return group;
}

function makeBarrel({ x, kind, label, hp, reward }) {
  const group = new THREE.Group();
  const main = makeWoodenBarrel(1.12);
  main.position.y = 0.78;
  group.add(main);
  const behind = makeWoodenBarrel(0.92);
  behind.position.set(x > 0 ? 0.72 : -0.72, 0.64, -0.95);
  group.add(behind);
  const labelObj = makeLabel(
    label,
    kind === 'soldiers' ? '#ffffff' : '#5d3400',
    kind === 'soldiers' ? 'rgba(20,130,255,.97)' : 'rgba(255,190,20,.97)',
  );
  labelObj.sprite.position.y = 2.45;
  group.add(labelObj.sprite);
  const hpLabel = makeLabel(String(Math.ceil(hp)), '#ffffff', 'rgba(0,0,0,0)');
  hpLabel.sprite.scale.set(1.5, 0.75, 1);
  hpLabel.sprite.position.set(0, 0.72, 0.72);
  group.add(hpLabel.sprite);
  group.position.set(x, 0, -64);
  scene.add(group);
  const barrel = { group, x, z: -64, kind, label, hp, maxHp: hp, reward, labelObj, hpLabel, flash: 0, body: main };
  barrels.push(barrel);
  return barrel;
}

function spawnBarrelPair() {
  const s = stage();
  const soldierChoices = [3, 5, 8, 12, 18, 28, 45, 70, 99, 99];
  const index = Math.min(soldierChoices.length - 1, Math.floor(state.distance / 105) + Math.floor(Math.random() * 2));
  const soldiers = soldierChoices[index];
  const upgrades = [
    { label: 'RATE +20%', reward: { type: 'rate', amount: 0.2 }, hp: 22 + s * 11 },
    { label: 'ATK +1', reward: { type: 'attack', amount: 1 }, hp: 32 + s * 14 },
    { label: 'LV +1', reward: { type: 'level', amount: 1 }, hp: 52 + s * 20 },
  ];
  const upgrade = upgrades[Math.floor(Math.random() * upgrades.length)];
  makeBarrel({
    x: -3.25,
    kind: 'upgrade',
    label: upgrade.label,
    hp: upgrade.hp,
    reward: upgrade.reward,
  });
  makeBarrel({
    x: 3.25,
    kind: 'soldiers',
    label: `+${soldiers}`,
    hp: 13 + soldiers * (0.72 + s * 0.14),
    reward: { type: 'soldiers', amount: soldiers },
  });
}

function spawnWave() {
  const s = stage();
  const count = Math.min(48, 6 + s * 3 + Math.floor(state.distance / 140));
  const cols = Math.min(11, Math.max(5, Math.ceil(Math.sqrt(count * 1.7))));
  const centerX = (Math.random() - 0.5) * 1.4;
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    enemies.push({
      x: centerX + (col - (cols - 1) / 2) * 0.56 + (Math.random() - 0.5) * 0.1,
      z: -64 - row * 0.58,
      hp: 1.8 + s * 1.05 + state.distance / 450,
      maxHp: 1.8 + s * 1.05 + state.distance / 450,
      speed: 0.82 + Math.random() * 0.38 + s * 0.07,
      phase: Math.random() * Math.PI * 2,
      flash: 0,
    });
  }
  toast('גל אדומים!', '#d90429');
}

function makeBoss(index) {
  const group = new THREE.Group();
  const mane = new THREE.Mesh(new THREE.SphereGeometry(1.85, 18, 14), materials.mane);
  mane.scale.set(1.08, 1.12, 0.92);
  mane.position.set(0, 2.75, -0.25);
  mane.castShadow = true;
  group.add(mane);
  const torso = new THREE.Mesh(new THREE.SphereGeometry(1.25, 16, 12), materials.demon);
  torso.scale.set(1, 1.05, 0.8);
  torso.position.set(0, 1.95, 0.55);
  torso.castShadow = true;
  group.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.78, 16, 12), materials.mane);
  head.position.set(0, 3.85, 0.55);
  head.castShadow = true;
  group.add(head);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 11), materials.demon);
  face.scale.set(0.9, 0.95, 0.65);
  face.position.set(0, 3.68, 1.05);
  group.add(face);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.5, 8), materials.stoneLight);
    horn.position.set(side * 0.85, 4.55, 0.25);
    horn.rotation.z = side * -0.85;
    horn.castShadow = true;
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 9), materials.steel);
    pad.scale.set(1, 0.72, 1);
    pad.position.set(side * 1.72, 3.35, 0.25);
    pad.castShadow = true;
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.52, 1.7, 5, 10), materials.demon);
    arm.position.set(side * 2.15, 1.95, 0.55);
    arm.rotation.z = side * 0.38;
    arm.castShadow = true;
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.68, 13, 10), materials.redDark);
    fist.position.set(side * 2.55, 0.72, 0.85);
    fist.castShadow = true;
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.44, 0.95, 5, 10), materials.demon);
    leg.position.set(side * 0.78, 0.72, 0.35);
    leg.rotation.z = side * 0.18;
    leg.castShadow = true;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), materials.glowRed);
    eye.position.set(side * 0.26, 3.88, 1.42);
    group.add(horn, pad, arm, fist, leg, eye);
  }
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.06), materials.glowRed);
  mouth.position.set(0, 3.42, 1.48);
  group.add(mouth);
  const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.85, 10), materials.stoneDark);
  skirt.position.set(0, 1.05, 0.45);
  group.add(skirt);
  group.scale.setScalar(1.18);
  group.position.set(0, 0, -50);
  scene.add(group);
  const hp = [1150, 2700, 5000][index] || 6000;
  state.boss = {
    group, x: 0, z: -50, hp, maxHp: hp, index, flash: 0, attackTimer: 0,
    name: ['ענק הגשר', 'מפלצת הנהר', 'מלך האדומים'][index] || 'בוס',
  };
  ui.bossName.textContent = state.boss.name;
  ui.bossWrap.hidden = false;
  toast(`${state.boss.name} מגיע!`, '#d90429');
  audio.boom();
}

function removeBarrel(barrel) {
  scene.remove(barrel.group);
  barrel.labelObj.dispose();
  barrel.hpLabel.dispose();
  barrels.splice(barrels.indexOf(barrel), 1);
}

function applyReward(barrel) {
  const { type, amount } = barrel.reward;
  if (type === 'soldiers') {
    state.soldiers += amount;
    toast(`+${amount} חיילים`);
  } else if (type === 'rate') {
    state.rate = Math.min(7, state.rate * (1 + amount));
    toast('קצב אש עלה!', '#b96a00');
  } else if (type === 'attack') {
    state.attack += amount;
    toast(`נזק ${state.attack}!`, '#b96a00');
  } else if (type === 'level') {
    state.level += amount;
    state.attack += 1;
    state.rate = Math.min(7, state.rate * 1.12);
    toast(`רמה ${state.level}!`, '#b96a00');
  }
  state.barrelsBroken++;
  state.score += 100 + stage() * 25;
  feedback('medium', barrel.group.position.clone().setY(1.2), barrel.kind === 'soldiers' ? 0x35a7ff : 0xffc300);
  audio.pickup();
  updateHud();
}

function damageBarrel(barrel, damage, hitPosition) {
  barrel.hp -= damage;
  barrel.flash = 0.09;
  barrel.hpLabel.draw(String(Math.max(0, Math.ceil(barrel.hp))), '#ffffff', 'rgba(20,30,45,.68)');
  if (Math.random() < 0.2) floater(hitPosition, `-${Math.round(damage)}`, '#fff36b', 17);
  if (barrel.hp <= 0) {
    applyReward(barrel);
    removeBarrel(barrel);
  }
}

function loseSoldiers(amount, reason) {
  if (state.mode !== 'playing') return;
  const lost = Math.min(state.soldiers, amount);
  state.soldiers -= lost;
  state.hurtFlash = 0.22;
  feedback('medium', new THREE.Vector3(state.squadX, 1.2, 5), 0xff3045);
  audio.hurt();
  if (lost > 0) toast(`-${lost} חיילים`, '#d90429');
  if (state.soldiers <= 0) endGame(false, reason);
  updateHud();
}

function damageEnemy(enemy, damage, hitPosition) {
  enemy.hp -= damage;
  enemy.flash = 0.08;
  if (enemy.hp <= 0) {
    const index = enemies.indexOf(enemy);
    if (index >= 0) enemies.splice(index, 1);
    state.kills++;
    state.score += 12;
    burst(hitPosition, 0xff4055, 7, 3.2);
    audio.hit();
  }
}

function damageBoss(damage, hitPosition) {
  const boss = state.boss;
  if (!boss) return;
  boss.hp -= damage;
  boss.flash = 0.07;
  if (Math.random() < 0.16) floater(hitPosition, `-${Math.round(damage)}`, '#ffe45e', 19);
  if (boss.hp <= 0) {
    feedback('large', boss.group.position.clone().setY(2.4), 0xff8a3d);
    audio.boom();
    state.score += 1000 + boss.index * 750;
    scene.remove(boss.group);
    const wasFinal = boss.index >= BOSS_DISTANCES.length - 1;
    state.boss = null;
    state.bossIndex++;
    ui.bossWrap.hidden = true;
    if (wasFinal) endGame(true);
    else toast('הבוס נפל!');
  }
  updateHud();
}

function fire() {
  const { positions } = formationPositions(state.soldiers);
  const shooters = [...positions].sort((a, b) => a.z - b.z).slice(0, 16);
  for (const shooter of shooters) {
    if (bullets.length >= 270) break;
    bullets.push({
      x: state.squadX + shooter.x,
      y: 1.12,
      z: shooter.z - 0.8,
      damage: state.attack,
    });
  }
  if (shooters.length) audio.shoot();
}

function updateHud() {
  ui.soldiers.textContent = Math.max(0, Math.ceil(state.soldiers));
  ui.attack.textContent = state.attack;
  ui.rate.textContent = state.rate.toFixed(1);
  ui.score.textContent = Math.floor(state.score).toLocaleString('he-IL');
  ui.squadCount.textContent = Math.max(0, Math.ceil(state.soldiers));
  ui.progress.style.width = `${Math.min(100, (state.distance / FINAL_DISTANCE) * 100)}%`;
  ui.stage.textContent = `שלב ${Math.min(3, stage())} · ${Math.floor(state.distance)} מ׳`;
  if (state.boss) {
    ui.bossFill.style.width = `${Math.max(0, (state.boss.hp / state.boss.maxHp) * 100)}%`;
    ui.bossHp.textContent = `${Math.max(0, Math.ceil(state.boss.hp))} / ${state.boss.maxHp}`;
  }
}

function clearEntities() {
  for (const barrel of [...barrels]) removeBarrel(barrel);
  enemies.length = 0;
  bullets.length = 0;
  particles.length = 0;
  if (state.boss) scene.remove(state.boss.group);
  state.boss = null;
  ui.bossWrap.hidden = true;
}

function startGame() {
  audio.ensure();
  clearEntities();
  Object.assign(state, {
    mode: 'playing', time: 0, distance: 0, soldiers: 10, attack: 1, rate: 2.6,
    level: 1, score: 0, kills: 0, barrelsBroken: 0, squadX: 0, targetX: 0,
    squadVelocity: 0, fireTimer: 0.15, nextBarrels: 16, nextWave: 58,
    bossIndex: 0, trauma: 0, hitStop: 0, hurtFlash: 0,
  });
  ui.overlay.hidden = true;
  ui.pause.textContent = 'II';
  toast('גררו כדי לכוון');
  updateHud();
}

function endGame(won, reason = '') {
  if (state.mode === 'over' || state.mode === 'won') return;
  state.mode = won ? 'won' : 'over';
  state.score += Math.floor(state.distance);
  if (state.score > state.best) {
    state.best = Math.floor(state.score);
    localStorage.setItem('bridge-squad-best', String(state.best));
  }
  ui.overlayText.textContent = won
    ? `ניצחתם את מלך האדומים עם ${Math.ceil(state.soldiers)} חיילים. ניקוד ${Math.floor(state.score).toLocaleString('he-IL')}, ${state.kills} אויבים נפלו ו-${state.barrelsBroken} חביות נשברו.`
    : `החוליה נפלה אחרי ${Math.floor(state.distance)} מטרים${reason ? ` (${reason})` : ''}. ניקוד ${Math.floor(state.score).toLocaleString('he-IL')}, ${state.kills} אויבים נפלו ו-${state.barrelsBroken} חביות נשברו.`;
  ui.start.textContent = 'עוד ניסיון';
  ui.best.textContent = state.best ? `שיא אישי: ${state.best.toLocaleString('he-IL')}` : '';
  ui.overlay.hidden = false;
  ui.start.focus({ preventScroll: true });
  if (won) audio.pickup(); else audio.boom();
  updateHud();
}

function togglePause() {
  if (state.mode === 'playing') {
    state.mode = 'paused';
    ui.pause.textContent = '▶';
    toast('הפסקה');
  } else if (state.mode === 'paused') {
    state.mode = 'playing';
    ui.pause.textContent = 'II';
  }
}

function botTarget() {
  if (state.boss && state.boss.z > -42) return state.boss.x;
  const closeEnemies = enemies.filter((enemy) => enemy.z > -30 && enemy.z < 4);
  if (closeEnemies.length > 7) {
    return closeEnemies.reduce((sum, enemy) => sum + enemy.x, 0) / closeEnemies.length;
  }
  const reachable = barrels.filter((barrel) => barrel.z > -52 && barrel.z < 4)
    .sort((a, b) => b.z - a.z);
  if (reachable.length) {
    const preferredKind = state.soldiers < 24 && !(state.attack === 1 && state.distance > 150) ? 'soldiers' : 'upgrade';
    return (reachable.find((barrel) => barrel.kind === preferredKind) || reachable[0]).x;
  }
  if (closeEnemies.length) {
    return closeEnemies.reduce((sum, enemy) => sum + enemy.x, 0) / closeEnemies.length;
  }
  return 0;
}

function updatePlayer(dt) {
  const axis = (input.keys.has('ArrowRight') || input.keys.has('KeyD') ? 1 : 0)
    - (input.keys.has('ArrowLeft') || input.keys.has('KeyA') ? 1 : 0);
  if (axis) state.targetX += axis * dt * 9;
  if (AUTOTEST && state.mode === 'playing') state.targetX = botTarget();
  const { halfWidth } = formationPositions(state.soldiers);
  const limit = Math.max(1.15, 4.55 - halfWidth);
  state.targetX = THREE.MathUtils.clamp(state.targetX, -limit, limit);
  const previousX = state.squadX;
  state.squadX = THREE.MathUtils.damp(state.squadX, state.targetX, 11, dt);
  state.squadVelocity = dt > 0 ? (state.squadX - previousX) / dt : 0;
}

function updateSpawns() {
  if (!state.boss && state.distance >= state.nextBarrels) {
    spawnBarrelPair();
    state.nextBarrels += 42;
  }
  if (!state.boss && state.distance >= state.nextWave) {
    spawnWave();
    state.nextWave += 64;
  }
  if (!state.boss && state.bossIndex < BOSS_DISTANCES.length
      && state.distance >= BOSS_DISTANCES[state.bossIndex]) {
    makeBoss(state.bossIndex);
    state.nextWave = Math.max(state.nextWave, state.distance + 95);
    state.nextBarrels = Math.max(state.nextBarrels, state.distance + 72);
  }
}

function updateEntities(dt, worldSpeed) {
  for (const barrel of [...barrels]) {
    barrel.z += worldSpeed * dt;
    barrel.flash = Math.max(0, barrel.flash - dt);
    barrel.group.position.set(barrel.x, 0, barrel.z);
    barrel.group.rotation.y = Math.sin(state.time * 1.4 + barrel.x) * 0.08;
    const pulse = barrel.flash > 0 ? 1.09 : 1;
    barrel.group.scale.setScalar(pulse);
    const labelScale = THREE.MathUtils.clamp(1 - Math.max(0, barrel.z + 18) / 55, 0.52, 1);
    barrel.labelObj.sprite.scale.set(3.1 * labelScale, 1.55 * labelScale, 1);
    barrel.hpLabel.sprite.scale.set(1.55 * labelScale, 0.78 * labelScale, 1);
    if (barrel.z > 5.1 && Math.abs(barrel.x - state.squadX) < 1.05) {
      feedback('medium', barrel.group.position.clone().setY(1), 0xff8a3d);
      removeBarrel(barrel);
      loseSoldiers(3, 'חבית שלא נשברה התנגשה בחוליה');
    } else if (barrel.z > 13) {
      removeBarrel(barrel);
    }
  }

  const { halfWidth } = formationPositions(state.soldiers);
  for (const enemy of [...enemies]) {
    enemy.z += (worldSpeed + enemy.speed) * dt;
    if (enemy.z > -24) enemy.x += THREE.MathUtils.clamp(state.squadX - enemy.x, -1, 1) * dt * 0.55;
    enemy.flash = Math.max(0, enemy.flash - dt);
    if (enemy.z > 4.55 && Math.abs(enemy.x - state.squadX) < halfWidth + 0.42) {
      enemies.splice(enemies.indexOf(enemy), 1);
      loseSoldiers(1, 'האדומים פרצו את החוליה');
      if (state.mode !== 'playing') return;
    } else if (enemy.z > 13) {
      enemies.splice(enemies.indexOf(enemy), 1);
      state.score = Math.max(0, state.score - 5);
    }
  }

  if (state.boss) {
    const boss = state.boss;
    const desiredZ = -11.5;
    if (boss.z < desiredZ) boss.z += Math.min(9, (desiredZ - boss.z) * 0.55 + 1.2) * dt;
    boss.x = Math.sin(state.time * 0.55) * 1.15;
    boss.flash = Math.max(0, boss.flash - dt);
    boss.group.position.set(boss.x, Math.abs(Math.sin(state.time * 3.2)) * 0.16, boss.z);
    boss.group.rotation.z = Math.sin(state.time * 2.1) * 0.045;
    boss.group.scale.setScalar(boss.flash > 0 ? 1.025 : 1);
    if (boss.z >= desiredZ - 0.1) {
      boss.attackTimer += dt;
      if (boss.attackTimer > 3) {
        boss.attackTimer = 0;
        loseSoldiers(Math.max(1, Math.round(state.soldiers * 0.03)), 'הבוס מחץ את החוליה');
      }
    }
  }
}

function updateBullets(dt) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i];
    bullet.z -= 38 * dt;
    let consumed = bullet.z < -48;
    const hitPosition = new THREE.Vector3(bullet.x, bullet.y, bullet.z);

    if (!consumed && state.boss && Math.abs(bullet.z - state.boss.z) < 1.35
        && Math.abs(bullet.x - state.boss.x) < 1.95) {
      damageBoss(bullet.damage, hitPosition);
      consumed = true;
    }

    if (!consumed) {
      for (const barrel of [...barrels]) {
        if (Math.abs(bullet.z - barrel.z) < 0.82 && Math.abs(bullet.x - barrel.x) < 0.88) {
          damageBarrel(barrel, bullet.damage, hitPosition);
          consumed = true;
          break;
        }
      }
    }

    if (!consumed) {
      let nearest = null;
      let nearestDistance = Infinity;
      for (const enemy of enemies) {
        const dz = Math.abs(bullet.z - enemy.z);
        const dx = Math.abs(bullet.x - enemy.x);
        if (dz < 0.72 && dx < 0.58 && dz + dx < nearestDistance) {
          nearest = enemy;
          nearestDistance = dz + dx;
        }
      }
      if (nearest) {
        damageEnemy(nearest, bullet.damage, hitPosition);
        consumed = true;
      }
    }

    if (consumed) bullets.splice(i, 1);
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vy -= 8.5 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    if (p.life <= 0 || p.y < -0.5) particles.splice(i, 1);
  }
}

function setPart(mesh, i, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  dummy.position.set(x, y, z);
  dummy.rotation.set(rx, ry, rz);
  dummy.scale.set(sx, sy, sz);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

function renderKnights(units) {
  const visible = Math.min(units.length, MAX_VISUAL_UNITS);
  for (const mesh of Object.values(playerMeshes)) mesh.count = visible;
  for (let i = 0; i < visible; i++) {
    const unit = units[i];
    const bob = Math.abs(Math.sin(state.time * 12 + unit.phase)) * 0.11;
    const sway = Math.sin(state.time * 12 + unit.phase) * 0.07 - state.squadVelocity * 0.03;
    const sc = unit.flash > 0 ? 1.14 : 1;
    setPart(playerMeshes.cape, i, unit.x, 0.58 + bob, unit.z + 0.2, 0.22, 0, sway, sc, sc, sc * 0.62);
    setPart(playerMeshes.torso, i, unit.x, 0.82 + bob, unit.z, 0.1, 0, sway, sc, sc, sc);
    setPart(playerMeshes.helmet, i, unit.x, 1.34 + bob, unit.z - 0.04, 0, 0, sway, sc, sc * 1.12, sc);
    setPart(playerMeshes.plume, i, unit.x, 1.56 + bob, unit.z + 0.05, -0.3, 0, sway, sc, sc, sc);
    setPart(playerMeshes.shield, i, unit.x - 0.36, 0.84 + bob, unit.z - 0.2, 0, 0.35, sway, sc, sc, sc);
    setPart(playerMeshes.stock, i, unit.x + 0.2, 1.06 + bob, unit.z - 0.5, 0, 0, 0, sc, sc, sc);
    setPart(playerMeshes.bow, i, unit.x + 0.2, 1.1 + bob, unit.z - 0.95, Math.PI / 2.15, 0, 0, sc, sc, sc);
  }
  for (const mesh of Object.values(playerMeshes)) mesh.instanceMatrix.needsUpdate = true;
}

function renderEnemies(units) {
  const visible = Math.min(units.length, MAX_VISUAL_UNITS);
  for (const mesh of Object.values(enemyMeshes)) mesh.count = visible;
  for (let i = 0; i < visible; i++) {
    const unit = units[i];
    const bob = Math.abs(Math.sin(state.time * 13 + (unit.phase || i))) * 0.12;
    const sway = Math.sin(state.time * 13 + (unit.phase || i)) * 0.09;
    const sc = (unit.flash > 0 ? 1.18 : 1) * 1.05;
    setPart(enemyMeshes.robe, i, unit.x, 0.56 + bob, unit.z, -0.12, 0, sway, sc, sc, sc * 0.8);
    setPart(enemyMeshes.hood, i, unit.x, 1.3 + bob, unit.z, 0, 0, sway, sc, sc * 1.1, sc);
    setPart(enemyMeshes.mask, i, unit.x, 1.24 + bob, unit.z + 0.21, 0, 0, sway, sc, sc, sc * 0.55);
    setPart(enemyMeshes.mouth, i, unit.x, 1.16 + bob, unit.z + 0.34, 0, 0, sway, sc, sc, sc);
    setPart(enemyMeshes.spear, i, unit.x + 0.34, 0.98 + bob, unit.z + 0.34, 0.35, 0, 0, sc, sc, sc);
  }
  for (const mesh of Object.values(enemyMeshes)) mesh.instanceMatrix.needsUpdate = true;
}

function renderDynamic() {
  const formation = formationPositions(Math.max(1, state.soldiers));
  const playerUnits = formation.positions.map((p, i) => ({
    x: state.squadX + p.x,
    z: p.z,
    phase: i * 0.73,
    flash: state.hurtFlash,
  }));
  renderKnights(state.soldiers > 0 ? playerUnits : []);
  renderEnemies(enemies);

  bulletMesh.count = Math.min(bullets.length, 280);
  const bulletColor = state.level >= 3 ? 0xff2fd6 : state.level >= 2 ? 0xff6a00 : 0xff9500;
  bullets.slice(0, 280).forEach((bullet, i) => {
    dummy.position.set(bullet.x, bullet.y, bullet.z);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bulletMesh.setMatrixAt(i, dummy.matrix);
    bulletMesh.setColorAt(i, tempColor.setHex(bulletColor));
  });
  bulletMesh.instanceMatrix.needsUpdate = true;
  if (bulletMesh.instanceColor) bulletMesh.instanceColor.needsUpdate = true;

  particleMesh.count = Math.min(particles.length, 320);
  particles.slice(0, 320).forEach((particle, i) => {
    dummy.position.set(particle.x, particle.y, particle.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(particle.scale * Math.max(0.15, particle.life / particle.maxLife));
    dummy.updateMatrix();
    particleMesh.setMatrixAt(i, dummy.matrix);
    particleMesh.setColorAt(i, tempColor.setHex(particle.color));
  });
  particleMesh.instanceMatrix.needsUpdate = true;
  if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;

  let postIndex = 0;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 36; i++) {
      const z = 18 - ((i * 4.4 + state.distance) % 158);
      dummy.position.set(side * 5.35, 1.02, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      postMesh.setMatrixAt(postIndex++, dummy.matrix);
    }
  }
  postMesh.instanceMatrix.needsUpdate = true;

  tempVector.set(state.squadX, 3.4, 4.6).project(camera);
  ui.squadCount.style.left = `${(tempVector.x * 0.5 + 0.5) * innerWidth}px`;
  ui.squadCount.style.top = `${(-tempVector.y * 0.5 + 0.5) * innerHeight}px`;
  ui.squadCount.style.color = state.hurtFlash > 0 ? '#d90429' : '#0757c9';
}

function updateScenery(dt, worldSpeed) {
  deckTexture.offset.y = (state.distance / 12.5) % 1;
  waterTexture.offset.y = (state.distance / 26) % 1;
  for (const item of scenery) {
    item.position.z += worldSpeed * dt;
    if (item.position.z > 34) item.position.z -= 138;
  }
}

let hudTimer = 0;
function simulate(rawDt) {
  const dt = state.hitStop > 0 ? rawDt * 0.12 : rawDt;
  state.hitStop = Math.max(0, state.hitStop - rawDt);
  state.hurtFlash = Math.max(0, state.hurtFlash - rawDt);
  state.time += dt;

  if (state.mode === 'playing') {
    const worldSpeed = (7.4 + stage() * 0.45 + Math.min(1.4, state.distance / 650)) * (state.boss ? 0.16 : 1);
    state.distance += worldSpeed * dt;
    state.score += dt * 2;
    updatePlayer(dt);
    updateSpawns();
    updateEntities(dt, worldSpeed);
    state.fireTimer -= dt;
    const interval = 1 / state.rate;
    while (state.fireTimer <= 0 && state.mode === 'playing') {
      fire();
      state.fireTimer += interval;
    }
    updateBullets(dt);
    updateScenery(dt, worldSpeed);
  } else if (state.mode === 'menu') {
    updatePlayer(dt);
    updateScenery(dt, 2.2);
  }

  updateParticles(dt);
  state.trauma = Math.max(0, state.trauma - rawDt * 1.7);
  const shake = REDUCED_MOTION ? 0 : state.trauma * state.trauma * 0.42;
  camera.position.set(
    cameraBase.x + state.squadX * 0.32 + (Math.random() - 0.5) * shake,
    cameraBase.y + (Math.random() - 0.5) * shake,
    cameraBase.z,
  );
  camera.lookAt(state.squadX * 0.45, 0, -10.5);
  renderDynamic();

  hudTimer -= rawDt;
  if (hudTimer <= 0) {
    hudTimer = 0.12;
    updateHud();
  }
}

function resize() {
  const aspect = innerWidth / innerHeight;
  camera.aspect = aspect;
  if (aspect < 0.72) {
    camera.fov = 58;
    cameraBase.set(0, 16.8, 15.8);
  } else if (aspect < 1.05) {
    camera.fov = 54;
    cameraBase.set(0, 16.2, 16.2);
  } else {
    camera.fov = 50;
    cameraBase.set(0, 15.4, 17);
  }
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35));
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

canvas.addEventListener('pointerdown', (event) => {
  if (state.mode !== 'playing') return;
  audio.ensure();
  input.dragging = true;
  input.pointerId = event.pointerId;
  input.startClientX = event.clientX;
  input.startSquadX = state.targetX;
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', (event) => {
  if (!input.dragging || event.pointerId !== input.pointerId) return;
  const worldPerPixel = 10.5 / Math.min(innerWidth, 760);
  state.targetX = input.startSquadX + (event.clientX - input.startClientX) * worldPerPixel;
});
const endPointer = (event) => {
  if (event.pointerId === input.pointerId) {
    input.dragging = false;
    input.pointerId = null;
  }
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);

addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  input.keys.add(event.code);
  if (event.code === 'KeyP' || event.code === 'Escape') togglePause();
  if ((event.code === 'Space' || event.code === 'Enter') && state.mode !== 'playing' && state.mode !== 'paused') {
    startGame();
  }
});
addEventListener('keyup', (event) => input.keys.delete(event.code));
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state.mode === 'playing') togglePause();
});

ui.start.addEventListener('click', startGame);
ui.pause.addEventListener('click', () => { audio.ensure(); togglePause(); });
ui.sound.addEventListener('click', () => {
  audio.ensure();
  audio.muted = !audio.muted;
  localStorage.setItem('bridge-squad-muted', audio.muted ? '1' : '0');
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.72;
  ui.sound.textContent = audio.muted ? 'שקט' : 'צליל';
  ui.sound.setAttribute('aria-label', audio.muted ? 'הפעלת צליל' : 'כיבוי צליל');
});

ui.best.textContent = state.best ? `שיא אישי: ${state.best.toLocaleString('he-IL')}` : '';
updateHud();
renderDynamic();

const timer = new THREE.Timer();
timer.connect(document);
renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(Math.max(timer.getDelta(), 0), 0.05);
  for (let i = 0; i < SIM_SPEED; i++) simulate(dt);
  renderer.render(scene, camera);
});

if (AUTOTEST || params.has('debug')) {
  window.__bridgeSquad = {
    renderer,
    scene,
    start: startGame,
    snapshot: () => ({
      mode: state.mode,
      distance: Math.round(state.distance),
      soldiers: Math.ceil(state.soldiers),
      attack: state.attack,
      rate: Number(state.rate.toFixed(2)),
      score: Math.floor(state.score),
      kills: state.kills,
      barrelsBroken: state.barrelsBroken,
      barrels: barrels.length,
      enemies: enemies.length,
      bossHp: state.boss ? Math.ceil(state.boss.hp) : null,
      squadX: Number(state.squadX.toFixed(2)),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    }),
  };
}
if (AUTOTEST) startGame();
