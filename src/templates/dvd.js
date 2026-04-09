/**
 * DVD Bounce — Classic bouncing logo that changes color on each wall hit.
 * Audio makes the logo pulse and changes bounce speed.
 */
import * as THREE from 'three';

export function createDvdBounce(scene, camera, renderer) {
  // Orthographic-ish setup for 2D feel
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 0);

  const aspect = renderer.domElement.width / renderer.domElement.height;

  // Create DVD logo as a rounded rectangle with text
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const c = canvas.getContext('2d');

  function drawLogo(hue) {
    c.clearRect(0, 0, 256, 128);
    // Rounded rect
    const r = 16;
    c.beginPath();
    c.moveTo(r, 0);
    c.lineTo(256 - r, 0);
    c.quadraticCurveTo(256, 0, 256, r);
    c.lineTo(256, 128 - r);
    c.quadraticCurveTo(256, 128, 256 - r, 128);
    c.lineTo(r, 128);
    c.quadraticCurveTo(0, 128, 0, 128 - r);
    c.lineTo(0, r);
    c.quadraticCurveTo(0, 0, r, 0);
    c.closePath();
    c.fillStyle = `hsl(${hue}, 80%, 60%)`;
    c.fill();

    // Text
    c.fillStyle = '#fff';
    c.font = 'bold 52px Inter, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('DVD', 128, 54);

    // Sub
    c.font = '18px Inter, sans-serif';
    c.fillStyle = 'rgba(255,255,255,0.7)';
    c.fillText('VIDEO', 128, 96);
  }

  let currentHue = Math.random() * 360;
  drawLogo(currentHue);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;

  const logoWidth = 1.8;
  const logoHeight = 0.9;
  const geo = new THREE.PlaneGeometry(logoWidth, logoHeight);
  const mat = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    side: THREE.DoubleSide
  });
  const logo = new THREE.Mesh(geo, mat);
  scene.add(logo);

  // Glow plane behind logo
  const glowGeo = new THREE.PlaneGeometry(logoWidth * 1.6, logoHeight * 1.6);
  const glowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color().setHSL(currentHue / 360, 0.8, 0.5),
    transparent: true,
    opacity: 0.15,
    side: THREE.DoubleSide
  });
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.position.z = -0.01;
  logo.add(glow);

  // Background grid
  const gridHelper = new THREE.GridHelper(20, 40, 0x1a1a2e, 0x1a1a2e);
  gridHelper.rotation.x = Math.PI / 2;
  gridHelper.position.z = -0.5;
  scene.add(gridHelper);

  // Bounce state
  const bounds = { x: aspect * 2.5, y: 2.5 };
  let pos = { x: (Math.random() - 0.5) * bounds.x, y: (Math.random() - 0.5) * bounds.y };
  let vel = { x: 0.02, y: 0.015 };
  let baseSpeed = 0.02;
  let hitFlash = 0;

  // Trail effect — recent positions
  const trailCount = 12;
  const trails = [];
  for (let i = 0; i < trailCount; i++) {
    const tGeo = new THREE.PlaneGeometry(logoWidth, logoHeight);
    const tMat = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      opacity: 0.03 * (1 - i / trailCount),
      side: THREE.DoubleSide
    });
    const tMesh = new THREE.Mesh(tGeo, tMat);
    tMesh.position.z = -0.02;
    scene.add(tMesh);
    trails.push({ mesh: tMesh, x: pos.x, y: pos.y });
  }

  // Corner hit particles
  const particleCount = 30;
  const pGeo = new THREE.BufferGeometry();
  const pPositions = new Float32Array(particleCount * 3);
  const pColors = new Float32Array(particleCount * 3);
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pColors, 3));
  const pMat = new THREE.PointsMaterial({
    size: 0.08,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending
  });
  const particles = new THREE.Points(pGeo, pMat);
  scene.add(particles);
  let particleLife = 0;
  const particleVelocities = [];
  for (let i = 0; i < particleCount; i++) {
    particleVelocities.push({
      x: (Math.random() - 0.5) * 0.1,
      y: (Math.random() - 0.5) * 0.1,
      z: (Math.random() - 0.5) * 0.05
    });
  }

  function spawnParticles(x, y, hue) {
    const col = new THREE.Color().setHSL(hue / 360, 0.9, 0.6);
    for (let i = 0; i < particleCount; i++) {
      pPositions[i * 3] = x;
      pPositions[i * 3 + 1] = y;
      pPositions[i * 3 + 2] = 0;
      pColors[i * 3] = col.r;
      pColors[i * 3 + 1] = col.g;
      pColors[i * 3 + 2] = col.b;
      particleVelocities[i].x = (Math.random() - 0.5) * 0.15;
      particleVelocities[i].y = (Math.random() - 0.5) * 0.15;
    }
    particleLife = 1;
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.color.needsUpdate = true;
  }

  function onResize() {
    const newAspect = renderer.domElement.width / renderer.domElement.height;
    bounds.x = newAspect * 2.5;
    bounds.y = 2.5;
  }

  return {
    update(audio, time, dt) {
      onResize();

      // Audio influence
      const speedMult = 1 + audio.energy * 3;
      const pulseMult = 1 + audio.bass * 0.8;

      // Update velocity based on audio
      const speed = baseSpeed * speedMult;
      vel.x = Math.sign(vel.x) * speed * (1 + Math.random() * 0.001);
      vel.y = Math.sign(vel.y) * speed * 0.8 * (1 + Math.random() * 0.001);

      pos.x += vel.x;
      pos.y += vel.y;

      // Bounce detection
      const halfW = logoWidth / 2;
      const halfH = logoHeight / 2;
      let bounced = false;

      if (pos.x + halfW > bounds.x || pos.x - halfW < -bounds.x) {
        vel.x *= -1;
        pos.x = Math.max(-bounds.x + halfW, Math.min(bounds.x - halfW, pos.x));
        bounced = true;
      }
      if (pos.y + halfH > bounds.y || pos.y - halfH < -bounds.y) {
        vel.y *= -1;
        pos.y = Math.max(-bounds.y + halfH, Math.min(bounds.y - halfH, pos.y));
        bounced = true;
      }

      if (bounced) {
        currentHue = (currentHue + 60 + Math.random() * 60) % 360;
        drawLogo(currentHue);
        texture.needsUpdate = true;
        hitFlash = 1;
        glowMat.color.setHSL(currentHue / 360, 0.8, 0.5);
        spawnParticles(pos.x, pos.y, currentHue);
      }

      // Update logo
      logo.position.set(pos.x, pos.y, 0);
      const scale = pulseMult + hitFlash * 0.3;
      logo.scale.set(scale, scale, 1);

      // Glow pulse
      glowMat.opacity = 0.15 + audio.bass * 0.4 + hitFlash * 0.5;

      hitFlash *= 0.92;

      // Update trails
      for (let i = trails.length - 1; i > 0; i--) {
        trails[i].x = trails[i - 1].x;
        trails[i].y = trails[i - 1].y;
      }
      trails[0].x = pos.x;
      trails[0].y = pos.y;

      for (let i = 0; i < trails.length; i++) {
        trails[i].mesh.position.set(trails[i].x, trails[i].y, -0.02);
        trails[i].mesh.material.opacity = 0.06 * (1 - i / trails.length) * (1 + audio.energy * 2);
      }

      // Update particles
      if (particleLife > 0) {
        particleLife -= 0.02;
        pMat.opacity = Math.max(0, particleLife);
        for (let i = 0; i < particleCount; i++) {
          pPositions[i * 3] += particleVelocities[i].x;
          pPositions[i * 3 + 1] += particleVelocities[i].y;
          pPositions[i * 3 + 2] += particleVelocities[i].z;
        }
        pGeo.attributes.position.needsUpdate = true;
      }

      // Subtle camera shake on beats
      camera.position.x = Math.sin(time * 0.5) * audio.bass * 0.1;
      camera.position.y = Math.cos(time * 0.7) * audio.bass * 0.1;
    },

    dispose() {
      scene.remove(logo, glow, gridHelper, particles);
      trails.forEach(t => scene.remove(t.mesh));
      geo.dispose(); mat.dispose(); texture.dispose();
      glowGeo.dispose(); glowMat.dispose();
      pGeo.dispose(); pMat.dispose();
    }
  };
}
