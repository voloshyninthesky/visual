/**
 * Warp Tunnel — Infinite tunnel with rings that react to audio.
 */
import * as THREE from 'three';

export function createTunnel(scene, camera, renderer) {
  camera.position.set(0, 0, 2);
  camera.lookAt(0, 0, -10);

  const ringCount = 60;
  const rings = [];

  for (let i = 0; i < ringCount; i++) {
    const geo = new THREE.TorusGeometry(2 + Math.random() * 0.5, 0.03, 8, 64);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setHSL(i / ringCount, 0.8, 0.5),
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.z = -i * 1.2;
    mesh.rotation.x = Math.random() * Math.PI;
    mesh.rotation.y = Math.random() * Math.PI;
    scene.add(mesh);
    rings.push({ mesh, mat, geo, baseZ: -i * 1.2, baseRadius: 2 + Math.random() * 0.5 });
  }

  // Particle trail
  const pCount = 2000;
  const pGeo = new THREE.BufferGeometry();
  const pPos = new Float32Array(pCount * 3);
  const pCol = new Float32Array(pCount * 3);

  for (let i = 0; i < pCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = 1.5 + Math.random() * 1;
    pPos[i * 3] = Math.cos(angle) * r;
    pPos[i * 3 + 1] = Math.sin(angle) * r;
    pPos[i * 3 + 2] = -Math.random() * ringCount * 1.2;

    const col = new THREE.Color().setHSL(Math.random(), 0.7, 0.6);
    pCol[i * 3] = col.r;
    pCol[i * 3 + 1] = col.g;
    pCol[i * 3 + 2] = col.b;
  }

  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));

  const pMat = new THREE.PointsMaterial({
    size: 0.03,
    vertexColors: true,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  scene.add(particles);

  // Fog for depth
  scene.fog = new THREE.FogExp2(0x050510, 0.02);

  return {
    update(audio, time, dt) {
      const freqData = audio.getFrequencyData();
      const speed = 0.3 + audio.energy * 1.5;
      const tunnelLength = ringCount * 1.2;

      for (let i = 0; i < rings.length; i++) {
        const ring = rings[i];

        // Move rings towards camera
        ring.mesh.position.z += speed * 0.1;
        if (ring.mesh.position.z > 3) {
          ring.mesh.position.z -= tunnelLength;
        }

        // Frequency-based radius
        const freqIdx = freqData ? Math.floor((i / ringCount) * freqData.length) : 0;
        const freqVal = freqData ? (freqData[freqIdx] || 0) / 255 : 0;

        const targetRadius = ring.baseRadius + freqVal * 1.5 + audio.bass * 0.5;
        ring.mesh.scale.set(
          THREE.MathUtils.lerp(ring.mesh.scale.x, targetRadius / ring.baseRadius, 0.15),
          THREE.MathUtils.lerp(ring.mesh.scale.y, targetRadius / ring.baseRadius, 0.15),
          1
        );

        // Rotation
        ring.mesh.rotation.z += (0.005 + freqVal * 0.03) * (i % 2 === 0 ? 1 : -1);

        // Color
        const hue = (i / ringCount + time * 0.03) % 1;
        ring.mat.color.setHSL(hue, 0.8, 0.4 + freqVal * 0.3);
        ring.mat.opacity = 0.3 + freqVal * 0.5;
      }

      // Move particles
      for (let i = 0; i < pCount; i++) {
        pPos[i * 3 + 2] += speed * 0.08;
        if (pPos[i * 3 + 2] > 3) {
          pPos[i * 3 + 2] -= tunnelLength;
        }
      }
      pGeo.attributes.position.needsUpdate = true;
      pMat.opacity = 0.3 + audio.energy * 0.5;

      // Camera slight wobble
      camera.position.x = Math.sin(time * 0.3) * 0.2 * (1 + audio.mid);
      camera.position.y = Math.cos(time * 0.4) * 0.2 * (1 + audio.mid);
      camera.lookAt(0, 0, -5);

      // Fog density with bass
      scene.fog.density = 0.015 + audio.bass * 0.01;
    },

    dispose() {
      rings.forEach(r => { scene.remove(r.mesh); r.geo.dispose(); r.mat.dispose(); });
      scene.remove(particles);
      pGeo.dispose(); pMat.dispose();
      scene.fog = null;
    }
  };
}
