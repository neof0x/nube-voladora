// ====== Inicialización básica ======
const container = document.getElementById('container');
const metersEl = document.getElementById('meters');
const speedEl = document.getElementById('speed');
const gameOverEl = document.getElementById('gameOver');
const finalMetersEl = document.getElementById('finalMeters');
const restartBtn = document.getElementById('restartBtn');

let width = container.clientWidth;
let height = container.clientHeight;

// Escena, cámara, renderer
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ad3ff);
scene.fog = new THREE.Fog(0x9ad3ff, 20, 400);

const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 1000);
camera.position.set(0, 4, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(width, height);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
container.appendChild(renderer.domElement);

// Luz
const amb = new THREE.AmbientLight(0xffffff, 0.9);
scene.add(amb);
const dir = new THREE.DirectionalLight(0xffffff, 0.6);
dir.position.set(5, 10, 5);
scene.add(dir);

// ====== Jugador ======
const player = new THREE.Group();
const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
const puffPositions = [
  { x: -0.6, y: 0.2, z: 0 },
  { x: 0, y: 0.35, z: 0 },
  { x: 0.6, y: 0.2, z: 0 },
  { x: -0.2, y: -0.06, z: 0.45 },
  { x: 0.3, y: -0.06, z: -0.45 },
];
puffPositions.forEach(p => {
  const g = new THREE.SphereGeometry(0.6, 12, 12);
  const m = new THREE.Mesh(g, cloudMat);
  m.position.set(p.x, p.y, p.z);
  player.add(m);
});
player.position.set(0, 2, 0);
scene.add(player);

// ====== Sistema de partículas ======
const particleCount = 120;
const particleGeometry = new THREE.BufferGeometry();
const positions = new Float32Array(particleCount * 3);
for (let i = 0; i < particleCount; i++) {
  positions[i * 3] = Math.random() * 2 - 1;
  positions[i * 3 + 1] = Math.random() * 1.5 - 0.5;
  positions[i * 3 + 2] = Math.random() * 3 - 2;
}
particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

const particleMaterial = new THREE.PointsMaterial({
  color: 0xffffff,
  size: 0.08,
  transparent: true,
  opacity: 0.7
});

const particles = new THREE.Points(particleGeometry, particleMaterial);
player.add(particles);

// ====== Variables ======
let playerVelY = 0;
const gravity = -18;
let onGround = false;
let running = true;
let meters = 0;
let baseSpeed = 28;
let speed = 1.0;
let speedTarget = 1.0;
let spawnZ = -80;

// ====== Input ======
const keys = {};
window.addEventListener('keydown', e => (keys[e.code] = true));
window.addEventListener('keyup', e => (keys[e.code] = false));

// ====== World base ======
const worldGroup = new THREE.Group();
scene.add(worldGroup);

function createPlatform(widthP, depthP, y = 0) {
  const mat = new THREE.MeshLambertMaterial({ color: 0xe2c98b });
  const top = new THREE.Mesh(new THREE.BoxGeometry(widthP, 0.2, depthP), mat);
  top.position.y = y;
  const edge = new THREE.Mesh(new THREE.BoxGeometry(widthP, 1.6, depthP),
    new THREE.MeshLambertMaterial({ color: 0xcaa55a }));
  edge.position.y = y - 0.9;
  const g = new THREE.Group();
  g.add(top);
  g.add(edge);
  return g;
}

function rand(min, max) { return Math.random() * (max - min) + min; }

function spawnPlatform() {
  const w = rand(8, 16);
  const d = rand(18, 36);
  const y = rand(-1.5, 2.5);
  const plat = createPlatform(w, d);
  plat.position.set(rand(-8, 8), y - 1, spawnZ);
  worldGroup.add(plat);
  spawnZ -= rand(30, 50);
}

function initWorld() {
  worldGroup.clear();
  spawnZ = -80;
  for (let i = 0; i < 10; i++) spawnPlatform();
}

// ====== Game Loop ======
let lastTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  // Aceleración progresiva con W
  if (keys['KeyW']) speedTarget = Math.min(speedTarget + dt * 0.7, 3.5);
  else speedTarget = Math.max(speedTarget - dt * 0.5, 1.0);
  speed += (speedTarget - speed) * 0.15; // suaviza transición

  const difficultyFactor = 1 + Math.min(meters / 800, 1.4);
  const moveSpeed = (baseSpeed * speed / 10) * difficultyFactor * dt;
  worldGroup.children.forEach(c => (c.position.z += moveSpeed));

  // Player movimiento lateral
  let moveX = 0;
  if (keys['KeyA'] || keys['ArrowLeft']) moveX = -1;
  if (keys['KeyD'] || keys['ArrowRight']) moveX = 1;
  player.position.x += moveX * 8 * dt;
  player.position.x = Math.max(-12, Math.min(12, player.position.x));

  // Salto
  const wantJump = keys['Space'] || keys['ArrowUp'];
  if (wantJump && onGround) { playerVelY = 9.2; onGround = false; }
  playerVelY += gravity * dt;
  player.position.y += playerVelY * dt;
  if (player.position.y <= 1.4) { player.position.y = 1.4; playerVelY = 0; onGround = true; }

  // Cámara
  const camTarget = new THREE.Vector3(player.position.x, player.position.y + 2.4, player.position.z + 10);
  camera.position.lerp(camTarget, 0.1);
  camera.lookAt(player.position.x, player.position.y + 1, player.position.z - 8);

  // Actualizar partículas
  const p = particleGeometry.attributes.position;
  for (let i = 0; i < particleCount; i++) {
    let z = p.getZ(i) + dt * (8 + speed * 5);
    if (z > 2) z = -2;
    p.setZ(i, z);
  }
  p.needsUpdate = true;

  // Meters & Speed HUD
  const metersPerUnit = 0.6;
  meters += moveSpeed / dt * dt * metersPerUnit;
  metersEl.textContent = Math.floor(meters);
  speedEl.textContent = (Math.round(baseSpeed * speed / 10 * difficultyFactor * 10) / 10).toFixed(1);

  renderer.render(scene, camera);
}

// ====== Inicio ======
function startGame() {
  running = true;
  meters = 0;
  speed = 1.0;
  speedTarget = 1.0;
  player.position.set(0, 2, 0);
  playerVelY = 0;
  onGround = false;
  initWorld();
  lastTime = performance.now();
  animate(performance.now());
}
startGame();

// Resize
window.addEventListener('resize', () => {
  width = container.clientWidth;
  height = container.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
});
