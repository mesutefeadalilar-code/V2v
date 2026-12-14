import * as THREE from 'three';
import { createWorld, createVehicle } from './world.js';
import './styles.css';

const container = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#a5c1c4');
scene.fog = new THREE.Fog('#a5c1c4', 100, 300);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 400);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight('#d9eff0', '#59634e', 2.0));
const sun = new THREE.DirectionalLight('#fff0d4', 3.1);
sun.position.set(-65, 110, 75);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -100;
sun.shadow.camera.right = 100;
sun.shadow.camera.top = 100;
sun.shadow.camera.bottom = -100;
scene.add(sun);

const world = createWorld(scene);
const player = new THREE.Group();
const skin = new THREE.MeshStandardMaterial({ color: '#bf8a68', roughness: 0.9 });
const clothes = new THREE.MeshStandardMaterial({ color: '#d5ddd7', roughness: 0.85 });
const pants = new THREE.MeshStandardMaterial({ color: '#344550', roughness: 0.95 });
const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.65, 4, 8), clothes);
torso.position.y = 1.02;
torso.castShadow = true;
player.add(torso);
const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), skin);
head.position.y = 1.68;
head.castShadow = true;
player.add(head);
for (const x of [-0.17, 0.17]) {
  const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.56, 3, 6), pants);
  leg.position.set(x, 0.4, 0);
  leg.castShadow = true;
  player.add(leg);
}
scene.add(player);

const saveKey = 'vice-city-save-v1';
const saved = (() => {
  try { return JSON.parse(localStorage.getItem(saveKey) || '{}'); } catch { return {}; }
})();
const state = {
  position: new THREE.Vector3(saved.position?.x ?? 0, 0, saved.position?.z ?? 0),
  velocity: new THREE.Vector3(),
  yaw: 0,
  money: Number.isFinite(saved.money) ? saved.money : 1250,
  missionComplete: Boolean(saved.missionComplete),
  inVehicle: false,
  carSpeed: 0,
  time: Number.isFinite(saved.time) ? saved.time : 8,
  stamina: 100,
  jumpVelocity: 0,
  grounded: true,
  elapsed: 0,
  cameraYaw: 0,
  cameraPitch: 0.2
};
player.position.copy(state.position);
const vehicle = createVehicle(scene, world.vehicleFactory, new THREE.Vector3(0, 0, 2.5), '#d5a25f');
vehicle.rotation.y = Math.PI / 2;

const keyState = new Set();
const mobileInput = { x: 0, y: 0, sprint: false, accelerate: false, brake: false };
let modalOpen = false;
let toastTimer;
let lastPointer = null;
let missionTarget = new THREE.Vector3(-84, 0, -56);
const weatherOptions = [
  { name: 'CLEAR', fog: '#a5c1c4', sky: '#a5c1c4', rain: false },
  { name: 'CLOUDY', fog: '#899ca3', sky: '#899ca3', rain: false },
  { name: 'RAIN', fog: '#687a84', sky: '#687a84', rain: true }
];
let weatherIndex = 0;
const rainGroup = new THREE.Group();
scene.add(rainGroup);
const rainGeometry = new THREE.BufferGeometry();
const rainPositions = new Float32Array(180 * 3);
for (let i = 0; i < 180; i++) {
  rainPositions[i * 3] = (Math.random() - 0.5) * 80;
  rainPositions[i * 3 + 1] = Math.random() * 28;
  rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 80;
}
rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
rainGroup.add(new THREE.Points(rainGeometry, new THREE.PointsMaterial({ color: '#b7d4e0', size: 0.11, transparent: true, opacity: 0.55 })));
rainGroup.visible = false;

const $ = (selector) => document.querySelector(selector);
const ui = {
  money: $('#money'), clock: $('#clock'), weather: $('#weather'), title: $('#mission-title'),
  mission: $('#mission-text'), objectiveDistance: $('#objective-distance'), district: $('#district'),
  state: $('#state-label'), stamina: $('#stamina-bar'), speedPanel: $('#speed-panel'), speed: $('#speed'),
  modal: $('#modal'), modalTitle: $('#modal-title'), modalBody: $('#modal-body'),
  modalBuy: $('#modal-buy')
};
const districts = [
  { name: 'SOUTH BEACH', x: 35, z: -25 },
  { name: 'DOWNTOWN', x: 58, z: 48 },
  { name: 'LITTLE HAVANA', x: -72, z: 45 },
  { name: 'PORT MERIDIAN', x: -60, z: -48 },
  { name: 'MARINA DISTRICT', x: 0, z: -82 }
];

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function saveGame(notify = true) {
  const data = {
    position: { x: state.position.x, z: state.position.z },
    money: state.money,
    missionComplete: state.missionComplete,
    time: state.time
  };
  localStorage.setItem(saveKey, JSON.stringify(data));
  if (notify) showToast('GAME SAVED');
}

function updateUI() {
  ui.money.textContent = `$${Math.floor(state.money).toLocaleString()}`;
  const hours = Math.floor(state.time);
  const minutes = Math.floor((state.time % 1) * 60);
  ui.clock.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  ui.weather.textContent = weatherOptions[weatherIndex].name;
  ui.state.textContent = state.inVehicle ? 'IN VEHICLE' : 'ON FOOT';
  ui.stamina.style.width = `${state.stamina}%`;
  const targetDistance = state.position.distanceTo(missionTarget);
  ui.objectiveDistance.textContent = `${Math.round(targetDistance)} M`;
  const district = districts.reduce((best, item) => {
    const distance = Math.hypot(state.position.x - item.x, state.position.z - item.z);
    return distance < best.distance ? { ...item, distance } : best;
  }, { name: 'VICE CITY', distance: Infinity });
  ui.district.textContent = district.name;
  ui.title.textContent = state.missionComplete ? 'A Favor Returned' : 'A Favor for Sol';
  ui.mission.textContent = state.missionComplete
    ? 'Sol came through. The city is yours to explore.'
    : 'Meet Sol by the marina. A quick delivery, easy money.';
  ui.speedPanel.classList.toggle('hidden', !state.inVehicle);
  ui.speed.textContent = String(Math.round(Math.abs(state.carSpeed) * 3.6)).padStart(3, '0');
}

function readInput() {
  const forward = Number(keyState.has('KeyW') || keyState.has('ArrowUp') || mobileInput.y < -0.1 || mobileInput.accelerate) -
    Number(keyState.has('KeyS') || keyState.has('ArrowDown') || mobileInput.y > 0.1 || mobileInput.brake);
  const right = Number(keyState.has('KeyD') || keyState.has('ArrowRight') || mobileInput.x > 0.1) -
    Number(keyState.has('KeyA') || keyState.has('ArrowLeft') || mobileInput.x < -0.1);
  return { forward, right };
}

function tryInteract() {
  if (state.inVehicle) {
    state.inVehicle = false;
    state.position.set(vehicle.position.x + Math.sin(vehicle.rotation.y) * 2.3, 0, vehicle.position.z + Math.cos(vehicle.rotation.y) * 2.3);
    state.yaw = vehicle.rotation.y;
    player.visible = true;
    showToast('EXITED VEHICLE');
    return;
  }
  if (state.position.distanceTo(vehicle.position) < 3.6) {
    state.inVehicle = true;
    state.carSpeed = 0;
    player.visible = false;
    showToast('VEHICLE ENTERED · E TO EXIT');
    return;
  }
  if (!state.missionComplete && state.position.distanceTo(missionTarget) < 5) {
    state.missionComplete = true;
    state.money += 650;
    missionTarget.set(0, 0, 0);
    world.props.missionMarker.visible = false;
    showToast('JOB COMPLETE · +$650');
    saveGame(false);
    return;
  }
  if (state.position.distanceTo(world.props.shopMarker.position) < 5) {
    modalOpen = true;
    ui.modal.classList.remove('hidden');
    ui.modalTitle.textContent = 'Corner Store';
    ui.modalBody.textContent = 'A cold drink and a little breather. Restore your stamina for $12.';
    ui.modalBuy.textContent = 'BUY DRINK · $12';
    return;
  }
  showToast('NOTHING TO INTERACT WITH');
}

function buySnack() {
  if (state.money < 12) {
    showToast('NOT ENOUGH CASH');
  } else {
    state.money -= 12;
    state.stamina = Math.min(100, state.stamina + 30);
    showToast('DRINK PURCHASED · -$12');
  }
  closeModal();
}

function closeModal() {
  modalOpen = false;
  ui.modal.classList.add('hidden');
}

function updatePlayer(delta) {
  const { forward, right } = readInput();
  const sprint = (keyState.has('ShiftLeft') || keyState.has('ShiftRight') || mobileInput.sprint) && state.stamina > 0;
  if (state.inVehicle) {
    if (forward) state.carSpeed += forward * (forward > 0 ? 13 : 17) * delta;
    else state.carSpeed *= Math.max(0, 1 - delta * 0.65);
    state.carSpeed = THREE.MathUtils.clamp(state.carSpeed, -8, 28);
    const steer = right * Math.min(1, Math.abs(state.carSpeed) / 5);
    vehicle.rotation.y -= steer * delta * (state.carSpeed >= 0 ? 1 : -1) * 1.65;
    const next = vehicle.position.clone().add(new THREE.Vector3(Math.sin(vehicle.rotation.y), 0, Math.cos(vehicle.rotation.y)).multiplyScalar(state.carSpeed * delta));
    if (!world.isBlocked(next.x, next.z, 1.3)) {
      vehicle.position.x = THREE.MathUtils.clamp(next.x, -122, 122);
      vehicle.position.z = THREE.MathUtils.clamp(next.z, -98, 96);
    } else {
      state.carSpeed *= -0.2;
    }
    state.position.copy(vehicle.position);
    return;
  }

  const cameraForward = new THREE.Vector3(-Math.sin(state.cameraYaw), 0, -Math.cos(state.cameraYaw));
  const cameraRight = new THREE.Vector3(Math.cos(state.cameraYaw), 0, -Math.sin(state.cameraYaw));
  const direction = cameraForward.multiplyScalar(forward).add(cameraRight.multiplyScalar(right));
  if (direction.lengthSq() > 1) direction.normalize();
  const moving = direction.lengthSq() > 0.01;
  if (moving) {
    const speed = sprint ? 7.2 : 4.1;
    const targetX = direction.x * speed;
    const targetZ = direction.z * speed;
    state.velocity.x = THREE.MathUtils.damp(state.velocity.x, targetX, 9, delta);
    state.velocity.z = THREE.MathUtils.damp(state.velocity.z, targetZ, 9, delta);
    state.yaw = Math.atan2(direction.x, direction.z);
  } else {
    state.velocity.x = THREE.MathUtils.damp(state.velocity.x, 0, 10, delta);
    state.velocity.z = THREE.MathUtils.damp(state.velocity.z, 0, 10, delta);
  }
  const nextX = state.position.x + state.velocity.x * delta;
  const nextZ = state.position.z + state.velocity.z * delta;
  if (!world.isBlocked(nextX, state.position.z, 0.45)) state.position.x = THREE.MathUtils.clamp(nextX, -122, 122);
  else state.velocity.x = 0;
  if (!world.isBlocked(state.position.x, nextZ, 0.45)) state.position.z = THREE.MathUtils.clamp(nextZ, -98, 96);
  else state.velocity.z = 0;
  state.position.y += state.jumpVelocity * delta;
  state.jumpVelocity -= 18 * delta;
  if (state.position.y <= 0) {
    state.position.y = 0;
    state.jumpVelocity = 0;
    state.grounded = true;
  }
  if (sprint && moving) state.stamina = Math.max(0, state.stamina - 18 * delta);
  else state.stamina = Math.min(100, state.stamina + 9 * delta);
  player.position.copy(state.position);
  player.rotation.y = THREE.MathUtils.damp(player.rotation.y, state.yaw, 12, delta);
  const walkCycle = moving ? Math.sin(state.elapsed * (sprint ? 12 : 8)) * 0.055 : 0;
  player.children[0].rotation.x = walkCycle;
  player.children[2].rotation.x = walkCycle * 2;
  player.children[3].rotation.x = -walkCycle * 2;
}

function updateCamera(delta) {
  const target = state.inVehicle ? vehicle.position : player.position;
  const distance = state.inVehicle ? 8.5 : 6.7;
  const desired = new THREE.Vector3(
    target.x + Math.sin(state.cameraYaw) * distance,
    target.y + (state.inVehicle ? 3.6 : 3.2) + state.cameraPitch * 3,
    target.z + Math.cos(state.cameraYaw) * distance
  );
  camera.position.lerp(desired, 1 - Math.exp(-5 * delta));
  camera.lookAt(target.x, target.y + (state.inVehicle ? 1.2 : 1.15), target.z);
}

function updateLighting(delta) {
  state.time = (state.time + delta * 0.035) % 24;
  const night = state.time < 6 || state.time > 19;
  const t = Math.max(0, Math.min(1, (state.time - 5) / 14));
  const daylight = Math.sin(t * Math.PI);
  sun.intensity = 0.2 + daylight * 3.1;
  sun.position.set(-65 + Math.cos(state.time / 24 * Math.PI * 2) * 30, 25 + daylight * 100, 75);
  const skyColor = new THREE.Color(night ? '#182633' : weatherOptions[weatherIndex].sky);
  scene.background.lerp(skyColor, Math.min(1, delta * 0.5));
  scene.fog.color.copy(scene.background);
  scene.fog.near = weatherIndex === 2 ? 45 : 100;
  scene.fog.far = weatherIndex === 2 ? 155 : 300;
  sun.color.set(night ? '#9eb6df' : '#fff0d4');
}

function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.05);
  state.elapsed += delta;
  updateLighting(delta);
  updatePlayer(delta);
  updateCamera(delta);
  const night = state.time < 6 || state.time > 19;
  world.update(delta, state.elapsed, night);
  if (weatherOptions[weatherIndex].rain) {
    rainGroup.visible = true;
    rainGroup.position.copy(camera.position);
    const positions = rainGeometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      let y = positions.getY(i) - 18 * delta;
      if (y < 0) y = 28;
      positions.setY(i, y);
    }
    positions.needsUpdate = true;
  } else rainGroup.visible = false;
  updateUI();
  renderer.render(scene, camera);
}
const clock = new THREE.Clock();

window.addEventListener('keydown', (event) => {
  keyState.add(event.code);
  if (event.code === 'Space') {
    event.preventDefault();
    if (!state.inVehicle && state.grounded && !modalOpen) {
      state.jumpVelocity = 7.5;
      state.grounded = false;
    }
  }
  if (event.code === 'KeyE' && !modalOpen) tryInteract();
  if (event.code === 'Escape') closeModal();
});
window.addEventListener('keyup', (event) => keyState.delete(event.code));
window.addEventListener('blur', () => keyState.clear());
renderer.domElement.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse') lastPointer = { x: event.clientX, y: event.clientY };
});
window.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'mouse' && lastPointer && (event.buttons & 1)) {
    state.cameraYaw -= (event.clientX - lastPointer.x) * 0.006;
    state.cameraPitch = THREE.MathUtils.clamp(state.cameraPitch - (event.clientY - lastPointer.y) * 0.003, -0.35, 0.8);
    lastPointer = { x: event.clientX, y: event.clientY };
  }
});
window.addEventListener('pointerup', () => { lastPointer = null; });
renderer.domElement.addEventListener('touchstart', (event) => {
  if (event.touches.length > 1) return;
  lastPointer = { x: event.touches[0].clientX, y: event.touches[0].clientY, touch: true };
}, { passive: true });
renderer.domElement.addEventListener('touchmove', (event) => {
  if (!lastPointer?.touch || !event.touches.length) return;
  state.cameraYaw -= (event.touches[0].clientX - lastPointer.x) * 0.008;
  state.cameraPitch = THREE.MathUtils.clamp(state.cameraPitch - (event.touches[0].clientY - lastPointer.y) * 0.004, -0.35, 0.8);
  lastPointer = { x: event.touches[0].clientX, y: event.touches[0].clientY, touch: true };
}, { passive: true });
renderer.domElement.addEventListener('touchend', () => { if (lastPointer?.touch) lastPointer = null; }, { passive: true });

const stick = $('#stick');
const knob = $('#stick-knob');
let stickPointer = null;
stick.addEventListener('pointerdown', (event) => {
  stickPointer = event.pointerId;
  stick.setPointerCapture(stickPointer);
  updateStick(event);
});
stick.addEventListener('pointermove', (event) => { if (event.pointerId === stickPointer) updateStick(event); });
function updateStick(event) {
  const rect = stick.getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width / 2);
  const dy = event.clientY - (rect.top + rect.height / 2);
  const magnitude = Math.min(44, Math.hypot(dx, dy));
  const angle = Math.atan2(dy, dx);
  const x = Math.cos(angle) * magnitude;
  const y = Math.sin(angle) * magnitude;
  knob.style.left = `calc(50% + ${x}px)`;
  knob.style.top = `calc(50% + ${y}px)`;
  mobileInput.x = x / 44;
  mobileInput.y = y / 44;
}
stick.addEventListener('pointerup', resetStick);
stick.addEventListener('pointercancel', resetStick);
function resetStick() {
  stickPointer = null;
  mobileInput.x = 0;
  mobileInput.y = 0;
  knob.style.left = '50%';
  knob.style.top = '50%';
}
document.querySelectorAll('[data-action]').forEach((button) => {
  const action = button.dataset.action;
  const down = (event) => {
    event.preventDefault();
    if (action === 'interact') tryInteract();
    else if (action === 'jump' && state.grounded && !state.inVehicle) {
      state.jumpVelocity = 7.5;
      state.grounded = false;
    } else if (action === 'accelerate') mobileInput.accelerate = true;
    else if (action === 'brake') mobileInput.brake = true;
    else if (action === 'sprint') mobileInput.sprint = true;
  };
  const up = () => {
    if (action === 'accelerate') mobileInput.accelerate = false;
    if (action === 'brake') mobileInput.brake = false;
    if (action === 'sprint') mobileInput.sprint = false;
  };
  button.addEventListener('pointerdown', down);
  button.addEventListener('pointerup', up);
  button.addEventListener('pointerleave', up);
  button.addEventListener('pointercancel', up);
});

$('#weather-button').addEventListener('click', () => {
  weatherIndex = (weatherIndex + 1) % weatherOptions.length;
  rainGroup.visible = weatherOptions[weatherIndex].rain;
  showToast(`WEATHER · ${weatherOptions[weatherIndex].name}`);
});
$('#save-button').addEventListener('click', () => saveGame());
$('#modal-close').addEventListener('click', closeModal);
$('#modal-cancel').addEventListener('click', closeModal);
ui.modalBuy.addEventListener('click', buySnack);
$('#modal').addEventListener('click', (event) => { if (event.target === ui.modal) closeModal(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(false); });
window.addEventListener('beforeunload', () => saveGame(false));

if (state.missionComplete) {
  missionTarget.set(0, 0, 0);
  world.props.missionMarker.visible = false;
}
const touchDrive = $('.touch-drive');
const touchActions = $('.touch-actions');
const updateTouchMode = () => {
  touchDrive.classList.toggle('hidden', !state.inVehicle);
  touchActions.classList.toggle('hidden', state.inVehicle);
};
setInterval(updateTouchMode, 250);
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
});
updateUI();
animate();
