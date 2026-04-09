/**
 * Main entry — mic-only one-pager with "+" FAB menu for template switching.
 */
import * as THREE from 'three';
import { AudioEngine } from './audio.js';
import { createDvdBounce } from './templates/dvd.js';
import { createBars } from './templates/bars.js';
import { createSphere } from './templates/sphere.js';
import { createParticles } from './templates/particles.js';
import { createTunnel } from './templates/tunnel.js';
import { createTerrain } from './templates/terrain.js';


/* ─── Template Registry ─── */
const TEMPLATES = {
  dvd: { name: 'DVD Bounce', factory: createDvdBounce },
  bars: { name: 'Frequency Bars', factory: createBars },
  sphere: { name: 'Reactive Sphere', factory: createSphere },
  particles: { name: 'Particle Storm', factory: createParticles },
  tunnel: { name: 'Warp Tunnel', factory: createTunnel },
  terrain: { name: 'Wave Terrain', factory: createTerrain },
};

const TEMPLATE_KEYS = Object.keys(TEMPLATES);

/* ─── State ─── */
let selectedTemplate = 'dvd';
let currentVisual = null;
let running = false;

const audio = new AudioEngine(512);

/* ─── Three.js Core ─── */
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x050510);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;

document.getElementById('canvas-container').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 300);

/* ─── DOM ─── */
const splash = document.getElementById('splash');
const startBtn = document.getElementById('startBtn');
const fab = document.getElementById('fab');
const fabToggle = document.getElementById('fabToggle');
const fabMenu = document.getElementById('fabMenu');
const toast = document.getElementById('templateToast');

let toastTimeout = null;

/* ─── Start (mic) ─── */
startBtn.addEventListener('click', async () => {
  try {
    await audio.useMicrophone();

    // Hide splash, show FAB
    splash.classList.remove('visible');
    fab.classList.add('visible');
    running = true;

    // Launch first template
    switchTemplate(selectedTemplate);
  } catch (err) {
    console.error('Mic failed:', err);
    startBtn.querySelector('span').textContent = 'Mic denied — tap to retry';
  }
});

/* ─── FAB Toggle ─── */
fabToggle.addEventListener('click', () => {
  fab.classList.toggle('open');
});

// Close menu when clicking outside
document.addEventListener('click', (e) => {
  if (fab.classList.contains('open') && !fab.contains(e.target)) {
    fab.classList.remove('open');
  }
});

/* ─── Template Selection ─── */
fabMenu.addEventListener('click', (e) => {
  const item = e.target.closest('.fab-item');
  if (!item) return;

  const key = item.dataset.template;
  if (key === selectedTemplate) {
    fab.classList.remove('open');
    return;
  }

  selectedTemplate = key;

  // Update active state
  fabMenu.querySelectorAll('.fab-item').forEach(el => {
    el.classList.toggle('active', el.dataset.template === key);
  });

  switchTemplate(key);
  fab.classList.remove('open');
});

/* ─── Keyboard shortcuts ─── */
document.addEventListener('keydown', (e) => {
  if (!running) return;

  if (e.key === 'ArrowLeft' || e.key === '[') {
    cycleTemplate(-1);
  } else if (e.key === 'ArrowRight' || e.key === ']') {
    cycleTemplate(1);
  } else if (e.key === 'f' || e.key === 'F') {
    toggleFullscreen();
  }
});

function cycleTemplate(dir) {
  const idx = TEMPLATE_KEYS.indexOf(selectedTemplate);
  const newIdx = (idx + dir + TEMPLATE_KEYS.length) % TEMPLATE_KEYS.length;
  const key = TEMPLATE_KEYS[newIdx];
  selectedTemplate = key;

  fabMenu.querySelectorAll('.fab-item').forEach(el => {
    el.classList.toggle('active', el.dataset.template === key);
  });

  switchTemplate(key);
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen();
  } else {
    document.exitFullscreen();
  }
}

/* ─── Template Switching (seamless) ─── */
function switchTemplate(key) {
  // Dispose previous
  if (currentVisual) {
    currentVisual.dispose();
    currentVisual = null;
  }

  // Clear scene
  while (scene.children.length) scene.remove(scene.children[0]);
  scene.fog = null;

  // Reset camera
  camera.position.set(0, 0, 5);
  camera.rotation.set(0, 0, 0);
  camera.lookAt(0, 0, 0);

  // Create new
  const template = TEMPLATES[key];
  if (template) {
    currentVisual = template.factory(scene, camera, renderer);
    showToast(template.name);
  }
}

function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 1800);
}

/* ─── Resize ─── */
function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', onResize);

/* ─── Animation Loop ─── */
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);

  const dt = clock.getDelta();
  const time = clock.getElapsedTime();

  audio.update();

  if (running && currentVisual) {
    currentVisual.update(audio, time, dt);
  }

  // Templates with their own EffectComposer handle rendering internally
  if (!currentVisual || !currentVisual.hasComposer) {
    renderer.render(scene, camera);
  }
}

animate();
