/**
 * Reactive Sphere — An icosahedron that morphs based on audio frequencies.
 * Uses vertex displacement driven by frequency data.
 */
import * as THREE from 'three';

export function createSphere(scene, camera, renderer) {
  camera.position.set(0, 0, 4);
  camera.lookAt(0, 0, 0);

  const detail = 5;
  const geo = new THREE.IcosahedronGeometry(1.2, detail);
  const posAttr = geo.getAttribute('position');
  const originalPositions = new Float32Array(posAttr.array);

  const mat = new THREE.MeshPhongMaterial({
    color: 0x8b5cf6,
    emissive: 0x1a0a3e,
    shininess: 60,
    wireframe: false,
    flatShading: true,
    transparent: true,
    opacity: 0.9,
  });

  const sphere = new THREE.Mesh(geo, mat);
  scene.add(sphere);

  // Wireframe overlay
  const wireMat = new THREE.MeshBasicMaterial({
    color: 0x06b6d4,
    wireframe: true,
    transparent: true,
    opacity: 0.15,
  });
  const wireframe = new THREE.Mesh(geo, wireMat);
  scene.add(wireframe);

  // Outer glow
  const glowGeo = new THREE.IcosahedronGeometry(1.6, 2);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x8b5cf6,
    transparent: true,
    opacity: 0.05,
    wireframe: true,
  });
  const glowSphere = new THREE.Mesh(glowGeo, glowMat);
  scene.add(glowSphere);

  // Background particles
  const starCount = 800;
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPos[i * 3] = (Math.random() - 0.5) * 30;
    starPos[i * 3 + 1] = (Math.random() - 0.5) * 30;
    starPos[i * 3 + 2] = (Math.random() - 0.5) * 30;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.03,
    color: 0xaaaacc,
    transparent: true,
    opacity: 0.6,
    blending: THREE.AdditiveBlending,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);

  // Lights
  const ambientLight = new THREE.AmbientLight(0x222244, 0.8);
  scene.add(ambientLight);

  const light1 = new THREE.PointLight(0x8b5cf6, 3, 15);
  light1.position.set(3, 3, 3);
  scene.add(light1);

  const light2 = new THREE.PointLight(0xec4899, 2, 15);
  light2.position.set(-3, -2, 2);
  scene.add(light2);

  const light3 = new THREE.PointLight(0x06b6d4, 2, 15);
  light3.position.set(0, -3, -3);
  scene.add(light3);

  return {
    update(audio, time, dt) {
      const freqData = audio.getFrequencyData();
      if (!freqData) return;

      // Vertex displacement
      const positions = posAttr.array;
      const vertexCount = posAttr.count;

      for (let i = 0; i < vertexCount; i++) {
        const ox = originalPositions[i * 3];
        const oy = originalPositions[i * 3 + 1];
        const oz = originalPositions[i * 3 + 2];

        const len = Math.sqrt(ox * ox + oy * oy + oz * oz);
        const nx = ox / len;
        const ny = oy / len;
        const nz = oz / len;

        // Map vertex to frequency bin
        const binIndex = Math.floor(((Math.atan2(ny, nx) + Math.PI) / (Math.PI * 2)) * freqData.length);
        const value = (freqData[binIndex % freqData.length] || 0) / 255;

        // Noise-like displacement
        const noiseOffset = Math.sin(ox * 3 + time * 0.5) *
          Math.cos(oy * 3 + time * 0.7) *
          Math.sin(oz * 3 + time * 0.3);

        const displacement = value * 0.6 + audio.bass * 0.3 + noiseOffset * 0.1 * audio.energy;

        positions[i * 3] = ox + nx * displacement;
        positions[i * 3 + 1] = oy + ny * displacement;
        positions[i * 3 + 2] = oz + nz * displacement;
      }

      posAttr.needsUpdate = true;
      geo.computeVertexNormals();

      // Rotation
      sphere.rotation.y += 0.003 + audio.energy * 0.01;
      sphere.rotation.x += 0.001 + audio.mid * 0.005;
      wireframe.rotation.copy(sphere.rotation);

      // Glow sphere
      const glowScale = 1 + audio.bass * 0.5;
      glowSphere.scale.set(glowScale, glowScale, glowScale);
      glowSphere.rotation.y = -sphere.rotation.y * 0.5;
      glowSphere.rotation.x = -sphere.rotation.x * 0.5;
      glowMat.opacity = 0.03 + audio.bass * 0.08;

      // Colors shift
      const hue1 = (time * 0.02) % 1;
      mat.color.setHSL(hue1, 0.7, 0.4 + audio.energy * 0.2);
      mat.emissive.setHSL(hue1, 0.8, audio.bass * 0.3);
      wireMat.color.setHSL((hue1 + 0.3) % 1, 0.8, 0.5);
      wireMat.opacity = 0.1 + audio.treble * 0.3;
      glowMat.color.setHSL(hue1, 0.9, 0.5);

      // Lights
      light1.intensity = 2 + audio.bass * 5;
      light2.intensity = 1 + audio.mid * 4;
      light3.intensity = 1 + audio.treble * 4;

      // Stars pulse
      starMat.opacity = 0.3 + audio.energy * 0.5;
      stars.rotation.y += 0.0003;

      // Camera breathing
      const camDist = 4 - audio.bass * 0.5;
      camera.position.z = THREE.MathUtils.lerp(camera.position.z, camDist, 0.05);
    },

    dispose() {
      scene.remove(sphere, wireframe, glowSphere, stars, ambientLight, light1, light2, light3);
      geo.dispose(); mat.dispose(); wireMat.dispose();
      glowGeo.dispose(); glowMat.dispose();
      starGeo.dispose(); starMat.dispose();
    }
  };
}
