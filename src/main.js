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
scene.background = new THREE.Color(0x8fd3ff);
scene.fog = new THREE.Fog(0x8fd3ff, 55, 125);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 220);
const cameraBase = new THREE.Vector3(0, 13.5, 18);
camera.position.copy(cameraBase);
camera.lookAt(0, 0, -10);

scene.add(new THREE.HemisphereLight(0xd8f3ff, 0x5f7a4d, 1.15));
const sun = new THREE.DirectionalLight(0xffffff, 2.8);
sun.position.set(9, 18, 7);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -16;
sun.shadow.camera.right = 16;
sun.shadow.camera.top = 24;
sun.shadow.camera.bottom = -24;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 55;
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
sun.target.position.set(0, 0, -12);

const materials = {
  blue: new THREE.MeshStandardMaterial({ color: 0x1479e8, roughness: 0.55 }),
  blueDark: new THREE.MeshStandardMaterial({ color: 0x0b4fa3, roughness: 0.6 }),
  red: new THREE.MeshStandardMaterial({ color: 0xe9283e, roughness: 0.58 }),
  redDark: new THREE.MeshStandardMaterial({ color: 0x8f1024, roughness: 0.65 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xffc79a, roughness: 0.7 }),
  gun: new THREE.MeshStandardMaterial({ color: 0x26313d, roughness: 0.45, metalness: 0.25 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x9a6335, roughness: 0.85 }),
  woodDark: new THREE.MeshStandardMaterial({ color: 0x68401f, roughness: 0.9 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.38, metalness: 0.18 }),
  barrelBlue: new THREE.MeshStandardMaterial({ color: 0x1683ff, roughness: 0.48 }),
  barrelGold: new THREE.MeshStandardMaterial({ color: 0xffa703, roughness: 0.42 }),
  white: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 }),
  green: new THREE.MeshStandardMaterial({ color: 0x2e9e57, roughness: 0.85 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x79512e, roughness: 0.95 }),
  rock: new THREE.MeshStandardMaterial({ color: 0x7d8b96, roughness: 0.95, flatShading: true }),
  water: new THREE.MeshStandardMaterial({ color: 0x1598c9, roughness: 0.28, metalness: 0.05 }),
  bullet: new THREE.MeshBasicMaterial({ color: 0xfff36b }),
};

function makeDeckTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#b9824e';
  g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 8; y++) {
    g.fillStyle = y % 2 ? '#aa7440' : '#c18a52';
    g.fillRect(0, y * 64, 512, 62);
    g.fillStyle = 'rgba(80,45,18,.55)';
    g.fillRect(0, y * 64 + 61, 512, 3);
    for (let x = 0; x < 5; x++) {
      g.fillStyle = 'rgba(90,52,20,.18)';
      g.fillRect(x * 128 + ((y * 37) % 70), y * 64 + 12, 72, 3);
    }
  }
  g.fillStyle = 'rgba(255,255,255,.72)';
  g.fillRect(248, 0, 16, 512);
  const texture = new THREE.CanvasTexture(c);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 18);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const deckTexture = makeDeckTexture();
const deck = new THREE.Mesh(
  new THREE.PlaneGeometry(10.6, 190),
  new THREE.MeshStandardMaterial({ map: deckTexture, roughness: 0.88 }),
);
deck.rotation.x = -Math.PI / 2;
deck.position.set(0, 0, -62);
deck.receiveShadow = true;
scene.add(deck);

const water = new THREE.Mesh(new THREE.PlaneGeometry(260, 220), materials.water);
water.rotation.x = -Math.PI / 2;
water.position.set(0, -2.4, -70);
scene.add(water);

for (const side of [-1, 1]) {
  const bank = new THREE.Mesh(new THREE.PlaneGeometry(30, 210), new THREE.MeshStandardMaterial({ color: 0x58b368, roughness: 0.95 }));
  bank.rotation.x = -Math.PI / 2;
  bank.position.set(side * 21.5, -0.92, -68);
  bank.receiveShadow = true;
  scene.add(bank);
}

for (const side of [-1, 1]) {
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 190), materials.woodDark);
  rail.position.set(side * 5.15, 1.05, -62);
  rail.castShadow = true;
  scene.add(rail);
  const lowerRail = rail.clone();
  lowerRail.position.y = 0.55;
  scene.add(lowerRail);
}

const postMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 1.25, 0.24), materials.wood, 64);
postMesh.castShadow = true;
scene.add(postMesh);

const scenery = [];
function addScenery() {
  const treeTop = new THREE.ConeGeometry(1.25, 3.2, 7);
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.3, 1.2, 6);
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  for (let i = 0; i < 24; i++) {
    const group = new THREE.Group();
    const side = i % 2 ? 1 : -1;
    if (i % 4 === 3) {
      const rock = new THREE.Mesh(rockGeo, materials.rock);
      rock.scale.setScalar(0.8 + Math.random() * 1.5);
      rock.position.y = -0.4;
      
      group.add(rock);
    } else {
      const trunk = new THREE.Mesh(trunkGeo, materials.trunk);
      trunk.position.y = 0.2;
      const top = new THREE.Mesh(treeTop, materials.green);
      top.position.y = 2.25;
      
      group.add(trunk, top);
      group.scale.setScalar(0.85 + Math.random() * 0.9);
    }
    group.position.set(side * (8 + Math.random() * 13), -0.7, 18 - i * 5.4 - Math.random() * 3);
    scene.add(group);
    scenery.push(group);
  }
  for (let i = 0; i < 7; i++) {
    const mountain = new THREE.Mesh(new THREE.ConeGeometry(13 + Math.random() * 9, 18 + Math.random() * 12, 6), materials.rock);
    mountain.position.set((i % 2 ? 1 : -1) * (44 + Math.random() * 24), 2, -45 - i * 18);
    scene.add(mountain);
    scenery.push(mountain);
  }
  for (let i = 0; i < 8; i++) {
    const cloud = new THREE.Group();
    for (let j = 0; j < 3; j++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(1.4 + Math.random(), 10, 7), materials.white);
      puff.position.set(j * 1.7 - 2.4, Math.random() * 0.5, Math.random());
      puff.scale.y = 0.55;
      cloud.add(puff);
    }
    cloud.position.set(-30 + Math.random() * 60, 20 + Math.random() * 8, -45 - i * 13);
    scene.add(cloud);
    scenery.push(cloud);
  }
}
addScenery();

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
    g.fillStyle = nextBackground;
    g.beginPath();
    g.roundRect(18, 28, 348, 118, 34);
    g.fill();
    g.lineWidth = 7;
    g.strokeStyle = 'rgba(255,255,255,.9)';
    g.stroke();
    g.fillStyle = nextColor;
    g.font = '900 62px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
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
  const cols = Math.min(13, Math.max(3, Math.ceil(Math.sqrt(visible * 1.55))));
  const rows = Math.ceil(visible / cols);
  const positions = [];
  for (let i = 0; i < visible; i++) {
    const row = Math.floor(i / cols);
    const inRow = Math.min(cols, visible - row * cols);
    const col = i % cols;
    positions.push({
      x: (col - (inRow - 1) / 2) * 0.58,
      z: 5.4 + row * 0.58 - Math.min(2.2, rows * 0.16),
      row,
      col,
    });
  }
  return { positions, halfWidth: Math.max(0.6, ((cols - 1) * 0.58) / 2 + 0.35) };
}

function createUnitMeshes(bodyMaterial, count) {
  const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.28, 0.55, 4, 9), bodyMaterial, count);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.24, 12, 9), materials.skin, count);
  const gun = new THREE.InstancedMesh(new THREE.BoxGeometry(0.13, 0.13, 0.78), materials.gun, count);
  body.castShadow = head.castShadow = true;
  body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  head.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  gun.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(body, head, gun);
  return { body, head, gun };
}

const playerMeshes = createUnitMeshes(materials.blue, MAX_VISUAL_UNITS);
const enemyMeshes = createUnitMeshes(materials.red, MAX_VISUAL_UNITS);
const bulletMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), materials.bullet, 260);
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

function makeBarrel({ x, kind, label, hp, reward }) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.78, 0.86, 1.55, 18),
    kind === 'soldiers' ? materials.barrelBlue : materials.barrelGold,
  );
  body.position.y = 0.8;
  body.castShadow = true;
  group.add(body);
  for (const y of [0.28, 0.82, 1.36]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.07, 8, 24), materials.white);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    group.add(ring);
  }
  const spiral = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.09, 8, 28), materials.white);
  spiral.position.set(0, 0.86, -0.82);
  group.add(spiral);
  const labelObj = makeLabel(label, '#ffffff', kind === 'soldiers' ? 'rgba(0,86,190,.78)' : 'rgba(154,82,0,.82)');
  labelObj.sprite.position.y = 2.55;
  group.add(labelObj.sprite);
  const hpLabel = makeLabel(String(Math.ceil(hp)), '#ffffff', 'rgba(20,30,45,.68)');
  hpLabel.sprite.scale.set(1.55, 0.78, 1);
  hpLabel.sprite.position.y = 1.72;
  group.add(hpLabel.sprite);
  group.position.set(x, 0, -64);
  scene.add(group);
  const barrel = { group, x, z: -64, kind, label, hp, maxHp: hp, reward, labelObj, hpLabel, flash: 0, body };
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
  const cols = Math.min(9, Math.max(5, Math.ceil(Math.sqrt(count * 1.4))));
  const centerX = (Math.random() - 0.5) * 1.4;
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    enemies.push({
      x: centerX + (col - (cols - 1) / 2) * 0.62 + (Math.random() - 0.5) * 0.12,
      z: -64 - row * 0.68,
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
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.65, 20, 15), materials.redDark);
  body.scale.set(1, 1.18, 0.9);
  body.position.y = 2.05;
  body.castShadow = true;
  const belly = new THREE.Mesh(new THREE.SphereGeometry(1.08, 18, 13), new THREE.MeshStandardMaterial({ color: 0xffb4a2, roughness: 0.75 }));
  belly.scale.set(0.82, 1, 0.55);
  belly.position.set(0, 1.8, 1.18);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.92, 18, 14), materials.red);
  head.position.y = 4.15;
  head.castShadow = true;
  group.add(body, belly, head);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.15, 8), materials.white);
    horn.position.set(side * 0.72, 4.95, 0);
    horn.rotation.z = side * -0.55;
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.5, 5, 9), materials.redDark);
    arm.position.set(side * 1.85, 2.35, 0.2);
    arm.rotation.z = side * 0.55;
    arm.castShadow = true;
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 9, 7), materials.white);
    eye.position.set(side * 0.34, 4.32, 0.84);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), materials.gun);
    pupil.position.set(side * 0.34, 4.32, 0.97);
    group.add(horn, arm, eye, pupil);
  }
  const club = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.48, 2.6, 9), materials.woodDark);
  club.position.set(2.65, 2.5, 0.45);
  club.rotation.z = -0.75;
  club.castShadow = true;
  group.add(club);
  group.position.set(0, 0, -66);
  scene.add(group);
  const hp = [380, 820, 1450][index] || 1700;
  state.boss = {
    group, x: 0, z: -66, hp, maxHp: hp, index, flash: 0, attackTimer: 0,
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
  floater(hitPosition, `-${Math.round(damage)}`, '#fff36b', 17);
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
  floater(hitPosition, `-${Math.round(damage)}`, '#ffe45e', 19);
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
  const shooters = positions.filter((p) => p.row === 0).slice(0, 14);
  for (const shooter of shooters) {
    if (bullets.length >= 250) break;
    bullets.push({
      x: state.squadX + shooter.x,
      y: 1.05,
      z: shooter.z - 0.65,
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
    squadVelocity: 0, fireTimer: 0.15, nextBarrels: 18, nextWave: 82,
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
    state.nextBarrels += 54;
  }
  if (!state.boss && state.distance >= state.nextWave) {
    spawnWave();
    state.nextWave += 82;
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
    const desiredZ = -13.5;
    if (boss.z < desiredZ) boss.z += Math.min(5.4, (desiredZ - boss.z) * 0.55 + 1.2) * dt;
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
    let consumed = bullet.z < -72;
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

function renderUnits(meshes, units, isPlayer) {
  const visible = Math.min(units.length, MAX_VISUAL_UNITS);
  meshes.body.count = meshes.head.count = meshes.gun.count = visible;
  for (let i = 0; i < visible; i++) {
    const unit = units[i];
    const bob = Math.abs(Math.sin(state.time * 11 + (unit.phase || i * 0.73))) * 0.13;
    const flashScale = unit.flash > 0 ? 1.16 : 1;
    dummy.position.set(unit.x, 0.68 + bob, unit.z);
    dummy.rotation.set(0.08, isPlayer ? Math.PI : 0, isPlayer ? -state.squadVelocity * 0.035 : 0);
    dummy.scale.setScalar(flashScale * 1.16);
    dummy.updateMatrix();
    meshes.body.setMatrixAt(i, dummy.matrix);

    dummy.position.y = 1.42 + bob;
    dummy.updateMatrix();
    meshes.head.setMatrixAt(i, dummy.matrix);

    dummy.position.set(unit.x + (isPlayer ? 0.28 : -0.28), 0.98 + bob, unit.z + (isPlayer ? -0.42 : 0.42));
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    meshes.gun.setMatrixAt(i, dummy.matrix);
  }
  meshes.body.instanceMatrix.needsUpdate = true;
  meshes.head.instanceMatrix.needsUpdate = true;
  meshes.gun.instanceMatrix.needsUpdate = true;
}

function renderDynamic() {
  const formation = formationPositions(Math.max(1, state.soldiers));
  const playerUnits = formation.positions.map((p, i) => ({
    x: state.squadX + p.x,
    z: p.z,
    phase: i * 0.73,
    flash: state.hurtFlash,
  }));
  renderUnits(playerMeshes, state.soldiers > 0 ? playerUnits : [], true);
  renderUnits(enemyMeshes, enemies, false);

  bulletMesh.count = Math.min(bullets.length, 260);
  bullets.slice(0, 260).forEach((bullet, i) => {
    dummy.position.set(bullet.x, bullet.y, bullet.z);
    dummy.rotation.set(Math.PI / 2, 0, 0);
    dummy.scale.set(1, 1, 2.6);
    dummy.updateMatrix();
    bulletMesh.setMatrixAt(i, dummy.matrix);
  });
  bulletMesh.instanceMatrix.needsUpdate = true;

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
    for (let i = 0; i < 32; i++) {
      const z = 16 - ((i * 4.2 + state.distance) % 134);
      dummy.position.set(side * 5.15, 0.62, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      postMesh.setMatrixAt(postIndex++, dummy.matrix);
    }
  }
  postMesh.instanceMatrix.needsUpdate = true;

  tempVector.set(state.squadX, 3.15, 4.2).project(camera);
  ui.squadCount.style.left = `${(tempVector.x * 0.5 + 0.5) * innerWidth}px`;
  ui.squadCount.style.top = `${(-tempVector.y * 0.5 + 0.5) * innerHeight}px`;
  ui.squadCount.style.color = state.hurtFlash > 0 ? '#d90429' : '#0757c9';
}

function updateScenery(dt, worldSpeed) {
  deckTexture.offset.y = (state.distance / 10.55) % 1;
  for (const item of scenery) {
    const isCloud = item.position.y > 12;
    item.position.z += worldSpeed * dt * (isCloud ? 0.22 : 0.92);
    if (item.position.z > 28) {
      item.position.z = isCloud ? -135 : -155 - Math.random() * 25;
      if (!isCloud && Math.abs(item.position.x) < 25) {
        item.position.x = (item.position.x < 0 ? -1 : 1) * (8 + Math.random() * 13);
      }
    }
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
  camera.lookAt(state.squadX * 0.45, 0, -10);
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
    camera.fov = 64;
    cameraBase.set(0, 14.6, 19.8);
  } else if (aspect < 1.05) {
    camera.fov = 60;
    cameraBase.set(0, 13.4, 18.2);
  } else {
    camera.fov = 55;
    cameraBase.set(0, 12.4, 17.5);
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
